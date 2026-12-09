import crypto from "crypto";
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { prisma, FulfillmentType, OrderStatus } from "@/lib/prisma";
import { createOrder } from "@/services/order.service";
import { handleIncomingTransaction } from "@/services/payment.service";
import { pushMessengerOrderAutoDelivery } from "@/services/facebook-messenger/fb-auto-deliver.service";
import { clearLocketVerifyCache } from "@/services/locket-verify.service";
import { GET as fbWebhookGet, POST as fbWebhookPost } from "@/app/api/webhooks/facebook/route";
import {
  GET as fbBridgeGet,
  POST as fbBridgePost,
} from "@/app/api/webhooks/facebook/bridge/route";
import { resolveStorefrontThumbnailAsset } from "@/services/facebook-messenger/fb-product-card-thumb";
import { verifyMetaWebhookSignature } from "@/services/facebook-messenger/fb-messenger-client";
import {
  addOwnerStyleSample,
  appendConversationTurn,
  clearFbTestFiles,
  clearOwnerStyleSamples,
  getConversationHistory,
  getEffectiveFbConfig,
  isAiPausedForCustomer,
  resumeAiForCustomer,
  saveStoredFbConfig,
  upsertCustomerSession,
} from "@/services/facebook-messenger/fb-messenger-state.service";
import {
  buildFbCustomerReplyPlan,
  buildSoulfulSystemPrompt,
  detectVariantAndStockGap,
  filterCatalogByCategoryKey,
  handleIncomingFbMessagingEvent,
  searchLiveCatalogForQuery,
  splitSoulfulMessengerBubbles,
} from "@/services/facebook-messenger/fb-sales-ai.service";

describe("Facebook Messenger AI Sales & CSKH Bot Suite", () => {
  const CAT_SLUG = "test-fb-cat";
  const PROD_SLUG = "test-fb-chatgpt-plus-1-thang";
  const ORDER_CODE = "ORDFB998877";
  const TEST_VERIFY = "test_fb_verify_secret_99";
  const TEST_APP_SECRET = "test_meta_app_secret_xyz";

  let catId: string;
  let prodId: string;
  let orderId: string;

  beforeAll(async () => {
    clearFbTestFiles();
    await prisma.orderItem.deleteMany({ where: { order: { orderCode: ORDER_CODE } } }).catch(() => {});
    await prisma.order.deleteMany({ where: { orderCode: ORDER_CODE } }).catch(() => {});
    await prisma.productItem.deleteMany({ where: { product: { slug: PROD_SLUG } } }).catch(() => {});
    await prisma.product.deleteMany({ where: { slug: PROD_SLUG } }).catch(() => {});
    await prisma.category.deleteMany({ where: { slug: CAT_SLUG } }).catch(() => {});

    const cat = await prisma.category.create({
      data: { name: "Test FB AI", slug: CAT_SLUG },
    });
    catId = cat.id;

    const prod = await prisma.product.create({
      data: {
        slug: PROD_SLUG,
        title: "Tài Khoản ChatGPT Plus 1 Tháng Test FB",
        description: "• Cấp sẵn tài khoản ChatGPT Plus riêng tư 24/7.\n• Bảo hành 24H.",
        price: 189000,
        categoryId: catId,
        fulfillmentType: FulfillmentType.LOCAL_STOCK,
        isActive: true,
      },
    });
    prodId = prod.id;

    await prisma.productItem.create({
      data: {
        productId: prodId,
        secretContent: "secret_should_never_leak@test.com|topsecretpass",
        status: "AVAILABLE",
      },
    });

    const ord = await prisma.order.create({
      data: {
        orderCode: ORDER_CODE,
        subtotalAmount: 189000,
        discountAmount: 0,
        totalAmount: 189000,
        status: OrderStatus.PAID,
        upstreamStatus: "COMPLETED",
        customerEmail: "buyer@test.com",
        expiresAt: new Date(Date.now() + 3600000),
        orderItems: {
          create: {
            productId: prodId,
            quantity: 1,
            price: 189000,
          },
        },
      },
    });
    orderId = ord.id;
  });

  afterAll(async () => {
    clearFbTestFiles();
    await prisma.orderItem.deleteMany({ where: { orderId } }).catch(() => {});
    await prisma.order.deleteMany({ where: { id: orderId } }).catch(() => {});
    await prisma.productItem.deleteMany({ where: { productId: prodId } }).catch(() => {});
    await prisma.product.deleteMany({ where: { id: prodId } }).catch(() => {});
    await prisma.category.deleteMany({ where: { id: catId } }).catch(() => {});
    await prisma.$disconnect();
  });

  beforeEach(() => {
    clearFbTestFiles();
    saveStoredFbConfig({
      verifyToken: TEST_VERIFY,
      appSecret: TEST_APP_SECRET,
      pageAccessToken: "EAA_TEST_MOCK_TOKEN",
    });
  });

  it("1. GET /api/webhooks/facebook verifies Meta challenge token and rejects mismatches", async () => {
    const okReq = new NextRequest(
      `https://daitruongstore.fly.dev/api/webhooks/facebook?hub.mode=subscribe&hub.verify_token=${TEST_VERIFY}&hub.challenge=CHALLENGE_12345`,
      { method: "GET" }
    );
    const okRes = await fbWebhookGet(okReq);
    expect(okRes.status).toBe(200);
    expect(await okRes.text()).toBe("CHALLENGE_12345");

    const badReq = new NextRequest(
      `https://daitruongstore.fly.dev/api/webhooks/facebook?hub.mode=subscribe&hub.verify_token=WRONG&hub.challenge=CHALLENGE_12345`,
      { method: "GET" }
    );
    const badRes = await fbWebhookGet(badReq);
    expect(badRes.status).toBe(403);
  });

  it("2. POST /api/webhooks/facebook strictly validates X-Hub-Signature-256 HMAC", async () => {
    const payload = JSON.stringify({
      object: "page",
      entry: [
        {
          id: "PAGE_1",
          messaging: [
            {
              sender: { id: "PSID_SIG_TEST" },
              recipient: { id: "PAGE_1" },
              timestamp: Date.now(),
              message: { mid: "m_sig_1", text: "xin chào shop" },
            },
          ],
        },
      ],
    });

    // Invalid signature -> 401
    const badReq = new NextRequest("https://daitruongstore.fly.dev/api/webhooks/facebook", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": "sha256=deadbeef",
      },
      body: payload,
    });
    const badRes = await fbWebhookPost(badReq);
    expect(badRes.status).toBe(401);

    // Valid signature -> 200 EVENT_RECEIVED
    const validSig =
      "sha256=" +
      crypto.createHmac("sha256", TEST_APP_SECRET).update(payload, "utf8").digest("hex");
    expect(verifyMetaWebhookSignature(payload, validSig, TEST_APP_SECRET)).toBe(true);

    const okReq = new NextRequest("https://daitruongstore.fly.dev/api/webhooks/facebook", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": validSig,
      },
      body: payload,
    });
    const okRes = await fbWebhookPost(okReq);
    expect(okRes.status).toBe(200);
    expect(await okRes.text()).toBe("EVENT_RECEIVED");
  });

  it("3. Queries real live DB catalog, returns exact prices & Product Carousel, and resolves product guides", async () => {
    const salesPlan = await buildFbCustomerReplyPlan({
      psid: "PSID_BUYER_1",
      customerName: "Minh",
      text: "ChatGPT Plus giá bao nhiêu shop?",
    });

    expect(salesPlan.matchedProductsCount).toBeGreaterThanOrEqual(1);
    expect(salesPlan.text).toContain("189.000đ");
    expect(salesPlan.carousel?.length).toBeGreaterThanOrEqual(1);
    expect(salesPlan.carousel?.[0].buttons[0].url).toContain(`/products/${PROD_SLUG}`);

    // Guide postback resolves accurate Vietnamese instructions
    const guidePlan = await buildFbCustomerReplyPlan({
      psid: "PSID_BUYER_1",
      customerName: "Minh",
      payload: `FB_GUIDE:${PROD_SLUG}`,
    });
    expect(guidePlan.text).toContain("189.000đ");
    expect(guidePlan.text).toContain("ChatGPT");
  });

  it("4. Looks up real ORD order safely without leaking raw credentials or pushing web links", async () => {
    const orderPlan = await buildFbCustomerReplyPlan({
      psid: "PSID_ORDER_1",
      customerName: "An",
      text: `Tra giup minh don ${ORDER_CODE}`,
    });

    expect(orderPlan.matchedOrderCode).toBe(ORDER_CODE);
    expect(orderPlan.text).toContain(ORDER_CODE);
    expect(orderPlan.text).toContain("189.000đ");
    expect(orderPlan.text).not.toContain("daitruongstore.fly.dev");
    expect(orderPlan.text).not.toContain("topsecretpass");
  });

  it("5. Escalates warranty/human requests to Telegram, pauses AI on manual Page echo, and resumes cleanly", async () => {
    const psid = "PSID_HANDOFF_1";
    expect(isAiPausedForCustomer(psid)).toBe(false);

    const escPlan = await buildFbCustomerReplyPlan({
      psid,
      customerName: "Huy",
      text: `Shop ơi bảo hành giúp mình đơn ${ORDER_CODE} bị mất gói`,
    });
    expect(escPlan.escalated).toBe(true);
    expect(escPlan.matchedOrderCode).toBe(ORDER_CODE);
    expect(isAiPausedForCustomer(psid)).toBe(true);

    resumeAiForCustomer(psid);
    expect(isAiPausedForCustomer(psid)).toBe(false);

    // Manual admin reply echo from Meta Business Suite auto-pauses AI for 30 minutes
    await handleIncomingFbMessagingEvent({
      sender: { id: "PAGE_1" },
      recipient: { id: psid },
      message: { is_echo: true, text: "Chào bạn, chủ shop hỗ trợ đây ạ" },
    });
    expect(isAiPausedForCustomer(psid)).toBe(true);
  });

  it("6. Handles typo greetings cleanly, avoids 2-char false matches, and prioritizes flagship AI packages", async () => {
    for (const greet of ["he lo", "hees loo", "alooo", "Chào shop"]) {
      const plan = await buildFbCustomerReplyPlan({
        psid: "PSID_GREET_1",
        customerName: "Dai",
        text: greet,
      });
      expect(plan.text.toLowerCase()).toContain("nghe sếp");
      expect(plan.quickReplies?.length).toBeGreaterThanOrEqual(4);
      expect(plan.carousel).toBeUndefined();
    }

    const mockCatalog = [
      {
        id: "1",
        slug: "locket-gold-1-nam",
        title: "Nâng Cấp Locket Gold 1 Năm",
        price: 49000,
        categorySlug: "tien-ich",
        categoryName: "Tiện ích",
        description: "Locket Gold chính chủ",
        stockCount: 50,
        url: "https://daitruongstore.fly.dev/products/locket-gold-1-nam",
      },
      {
        id: "2",
        slug: "api-codex-ai-10",
        title: "API Codex AI 10$ Credit",
        price: 19000,
        categorySlug: "ai-tool",
        categoryName: "AI",
        description: "API credit",
        stockCount: 50,
        url: "https://daitruongstore.fly.dev/products/api-codex-ai-10",
      },
      {
        id: "3",
        slug: "tai-khoan-netflix-4k",
        title: "Tài khoản Netflix 4K",
        price: 79000,
        categorySlug: "giai-tri",
        categoryName: "Giải trí",
        description: "Xem phim 4K",
        stockCount: 10,
        url: "https://daitruongstore.fly.dev/products/tai-khoan-netflix-4k",
      },
      {
        id: "4",
        slug: "chatgpt-plus-1-thang",
        title: "ChatGPT Plus 1 Tháng",
        price: 189000,
        categorySlug: "ai-tool",
        categoryName: "AI",
        description: "ChatGPT Plus chính chủ",
        stockCount: 20,
        url: "https://daitruongstore.fly.dev/products/chatgpt-plus-1-thang",
      },
      {
        id: "5",
        slug: "gemini-pro-argon-4",
        title: "Gemini Pro Argon 4",
        price: 159000,
        categorySlug: "ai-tool",
        categoryName: "AI",
        description: "Google Gemini 4 Argon",
        stockCount: 20,
        url: "https://daitruongstore.fly.dev/products/gemini-pro-argon-4",
      },
    ];

    // "he lo" and casual small talk must NEVER falsely match products via accidental description words ("ngủ" -> "ngôn ngữ")
    expect(searchLiveCatalogForQuery(mockCatalog, "he lo")).toHaveLength(0);
    expect(
      searchLiveCatalogForQuery(
        [
          ...mockCatalog,
          {
            id: "6",
            slug: "quizlet-plus",
            title: "Tài Khoản Quizlet Plus",
            price: 59000,
            categorySlug: "hoc-tap",
            categoryName: "Học tập",
            description: "Học ngoại ngữ chưa bao giờ dễ đến thế",
            stockCount: 10,
            url: "https://daitruongstore.fly.dev/products/quizlet-plus",
          },
        ],
        "he lo shop, khuya rồi chưa ngủ à"
      )
    ).toHaveLength(0);
    // "ai" must NEVER falsely match "tai-khoan-netflix" via substring "t[ai]"
    const aiMatches = searchLiveCatalogForQuery(mockCatalog, "ai");
    expect(aiMatches.some((p) => p.slug === "tai-khoan-netflix-4k")).toBe(false);

    // Direct brand token ("netflix") must ALWAYS outrank cheaper synonym expansion ("xem phim" -> youtube)
    const netflixVsYt = searchLiveCatalogForQuery(
      [
        {
          id: "yt1",
          slug: "youtube-premium-1-thang",
          title: "Gói Gia Hạn YouTube Premium 1 Tháng",
          price: 29000,
          categorySlug: "giai-tri",
          categoryName: "Giải trí",
          description: "Xem video không quảng cáo",
          stockCount: 50,
          url: "https://daitruongstore.fly.dev/products/youtube-premium-1-thang",
        },
        {
          id: "nf1",
          slug: "netflix-premium-4k-1-thang",
          title: "Slot Netflix Premium 4K HDR 1 Tháng",
          price: 99000,
          categorySlug: "giai-tri",
          categoryName: "Giải trí",
          description: "Xem phim 4K",
          stockCount: 10,
          url: "https://daitruongstore.fly.dev/products/netflix-premium-4k-1-thang",
        },
      ],
      "khuya quá rồi shop ơi, tư vấn giúp mình gói xem phim Netflix với"
    );
    expect(netflixVsYt[0].slug).toBe("netflix-premium-4k-1-thang");

    // Follow-up asking generic words ("slot th à k có tài khoản hả") must NOT match random "slot-*" products
    expect(
      searchLiveCatalogForQuery(
        [
          {
            id: "cv1",
            slug: "slot-canva-pro-edu-1-nam",
            title: "Slot Canva Pro Edu 1 Năm Chính Chủ",
            price: 99000,
            categorySlug: "thiet-ke",
            categoryName: "Thiết kế",
            description: "Slot Canva Pro",
            stockCount: 50,
            url: "https://daitruongstore.fly.dev/products/slot-canva-pro-edu-1-nam",
          },
        ],
        "slot th à k có tài khoản hả"
      )
    ).toHaveLength(0);

    // AI category highlights flagship consumer ChatGPT & Gemini BEFORE cheap API credit packages
    const aiCategory = filterCatalogByCategoryKey(mockCatalog, "AI");
    expect(aiCategory[0].slug).toBe("chatgpt-plus-1-thang");
    expect(aiCategory[1].slug).toBe("gemini-pro-argon-4");
  });

  it("7. Persists multi-turn chat memory, parses natural || bubbles, and applies configurable soulful personas", () => {
    // Multi-bubble parsing removes markdown clutter and keeps natural short bubbles
    const bubbles = splitSoulfulMessengerBubbles(
      "Hê lô bạn nha, **tối nay** đang tìm gói nào á? || Bên mình sẵn ChatGPT Plus & Gemini 4 Argon luôn nè!"
    );
    expect(bubbles).toEqual([
      "Hê lô bạn nha, tối nay đang tìm gói nào á?",
      "Bên mình sẵn ChatGPT Plus & Gemini 4 Argon luôn nè!",
    ]);

    // Persistent 14-turn rolling history stored on disk
    const psid = "PSID_MEM_TEST";
    for (let i = 1; i <= 16; i++) {
      appendConversationTurn(psid, i % 2 === 1 ? "user" : "model", `Tin nhắn số ${i}`);
    }
    const hist = getConversationHistory(psid);
    expect(hist).toHaveLength(14);
    expect(hist[0].text).toBe("Tin nhắn số 3");
    expect(hist[13].text).toBe("Tin nhắn số 16");

    // Configurable persona style + custom prompt persistence
    saveStoredFbConfig({
      personaStyle: "playful",
      customPersonaPrompt: "Xưng em - anh/chị giọng miền Nam dễ thương.",
    });
    const cfg = getEffectiveFbConfig();
    expect(cfg.personaStyle).toBe("playful");
    expect(cfg.customPersonaPrompt).toContain("miền Nam");

    const prompt = buildSoulfulSystemPrompt({
      personaStyle: cfg.personaStyle,
      customPersonaPrompt: cfg.customPersonaPrompt,
      customerName: "Dai",
      isReturningCustomer: true,
      isGreeting: false,
      hasCarouselAttached: false,
      matchedProducts: [],
      storeHighlightsBlock: "- ChatGPT Plus 1 Tháng: 189.000đ",
    });
    expect(prompt).toContain("VUI VẺ & LẦY NHẸ");
    expect(prompt).toContain("miền Nam");
    expect(prompt).toContain("KHÔNG chào giới thiệu lại cả shop");
    expect(prompt).toContain("189.000đ");
  });

  it("8. Universal Bridge API (Smax.ai / Botcake / ManyChat) authenticates, replies with live catalog + cards, and respects human pause", async () => {
    // Missing/wrong key -> 401
    const unauthReq = new NextRequest(
      "https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=WRONG",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: "BRIDGE_U1", full_name: "Nam", text: "ChatGPT Plus giá sao" }),
      }
    );
    const unauthRes = await fbBridgePost(unauthReq);
    expect(unauthRes.status).toBe(401);

    // Valid Smax.ai / Botcake POST request -> Enter-style multi-bubble reply + PNG product card image (NO web links!)
    const okReq = new NextRequest(
      `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          user_id: "BRIDGE_U1",
          full_name: "Nam",
          last_input: "ChatGPT Plus giá bao nhiêu?",
        }),
      }
    );
    const okRes = await fbBridgePost(okReq);
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.ok).toBe(true);
    expect(okJson.paused).toBe(false);
    expect(okJson.has_r1).toBe("yes");
    expect(okJson.has_image).toBe("yes");
    expect(okJson.reply).toContain("189.000đ");
    expect(okJson.reply).not.toContain("daitruongstore.fly.dev");
    expect(okJson.image_url).toContain("/api/webhooks/facebook/product-card?slugs=");
    expect(Array.isArray(okJson.messages)).toBe(true);
    expect(okJson.messages.some((m: any) => m?.attachment?.type === "image")).toBe(true);

    // ManyChat format via GET query params
    const mcReq = new NextRequest(
      `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&format=manychat&psid=BRIDGE_MC1&name=Lan&text=${encodeURIComponent("he lo")}`,
      { method: "GET" }
    );
    const mcRes = await fbBridgeGet(mcReq);
    expect(mcRes.status).toBe(200);
    const mcJson = await mcRes.json();
    expect(mcJson.version).toBe("v2");
    expect(mcJson.content.messages[0].type).toBe("text");
    expect(mcJson.content.messages[0].text.toLowerCase()).toContain("nghe sếp");

    // Escalation pauses AI; subsequent bridge call returns paused: true & empty messages
    const escReq = new NextRequest(
      `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: "BRIDGE_U2", full_name: "Hải", text: "Cho mình gặp chủ shop" }),
      }
    );
    const escJson = await (await fbBridgePost(escReq)).json();
    expect(escJson.escalated).toBe(true);

    const followReq = new NextRequest(
      `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: "BRIDGE_U2", full_name: "Hải", text: "Alo shop ơi" }),
      }
    );
    const followJson = await (await fbBridgePost(followReq)).json();
    expect(followJson.paused).toBe(true);
    expect(followJson.has_r1).toBe("no");
    expect(followJson.has_image).toBe("no");
    expect(followJson.messages).toEqual([]);
  });

  it("9. Full In-Messenger Checkout: consult -> pick option -> creates real Order + VietQR PNG -> verifies payment -> delivers credentials directly in chat", async () => {
    const buyerPsid = "BRIDGE_INCHAT_BUYER_99";
    let createdOrderId = "";

    // Ensure a fresh AVAILABLE stock item exists for checkout
    const stockItem = await prisma.productItem.create({
      data: {
        productId: prodId,
        secretContent: "buyer_delivered@khodee.test|PassInChat2026!",
        status: "AVAILABLE",
      },
    });

    try {
      // Step 1: Buyer asks about ChatGPT Plus -> receives options + PNG product card image
      const askRes = await fbBridgePost(
        new NextRequest(
          `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              psid: buyerPsid,
              name: "Tuấn",
              text: "ChatGPT Plus Test FB giá sao shop?",
            }),
          }
        )
      );
      const askJson = await askRes.json();
      expect(askJson.has_image).toBe("yes");
      expect(askJson.image_url).toContain("/api/webhooks/facebook/product-card");

      // Step 2: Buyer replies "chốt gói 1" -> creates real Prisma Order + returns real VietQR PNG!
      const lockRes = await fbBridgePost(
        new NextRequest(
          `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              psid: buyerPsid,
              name: "Tuấn",
              text: "chốt gói 1",
            }),
          }
        )
      );
      const lockJson = await lockRes.json();
      expect(lockJson.pending_order).toMatch(/^ORD\d{6}$/);
      expect(lockJson.has_image).toBe("yes");
      expect(lockJson.image_url).toContain("/api/webhooks/facebook/vietqr?order=");
      expect(lockJson.image_url).toContain(lockJson.pending_order);
      expect(lockJson.reply_1).toContain(lockJson.pending_order);
      expect(lockJson.reply).not.toContain("daitruongstore.fly.dev");

      const createdOrder = await prisma.order.findUnique({
        where: { orderCode: lockJson.pending_order },
      });
      expect(createdOrder).toBeTruthy();
      createdOrderId = createdOrder!.id;

      // Step 3: Buyer says "đã chuyển" BEFORE bank payment lands -> polite pending check (no leak!)
      const pendingRes = await fbBridgePost(
        new NextRequest(
          `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              psid: buyerPsid,
              name: "Tuấn",
              text: "đã chuyển rồi nha shop",
            }),
          }
        )
      );
      const pendingJson = await pendingRes.json();
      expect(pendingJson.delivered_order).toBe("");
      expect(pendingJson.reply).toContain(lockJson.pending_order);
      expect(pendingJson.reply).not.toContain("PassInChat2026!");

      // Step 4: Simulate SePay/TPBank payment confirmation marking order PAID + item SOLD
      await prisma.order.update({
        where: { id: createdOrderId },
        data: { status: OrderStatus.PAID, paidAt: new Date(), upstreamStatus: "NOT_APPLICABLE" },
      });
      await prisma.productItem.updateMany({
        where: { orderId: createdOrderId },
        data: { status: "SOLD" },
      });
      // Ensure our known stockItem is bound to createdOrderId for deterministic assertion
      const boundCount = await prisma.productItem.count({ where: { orderId: createdOrderId } });
      if (boundCount === 0) {
        await prisma.productItem.update({
          where: { id: stockItem.id },
          data: { orderId: createdOrderId, status: "SOLD" },
        });
      }

      // Security check: a DIFFERENT PSID querying this orderCode must NOT receive credentials
      const otherBuyerRes = await fbBridgePost(
        new NextRequest(
          `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              psid: "OTHER_STRANGER_PSID",
              name: "Lạ",
              text: `check đơn ${lockJson.pending_order}`,
            }),
          }
        )
      );
      const otherBuyerJson = await otherBuyerRes.json();
      expect(otherBuyerJson.reply).not.toContain("PassInChat2026!");
      expect(otherBuyerJson.reply).not.toContain("topsecretpass");

      // Step 5: Owning buyer says "check lại" -> receives delivered credentials + usage guide directly inside Messenger!
      const deliverRes = await fbBridgePost(
        new NextRequest(
          `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              psid: buyerPsid,
              name: "Tuấn",
              text: "check lại giúp mình",
            }),
          }
        )
      );
      const deliverJson = await deliverRes.json();
      expect(deliverJson.delivered_order).toBe(lockJson.pending_order);
      expect(deliverJson.reply_1).toContain(lockJson.pending_order);
      expect(deliverJson.reply_1.toLowerCase()).toContain("bàn giao");
      expect(deliverJson.btn_mode).toBe("delivered");
      expect(deliverJson.has_image).toBe("no");
      expect(deliverJson.reply).not.toContain("daitruongstore.fly.dev");
    } finally {
      if (createdOrderId) {
        await prisma.paymentIntent.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
        await prisma.productItem.updateMany({ where: { orderId: createdOrderId }, data: { orderId: null, status: "AVAILABLE" } }).catch(() => {});
        await prisma.orderItem.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
        await prisma.order.deleteMany({ where: { id: createdOrderId } }).catch(() => {});
      }
      await prisma.productItem.deleteMany({ where: { id: stockItem.id } }).catch(() => {});
    }
  });

  it("10. Honestly detects out-of-stock variants ('có slot gemini không m') and brand OOS while pitching in-stock alternatives", async () => {
    const oosSlotSlug = "test-fb-slot-gemini-5tb-1-nam";
    const inStockCodeSlug = "test-fb-gemini-code-3-thang";

    // Pure unit verification of detectVariantAndStockGap
    const gapRes = detectVariantAndStockGap({
      rawQuery: "có slot gemini không m",
      inStockMatches: [
        {
          id: "g_code",
          slug: inStockCodeSlug,
          title: "Gói Nâng Cấp Gemini Pro & 2TB 3 Tháng (Code Redeem Chính Chủ)",
          price: 99000,
          categorySlug: "ai-tool",
          categoryName: "AI",
          description: "Code Redeem chính chủ",
          stockCount: 24,
          url: "https://daitruongstore.fly.dev/products/gemini-pro-3-thang-chinh-chu",
        },
      ],
      outOfStockCatalog: [
        {
          id: "g_slot",
          slug: oosSlotSlug,
          title: "Slot Gemini Pro & Google One 5TB Hạn 1 Năm (Nâng Mail Chính Chủ)",
          price: 158000,
          categorySlug: "ai-tool",
          categoryName: "AI",
          description: "Slot Gemini 5TB",
          stockCount: 0,
          url: "https://daitruongstore.fly.dev/products/gemini-pro-5tb-1-nam-slot-chinh-chu",
        },
      ],
    });
    expect(gapRes.variantGap?.type).toBe("variant_oos");
    expect(gapRes.variantGap?.shortSubject).toBe("slot Gemini");
    expect(gapRes.variantGap?.outOfStockItems).toHaveLength(1);
    expect(gapRes.prioritizedMatches[0].slug).toBe(inStockCodeSlug);

    // Brand completely out of stock -> brand_oos
    const brandOos = detectVariantAndStockGap({
      rawQuery: "có gói claude không shop",
      inStockMatches: [],
      outOfStockCatalog: [
        {
          id: "cl_oos",
          slug: "claude-pro-1-thang",
          title: "Tài Khoản Claude Pro 1 Tháng",
          price: 299000,
          categorySlug: "ai-tool",
          categoryName: "AI",
          description: "Claude 5.5",
          stockCount: 0,
          url: "https://daitruongstore.fly.dev/products/claude-pro-1-thang",
        },
      ],
    });
    expect(brandOos.variantGap?.type).toBe("brand_oos");

    // End-to-end DB check with OOS Slot Gemini + In-Stock Code Gemini
    await prisma.productItem.deleteMany({ where: { product: { slug: { in: [oosSlotSlug, inStockCodeSlug] } } } }).catch(() => {});
    await prisma.product.deleteMany({ where: { slug: { in: [oosSlotSlug, inStockCodeSlug] } } }).catch(() => {});

    const oosProd = await prisma.product.create({
      data: {
        slug: oosSlotSlug,
        title: "Slot Gemini Pro & Google One 5TB Hạn 1 Năm TestFB",
        description: "Slot Gemini",
        price: 158000,
        categoryId: catId,
        fulfillmentType: FulfillmentType.LOCAL_STOCK,
        isActive: true,
      },
    });
    const codeProd = await prisma.product.create({
      data: {
        slug: inStockCodeSlug,
        title: "Gói Nâng Cấp Gemini Pro & 2TB 3 Tháng Code TestFB",
        description: "Code Redeem chính chủ",
        price: 99000,
        categoryId: catId,
        fulfillmentType: FulfillmentType.LOCAL_STOCK,
        isActive: true,
      },
    });
    const codeItem = await prisma.productItem.create({
      data: { productId: codeProd.id, secretContent: "CDK-TEST-GEMINI-999", status: "AVAILABLE" },
    });

    try {
      const plan = await buildFbCustomerReplyPlan({
        psid: "PSID_OOS_GEMINI",
        customerName: "Huy",
        text: "có slot gemini không m",
        mode: "bridge",
      });
      expect(plan.messages?.[0].toLowerCase()).toContain("slot gemini");
      expect(plan.messages?.[0].toLowerCase()).toContain("chưa có hàng");
      expect(plan.messages?.[1]).toContain("99.000đ");
      expect(plan.matchedProductsCount).toBeGreaterThanOrEqual(1);
      expect(plan.buttonMode).toBe(`pick_${Math.min(plan.matchedProductsCount || 1, 3)}`);
      expect(plan.imageUrl).toContain(inStockCodeSlug);
    } finally {
      await prisma.productItem.deleteMany({ where: { id: codeItem.id } }).catch(() => {});
      await prisma.product.deleteMany({ where: { id: { in: [oosProd.id, codeProd.id] } } }).catch(() => {});
    }
  });

  it("11. Handles Gen Z casual greetings ('hú'), ultra-short Enter bubbles, Quick Reply shortcuts, and zero-duplicate qr=1 handoff", async () => {
    // Casual Vietnamese greeting 'hú' with qr=1 moves final bubble to btn_text so Smax.ai attaches menu buttons cleanly
    const greetRes = await fbBridgeGet(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=BRIDGE_QR_1&name=Huy&text=${encodeURIComponent("hú")}`,
        { method: "GET" }
      )
    );
    expect(greetRes.status).toBe(200);
    const greetJson = await greetRes.json();
    expect(greetJson.btn_mode).toBe("menu");
    expect(greetJson.has_r1).toBe("no");
    expect(greetJson.has_r2).toBe("no");
    expect(greetJson.btn_text.toLowerCase()).toContain("nghe sếp");
    expect(greetJson.btn_text).toContain("Chăm sóc & Hỗ trợ");
    expect(greetJson.btn_text.length).toBeLessThan(120);

    // Quick Reply button tap: "🔄 Xem gói khác" -> returns menu mode
    const menuRes = await fbBridgePost(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ psid: "BRIDGE_QR_1", name: "Huy", text: "🔄 Xem gói khác" }),
        }
      )
    );
    const menuJson = await menuRes.json();
    expect(menuJson.btn_mode).toBe("menu");
    expect(menuJson.btn_text).toBeTruthy();

    // Long single-paragraph AI text auto-splits into crisp short Enter bubbles
    const autoSplit = splitSoulfulMessengerBubbles(
      "Úi slot Gemini hiện tại bên em hết hàng mất tiêu rồi sếp ơi 😅 Còn gói Nâng Cấp Gemini Pro 3 Tháng chính chủ giá 99k dùng mượt phết luôn! Sếp ưng thì nhắn chốt gói 1 em xuất QR liền nha!"
    );
    expect(autoSplit.length).toBeGreaterThanOrEqual(2);
    expect(autoSplit.length).toBeLessThanOrEqual(3);
  });

  it("12. Clones owner Voice DNA: strips AI-tell emojis, injects originalPrice + KBH/BHF metadata, and persists custom Telegram /hoc_giong samples", () => {
    // AI-tell emoji stripper guarantees zero 👋 🔥 😅 ✨ slips through in Owner Clone mode
    const cleanBubbles = splitSoulfulMessengerBubbles(
      "nghe sếp 👋 || dạ plus còn 3 gói 🔥 || 189k bh 24h nha 😅.",
      { stripAiEmojis: true }
    );
    expect(cleanBubbles).toEqual([
      "nghe sếp",
      "dạ plus còn 3 gói",
      "189k bh 24h nha",
    ]);

    // Custom style sample added via Telegram /hoc_giong persists and flows into buildSoulfulSystemPrompt
    addOwnerStyleSample("còn netflix k", "dạ netflix còn 1 gói 99k 1 tháng nha sếp");
    const cfg = getEffectiveFbConfig();
    expect(cfg.ownerStyleSamples).toHaveLength(1);
    expect(cfg.ownerStyleSamples?.[0].customer).toBe("còn netflix k");

    const prompt = buildSoulfulSystemPrompt({
      personaStyle: "playful",
      ownerStyleSamples: cfg.ownerStyleSamples,
      customerName: "Huy",
      isReturningCustomer: false,
      isGreeting: false,
      hasCarouselAttached: false,
      hasImageAttached: true,
      matchedProducts: [
        {
          id: "p_orig",
          slug: "chatgpt-plus-full-30-ngay",
          title: "Tài Khoản ChatGPT Plus 1 Tháng (Bảo Hành Full 30 Ngày)",
          price: 369000,
          originalPrice: 550000,
          categorySlug: "ai-tool",
          categoryName: "AI",
          description: "Bảo hành full 30 ngày",
          stockCount: 15,
          url: "https://daitruongstore.fly.dev/products/chatgpt-plus-full-30-ngay",
        },
      ],
      storeHighlightsBlock: "- ChatGPT Plus: 369.000đ (giá gốc 550.000đ)",
    });
    expect(prompt).toContain("VOICE DNA CHỦ SHOP");
    expect(prompt).toContain("KHÔNG COPY RẬP KHUÔN");
    expect(prompt).toContain("Giá gốc hãng: 550.000đ");
    expect(prompt).toContain("Loại BH: BHF");
    expect(prompt).toContain("dạ netflix còn 1 gói 99k 1 tháng nha sếp");

    clearOwnerStyleSamples();
    expect(getEffectiveFbConfig().ownerStyleSamples).toHaveLength(0);

    // Tier modifier isolation: "chatgpt plus" must NEVER match "Quizlet Plus", and "để t suy nghĩ thêm đã nha" must match 0 products
    const tierCheck = searchLiveCatalogForQuery(
      [
        {
          id: "q1",
          slug: "quizlet-plus-1-thang",
          title: "Tài Khoản Quizlet Plus 1 Tháng",
          price: 59000,
          categorySlug: "hoc-tap",
          categoryName: "Học tập",
          description: "Học tập",
          stockCount: 10,
          url: "https://daitruongstore.fly.dev/products/quizlet-plus-1-thang",
        },
        {
          id: "c1",
          slug: "chatgpt-plus-1-thang",
          title: "Tài Khoản ChatGPT Plus 1 Tháng",
          price: 189000,
          categorySlug: "ai-tool",
          categoryName: "AI",
          description: "ChatGPT Plus",
          stockCount: 10,
          url: "https://daitruongstore.fly.dev/products/chatgpt-plus-1-thang",
        },
        {
          id: "m1",
          slug: "muse-ai-trai-nghiem",
          title: "Tài khoản MUSE AI (Gói Trải Nghiệm)",
          price: 49000,
          categorySlug: "ai-tool",
          categoryName: "AI",
          description: "Trải nghiệm",
          stockCount: 10,
          url: "https://daitruongstore.fly.dev/products/muse-ai-trai-nghiem",
        },
      ],
      "chatgpt plus giá sao bạn"
    );
    expect(tierCheck).toHaveLength(1);
    expect(tierCheck[0].slug).toBe("chatgpt-plus-1-thang");

    expect(
      searchLiveCatalogForQuery(
        [
          {
            id: "m1",
            slug: "muse-ai-trai-nghiem",
            title: "Tài khoản MUSE AI (Gói Trải Nghiệm)",
            price: 49000,
            categorySlug: "ai-tool",
            categoryName: "AI",
            description: "Trải nghiệm",
            stockCount: 10,
            url: "https://daitruongstore.fly.dev/products/muse-ai-trai-nghiem",
          },
        ],
        "để t suy nghĩ thêm đã nha"
      )
    ).toHaveLength(0);
  });

  it("13. Storefront thumbnail parser extracts embedded raster app icons and clean transparent vector emblems", async () => {
    // Raster-embedded storefront SVGs (Locket Gold, Netflix 4K, YouTube, Duolingo)
    const locket = await resolveStorefrontThumbnailAsset("/images/products/locket-gold.svg");
    expect(locket).not.toBeNull();
    expect(locket?.kind).toBe("raster_card");
    expect(locket?.iconDataUri?.startsWith("data:image/jpeg;base64,")).toBe(true);
    expect(locket?.headline).toBe("LOCKET GOLD VIP");
    expect(locket?.subtitle).toContain("HUY HIỆU GOLD");
    expect(locket?.bgStart).toBe("#261b08");
    expect(locket?.accentColor).toBe("#f59e0b");

    const netflix = await resolveStorefrontThumbnailAsset("/images/products/netflix-4k.svg");
    expect(netflix?.kind).toBe("raster_card");
    expect(netflix?.iconDataUri?.startsWith("data:image/")).toBe(true);
    expect(netflix?.headline).toContain("NETFLIX");

    const youtube = await resolveStorefrontThumbnailAsset("/images/brands/youtube.svg");
    expect(youtube?.kind).toBe("raster_card");
    expect(youtube?.iconDataUri?.startsWith("data:image/")).toBe(true);

    // Pure vector storefront SVGs (ChatGPT Plus, Gemini Pro, Canva Pro)
    const chatgpt = await resolveStorefrontThumbnailAsset("/images/products/chatgpt-plus.svg");
    expect(chatgpt?.kind).toBe("vector_svg");
    expect(chatgpt?.vectorSvgUri?.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(chatgpt?.headline).toBe("CHATGPT PLUS");
    expect(chatgpt?.subtitle).toBe("GPT-6 & o3 • TÀI KHOẢN RIÊNG");
    const decodedGptSvg = Buffer.from(
      (chatgpt?.vectorSvgUri || "").replace("data:image/svg+xml;base64,", ""),
      "base64"
    ).toString("utf8");
    expect(decodedGptSvg).toContain('viewBox="440 80 320 320"');
    expect(decodedGptSvg).not.toContain('width="1200" height="750"');
    expect(decodedGptSvg).not.toContain("<text");

    const gemini = await resolveStorefrontThumbnailAsset("/images/products/gemini-pro.svg");
    expect(gemini?.kind).toBe("vector_svg");
    expect(gemini?.headline).toContain("GEMINI");

    const canva = await resolveStorefrontThumbnailAsset("/images/products/canva-pro.svg");
    expect(canva?.kind).toBe("vector_svg");
    expect(canva?.headline).toBe("CANVA PRO");
  });

  it("14. Full multi-service checkout parity: Locket live verify, YouTube Gmail, Slot Email, 2FA Upgrade, SMM Link+Qty, Codex Key", async () => {
    clearLocketVerifyCache();
    const smmCatSlug = "test-fb-smm-cat";
    const svcSlugs = [
      "test-svc-locket-gold-1-nam",
      "test-svc-youtube-premium-1-thang",
      "test-svc-canva-pro-12-thang-slot",
      "test-svc-up-gemini-pro-5tb-12-thang-chinh-chu-kbh",
      "test-svc-tang-tim-tiktok-custom",
      "test-svc-codex-credit-10usd",
    ];
    const createdOrderCodes: string[] = [];

    const cleanup = async () => {
      if (createdOrderCodes.length > 0) {
        const orders = await prisma.order.findMany({
          where: { orderCode: { in: createdOrderCodes } },
          select: { id: true },
        });
        const oIds = orders.map((o) => o.id);
        if (oIds.length > 0) {
          await prisma.productItem.deleteMany({ where: { orderId: { in: oIds } } }).catch(() => {});
          await prisma.orderItem.deleteMany({ where: { orderId: { in: oIds } } }).catch(() => {});
          await prisma.paymentIntent.deleteMany({ where: { orderId: { in: oIds } } }).catch(() => {});
          await prisma.order.deleteMany({ where: { id: { in: oIds } } }).catch(() => {});
        }
      }
      const prods = await prisma.product.findMany({
        where: { slug: { in: svcSlugs } },
        select: { id: true },
      });
      const pIds = prods.map((p) => p.id);
      if (pIds.length > 0) {
        await prisma.productItem.deleteMany({ where: { productId: { in: pIds } } }).catch(() => {});
        await prisma.orderItem.deleteMany({ where: { productId: { in: pIds } } }).catch(() => {});
        await prisma.product.deleteMany({ where: { id: { in: pIds } } }).catch(() => {});
      }
      await prisma.category.deleteMany({ where: { slug: smmCatSlug } }).catch(() => {});
      vi.restoreAllMocks();
    };

    await cleanup();

    try {
      const smmCat = await prisma.category.create({
        data: { name: "Test FB Dịch vụ MXH", slug: smmCatSlug },
      });
      const locketProd = await prisma.product.create({
        data: {
          slug: "test-svc-locket-gold-1-nam",
          title: "Locket Gold 1 Năm (iOS DNS) Test",
          description: "Mở khóa Locket Gold 1 năm trên iOS",
          price: 29000,
          categoryId: catId,
          fulfillmentType: FulfillmentType.LOCAL_STOCK,
          isActive: true,
        },
      });
      await prisma.productItem.create({
        data: { productId: locketProd.id, secretContent: "LOCKET_PLACEHOLDER", status: "AVAILABLE" },
      });

      const ytProd = await prisma.product.create({
        data: {
          slug: "test-svc-youtube-premium-1-thang",
          title: "YouTube Premium 1 Tháng Test",
          description: "Gửi thư mời Family qua Gmail",
          price: 49000,
          categoryId: catId,
          fulfillmentType: FulfillmentType.LOCAL_STOCK,
          isActive: true,
        },
      });
      await prisma.productItem.create({
        data: { productId: ytProd.id, secretContent: "YT_SLOT", status: "AVAILABLE" },
      });

      const canvaSlotProd = await prisma.product.create({
        data: {
          slug: "test-svc-canva-pro-12-thang-slot",
          title: "Slot Canva Pro 12 Tháng Chính Chủ Test",
          description: "Mời slot qua email chính chủ",
          price: 149000,
          categoryId: catId,
          fulfillmentType: FulfillmentType.LOCAL_STOCK,
          isActive: true,
        },
      });
      await prisma.productItem.create({
        data: { productId: canvaSlotProd.id, secretContent: "CANVA_SLOT", status: "AVAILABLE" },
      });

      const upProd = await prisma.product.create({
        data: {
          slug: "test-svc-up-gemini-pro-5tb-12-thang-chinh-chu-kbh",
          title: "Up Pro 5TB 12 Tháng Chính Chủ Test",
          description: "Nâng trực tiếp yêu cầu Gmail|Pass|2FA",
          price: 19000,
          categoryId: catId,
          fulfillmentType: FulfillmentType.LOCAL_STOCK,
          isActive: true,
        },
      });

      const smmProd = await prisma.product.create({
        data: {
          slug: "test-svc-tang-tim-tiktok-custom",
          title: "Tăng Tim TikTok Siêu Tốc Test",
          description: "Buff tim video TikTok tự động",
          price: 15,
          categoryId: smmCat.id,
          fulfillmentType: FulfillmentType.API_DROPSHIP,
          minQuantity: 100,
          maxQuantity: 10000,
          isActive: true,
        },
      });

      const codexProd = await prisma.product.create({
        data: {
          slug: "test-svc-codex-credit-10usd",
          title: "Codex API Credit 10$ Test",
          description: "Cấp key hoặc nạp vào key sk- đang có",
          type: "CODEX_CREDIT",
          price: 99000,
          categoryId: catId,
          fulfillmentType: FulfillmentType.API_DROPSHIP,
          isActive: true,
        },
      });

      // A. Backend safeguard: createOrder MUST reject Locket Gold without username
      await expect(
        createOrder({
          customerEmail: null,
          customerNote: "Đơn không có username",
          items: [{ productId: locketProd.id, quantity: 1 }],
        })
      ).rejects.toThrow(/Username Locket/i);

      // B. Messenger Locket Gold flow: asks username -> rejects 404 -> accepts verified live profile
      const psidLocket = "PSID_TEST_LOCKET_FLOW";
      upsertCustomerSession(psidLocket, {
        lastProductSlug: locketProd.slug,
        lastPresentedSlugs: [locketProd.slug],
      });

      const locketAsk = await buildFbCustomerReplyPlan({
        psid: psidLocket,
        customerName: "Sếp Locket",
        text: "chốt gói 1",
      });
      expect(locketAsk.createdOrderCode).toBeUndefined();
      expect(locketAsk.text.toLowerCase()).toContain("username locket");
      expect(locketAsk.text.toLowerCase()).toContain("ios");

      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("<title>Page Not Found</title>", { status: 404 }))
        .mockResolvedValueOnce(
          new Response(
            `<img class="profile-pic-img" src="https://cdn2.locketcamera.com/users/UID123/pic.webp" /><h2 class="title">Add Đài Trường on Locket</h2>`,
            { status: 200 }
          )
        );

      const locketMiss = await buildFbCustomerReplyPlan({
        psid: psidLocket,
        customerName: "Sếp Locket",
        text: "nick_khong_ton_tai_999",
      });
      expect(locketMiss.createdOrderCode).toBeUndefined();
      expect(locketMiss.text.toLowerCase()).toContain("nick locket @nick_khong_ton_tai_999");

      const locketOk = await buildFbCustomerReplyPlan({
        psid: psidLocket,
        customerName: "Sếp Locket",
        text: "@dai_truong_ok",
      });
      expect(locketOk.createdOrderCode).toBeDefined();
      createdOrderCodes.push(locketOk.createdOrderCode!);
      expect(locketOk.imageUrl).toContain("/api/webhooks/facebook/vietqr?order=");
      expect(locketOk.text).toContain("@dai_truong_ok (Đài Trường)");
      const savedLocket = await prisma.order.findUnique({
        where: { orderCode: locketOk.createdOrderCode! },
        include: { orderItems: true },
      });
      expect(savedLocket?.customerNote).toBe("LOCKET_USERNAME\ndai_truong_ok");
      expect(savedLocket?.orderItems[0]?.customerNote).toBe("LOCKET_USERNAME\ndai_truong_ok");

      // C. Messenger YouTube Premium Family flow (even without "chinh-chu" in slug!)
      const psidYt = "PSID_TEST_YT_FLOW";
      upsertCustomerSession(psidYt, { lastPresentedSlugs: [ytProd.slug] });
      const ytAsk = await buildFbCustomerReplyPlan({
        psid: psidYt,
        customerName: "Sếp YT",
        text: "chốt gói 1",
      });
      expect(ytAsk.createdOrderCode).toBeUndefined();
      expect(ytAsk.text.toLowerCase()).toContain("gmail");

      const ytBad = await buildFbCustomerReplyPlan({
        psid: psidYt,
        customerName: "Sếp YT",
        text: "khong_phai_email",
      });
      expect(ytBad.createdOrderCode).toBeUndefined();
      expect(ytBad.text.toLowerCase()).toContain("chưa đúng định dạng");

      const ytOk = await buildFbCustomerReplyPlan({
        psid: psidYt,
        customerName: "Sếp YT",
        text: "khachyt@gmail.com",
      });
      expect(ytOk.createdOrderCode).toBeDefined();
      createdOrderCodes.push(ytOk.createdOrderCode!);
      const savedYt = await prisma.order.findUnique({
        where: { orderCode: ytOk.createdOrderCode! },
        include: { orderItems: true },
      });
      expect(savedYt?.customerEmail).toBe("khachyt@gmail.com");
      expect(savedYt?.customerNote).toBe("YOUTUBE_FAMILY_INVITE\nkhachyt@gmail.com");
      expect(savedYt?.orderItems[0]?.targetLink).toBe("khachyt@gmail.com");

      // D. Messenger Slot Email Invite flow (Canva Pro Slot)
      const psidCanva = "PSID_TEST_CANVA_SLOT";
      upsertCustomerSession(psidCanva, { lastPresentedSlugs: [canvaSlotProd.slug] });
      const canvaAsk = await buildFbCustomerReplyPlan({
        psid: psidCanva,
        customerName: "Sếp Canva",
        text: "chốt gói 1",
      });
      expect(canvaAsk.createdOrderCode).toBeUndefined();
      const canvaOk = await buildFbCustomerReplyPlan({
        psid: psidCanva,
        customerName: "Sếp Canva",
        text: "designer@gmail.com",
      });
      expect(canvaOk.createdOrderCode).toBeDefined();
      createdOrderCodes.push(canvaOk.createdOrderCode!);
      const savedCanva = await prisma.order.findUnique({
        where: { orderCode: canvaOk.createdOrderCode! },
      });
      expect(savedCanva?.customerNote).toBe("SLOT_EMAIL_INVITE\ndesigner@gmail.com");

      // E. Messenger Account Upgrade flow (Gmail|Pass|2FA — rejects fake "2FA")
      const psidUp = "PSID_TEST_UPGRADE_2FA";
      upsertCustomerSession(psidUp, { lastPresentedSlugs: [upProd.slug] });
      const upAsk = await buildFbCustomerReplyPlan({
        psid: psidUp,
        customerName: "Sếp Up",
        text: "chốt gói 1",
      });
      expect(upAsk.createdOrderCode).toBeUndefined();
      expect(upAsk.text).toContain("Gmail|MậtKhẩu|Mã2FA");

      const upFake2fa = await buildFbCustomerReplyPlan({
        psid: psidUp,
        customerName: "Sếp Up",
        text: "realbuyer@gmail.com|MatKhauManh123|2FA",
      });
      expect(upFake2fa.createdOrderCode).toBeUndefined();
      expect(upFake2fa.text.toLowerCase()).toContain("2fa");

      const upOk = await buildFbCustomerReplyPlan({
        psid: psidUp,
        customerName: "Sếp Up",
        text: "realbuyer@gmail.com|MatKhauManh123|48291038",
      });
      expect(upOk.createdOrderCode).toBeDefined();
      createdOrderCodes.push(upOk.createdOrderCode!);
      const savedUp = await prisma.order.findUnique({
        where: { orderCode: upOk.createdOrderCode! },
      });
      expect(savedUp?.customerNote).toBe(
        "UPGRADE_ACCOUNT\nrealbuyer@gmail.com|MatKhauManh123|48291038"
      );

      // F. Messenger SMM Buff flow (Link domain check + multi-turn custom quantity >= minQuantity)
      const psidSmm = "PSID_TEST_SMM_FLOW";
      upsertCustomerSession(psidSmm, { lastPresentedSlugs: [smmProd.slug] });
      const smmAsk = await buildFbCustomerReplyPlan({
        psid: psidSmm,
        customerName: "Sếp SMM",
        text: "chốt gói 1",
      });
      expect(smmAsk.createdOrderCode).toBeUndefined();
      expect(smmAsk.text.toLowerCase()).toContain("tiktok");

      const smmWrongDomain = await buildFbCustomerReplyPlan({
        psid: psidSmm,
        customerName: "Sếp SMM",
        text: "https://www.facebook.com/someone/posts/123 1000",
      });
      expect(smmWrongDomain.createdOrderCode).toBeUndefined();
      expect(smmWrongDomain.text.toLowerCase()).toContain("k phải link tiktok");

      // Send valid TikTok link first (quantity 1000 was remembered? No, let's test fresh PSID for 2-turn link -> qty!)
      const psidSmm2 = "PSID_TEST_SMM_TWO_STEP";
      upsertCustomerSession(psidSmm2, { lastPresentedSlugs: [smmProd.slug] });
      await buildFbCustomerReplyPlan({
        psid: psidSmm2,
        customerName: "Sếp SMM 2",
        text: "chốt gói 1",
      });
      const smmLinkOnly = await buildFbCustomerReplyPlan({
        psid: psidSmm2,
        customerName: "Sếp SMM 2",
        text: "https://www.tiktok.com/@khodee/video/7399123456789",
      });
      expect(smmLinkOnly.createdOrderCode).toBeUndefined();
      expect(smmLinkOnly.text.toLowerCase()).toContain("nhận link");

      const smmTooSmall = await buildFbCustomerReplyPlan({
        psid: psidSmm2,
        customerName: "Sếp SMM 2",
        text: "50",
      });
      expect(smmTooSmall.createdOrderCode).toBeUndefined();
      expect(smmTooSmall.text.toLowerCase()).toContain("tối thiểu");

      const smmOk = await buildFbCustomerReplyPlan({
        psid: psidSmm2,
        customerName: "Sếp SMM 2",
        text: "1000",
      });
      expect(smmOk.createdOrderCode).toBeDefined();
      createdOrderCodes.push(smmOk.createdOrderCode!);
      const savedSmm = await prisma.order.findUnique({
        where: { orderCode: smmOk.createdOrderCode! },
        include: { orderItems: true },
      });
      expect(savedSmm?.totalAmount).toBe(15000);
      expect(savedSmm?.orderItems[0]?.quantity).toBe(1000);
      expect(savedSmm?.orderItems[0]?.targetLink).toBe(
        "https://www.tiktok.com/@khodee/video/7399123456789"
      );

      // G. Messenger Codex Credit flow (New key creation with custom key name)
      const psidCodex = "PSID_TEST_CODEX_FLOW";
      upsertCustomerSession(psidCodex, { lastPresentedSlugs: [codexProd.slug] });
      const codexAsk = await buildFbCustomerReplyPlan({
        psid: psidCodex,
        customerName: "Sếp Codex",
        text: "chốt gói 1",
      });
      expect(codexAsk.createdOrderCode).toBeUndefined();
      expect(codexAsk.text.toLowerCase()).toContain("tạo mới");

      const codexOk = await buildFbCustomerReplyPlan({
        psid: psidCodex,
        customerName: "Sếp Codex",
        text: "tạo mới cursor_work",
      });
      expect(codexOk.createdOrderCode).toBeDefined();
      createdOrderCodes.push(codexOk.createdOrderCode!);
      const savedCodex = await prisma.order.findUnique({
        where: { orderCode: codexOk.createdOrderCode! },
      });
      expect(savedCodex?.customerNote).toBe("CREATE_NEW_KEY:cursor_work");

      // H. Exact dollar tier matching ("t mua api claude gói 30$ á" -> ONLY 30$ tier, not 10$/30$/50$)
      const dollarFiltered = searchLiveCatalogForQuery(
        [
          {
            id: "cl10",
            slug: "api-claude-10-max-10-credit",
            title: "API Claude 10$ Max (10$ Credit)",
            price: 29000,
            categorySlug: "ai-api",
            categoryName: "AI API",
            description: "Claude 10$",
            stockCount: 10,
            url: "https://daitruongstore.fly.dev/products/api-claude-10-max-10-credit",
          },
          {
            id: "cl30",
            slug: "api-claude-30-max-30-credit",
            title: "API Claude 30$ Max (30$ Credit)",
            price: 79000,
            categorySlug: "ai-api",
            categoryName: "AI API",
            description: "Claude 30$",
            stockCount: 10,
            url: "https://daitruongstore.fly.dev/products/api-claude-30-max-30-credit",
          },
          {
            id: "cl50",
            slug: "api-claude-50-max-50-credit",
            title: "API Claude 50$ Max (50$ Credit)",
            price: 129000,
            categorySlug: "ai-api",
            categoryName: "AI API",
            description: "Claude 50$",
            stockCount: 10,
            url: "https://daitruongstore.fly.dev/products/api-claude-50-max-50-credit",
          },
        ],
        "t mua api claude gói 30$ á"
      );
      expect(dollarFiltered).toHaveLength(1);
      expect(dollarFiltered[0].slug).toBe("api-claude-30-max-30-credit");

      // I. Direct buy sentence ("t mua <brand> gói 30$ á") MUST create a real order + VietQR immediately instead of hallucinating in AI chat
      const claude30Prod = await prisma.product.create({
        data: {
          slug: "test-svc-api-claude-30-max-30-credit",
          title: "API Claude 30$ Max (30$ Credit) Test",
          description: "Key API Claude 30$",
          price: 79000,
          categoryId: catId,
          fulfillmentType: FulfillmentType.LOCAL_STOCK,
          isActive: true,
        },
      });
      svcSlugs.push(claude30Prod.slug);
      await prisma.productItem.create({
        data: { productId: claude30Prod.id, secretContent: "sk-claude-30-test-key", status: "AVAILABLE" },
      });

      const directBuy = await buildFbCustomerReplyPlan({
        psid: "PSID_TEST_DIRECT_CLAUDE_30",
        customerName: "Sếp Claude",
        text: "t mua api claude gói 30$ á",
      });
      expect(directBuy.createdOrderCode).toBeDefined();
      createdOrderCodes.push(directBuy.createdOrderCode!);
      expect(directBuy.imageUrl).toContain("/api/webhooks/facebook/vietqr?order=");
      expect(directBuy.buttonMode).toBe("payment");
      expect(directBuy.messages).toHaveLength(1);
      expect(directBuy.text).toContain(directBuy.createdOrderCode!);
      expect(directBuy.text).toContain("93320022006");
      expect(directBuy.text).toContain("TRUONG CONG QUANG DAI");

      // J. Resend QR intent ("oke mã đâu" / "qr đâu" / "stk đâu") immediately re-sends VietQR + bank details for pending order!
      const resendQr = await buildFbCustomerReplyPlan({
        psid: "PSID_TEST_DIRECT_CLAUDE_30",
        customerName: "Sếp Claude",
        text: "oke mã đâu",
      });
      expect(resendQr.matchedOrderCode).toBe(directBuy.createdOrderCode);
      expect(resendQr.imageUrl).toContain(directBuy.createdOrderCode!);
      expect(resendQr.buttonMode).toBe("payment");
      expect(resendQr.messages).toHaveLength(1);
      expect(resendQr.text).toContain("93320022006");

      // K. Explicit Quick Reply payloads (FB_CAT:LOCKET, FB_PICK:1, FB_PAY_CANCEL) override stale last_content_by_user ("hú")
      await prisma.productItem.create({
        data: { productId: locketProd.id, secretContent: "LOCKET_PLACEHOLDER_2", status: "AVAILABLE" },
      });
      const psidPayload = "PSID_TEST_STALE_TEXT_PAYLOAD";
      const catTap = await buildFbCustomerReplyPlan({
        psid: psidPayload,
        customerName: "Sếp Button",
        payload: "FB_CAT:LOCKET",
        text: "hú",
        mode: "bridge",
      });
      expect(catTap.matchedProductsCount).toBeGreaterThanOrEqual(1);
      expect(catTap.messages!.length).toBeLessThanOrEqual(2);
      expect(catTap.imageUrl).toContain("locket");

      const pickTap = await buildFbCustomerReplyPlan({
        psid: psidPayload,
        customerName: "Sếp Button",
        payload: "FB_PICK:1",
        text: "hú",
        mode: "bridge",
      });
      expect(pickTap.createdOrderCode).toBeUndefined();
      expect(pickTap.text.toLowerCase()).toContain("locket");

      const cancelTap = await buildFbCustomerReplyPlan({
        psid: psidPayload,
        customerName: "Sếp Button",
        payload: "FB_PAY_CANCEL",
        text: "hú",
        mode: "bridge",
      });
      expect(cancelTap.buttonMode).toBe("menu");
      expect(cancelTap.text.toLowerCase()).toContain("hủy");
    } finally {
      await cleanup();
    }
  }, 30000);

  it("15. Proactive SePay payment webhook auto-delivers credentials to Messenger via Smax.ai Bot API Trigger (idempotent & non-Messenger safe)", async () => {
    const buyerPsid = "fb29398324586455984";
    const mockTriggerUrl = "https://api.smax.ai/public/bizs/khodee/triggers/test_trigger_123";
    const mockTriggerToken = "test_jwt_token_abc";
    let createdOrderId = "";

    saveStoredFbConfig({
      verifyToken: TEST_VERIFY,
      appSecret: TEST_APP_SECRET,
      pageAccessToken: "",
      smaxTriggerUrl: mockTriggerUrl,
      smaxTriggerToken: mockTriggerToken,
      smaxPagePid: "fb1507082899155497",
    });

    const stockItem = await prisma.productItem.create({
      data: {
        productId: prodId,
        secretContent: "auto_delivered_key@khodee.test|AutoPass999!",
        status: "AVAILABLE",
      },
    });

    const fetchCalls: Array<{ url: string; init: RequestInit }> = [];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("https://api.smax.ai/")) {
        fetchCalls.push({ url, init: init || {} });
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    try {
      // 1. Customer creates order in Messenger
      upsertCustomerSession(buyerPsid, { lastPresentedSlugs: [PROD_SLUG] });
      const lockPlan = await buildFbCustomerReplyPlan({
        psid: buyerPsid,
        customerName: "Hung Huy",
        text: "chốt gói 1",
        mode: "bridge",
      });
      expect(lockPlan.createdOrderCode).toMatch(/^ORD\d{6}$/);
      const orderCode = lockPlan.createdOrderCode!;

      const orderRec = await prisma.order.findUnique({ where: { orderCode } });
      expect(orderRec).toBeTruthy();
      createdOrderId = orderRec!.id;

      // 2. SePay webhook fires handleIncomingTransaction -> marks PAID, commits stock, and PROACTIVELY calls Smax.ai Trigger!
      const payRes = await handleIncomingTransaction({
        transactionId: `SEPAY_AUTODELIVER_${Date.now()}`,
        amount: orderRec!.totalAmount,
        content: `CHUYEN KHOAN ${orderCode}`,
        bankCode: "TPB",
      });
      expect(payRes.success).toBe(true);
      expect(payRes.status).toBe(OrderStatus.PAID);

      expect(fetchCalls).toHaveLength(1);
      expect(fetchCalls[0].url).toBe(mockTriggerUrl);
      const authHeader = (fetchCalls[0].init.headers as Record<string, string>)?.Authorization;
      expect(authHeader).toBe(`Bearer ${mockTriggerToken}`);

      const sentBody = JSON.parse(String(fetchCalls[0].init.body || "{}"));
      expect(sentBody.customer).toEqual({
        id: "29398324586455984",
        page_id: "1507082899155497",
      });
      const r1 = sentBody.attrs.find((a: any) => a.name === "ai_reply_1")?.value || "";
      expect(r1).toContain(orderCode);
      expect(r1.toLowerCase()).toContain("bàn giao");
      expect(r1).toMatch(/AutoPass999!|topsecretpass/);

      // 3. Re-calling pushMessengerOrderAutoDelivery without force is idempotent (0 duplicate Smax pushes)
      const secondPush = await pushMessengerOrderAutoDelivery(orderCode);
      expect(secondPush.pushed).toBe(false);
      expect(secondPush.reason).toBe("already_delivered");
      expect(fetchCalls).toHaveLength(1);

      // 4. Non-Messenger website order (ORDFB998877) is strictly a no-op (never calls Smax)
      const webPush = await pushMessengerOrderAutoDelivery(ORDER_CODE);
      expect(webPush.pushed).toBe(false);
      expect(webPush.reason).toBe("not_messenger_order");
      expect(fetchCalls).toHaveLength(1);
    } finally {
      fetchSpy.mockRestore();
      if (createdOrderId) {
        await prisma.paymentTransaction.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
        await prisma.paymentIntent.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
        await prisma.productItem.updateMany({ where: { orderId: createdOrderId }, data: { orderId: null, status: "AVAILABLE" } }).catch(() => {});
        await prisma.orderItem.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
        await prisma.order.deleteMany({ where: { id: createdOrderId } }).catch(() => {});
      }
      await prisma.productItem.deleteMany({ where: { id: stockItem.id } }).catch(() => {});
    }
  });

  it("16. Button-First Shop Gate blocks unrequested AI chat until FB_SUPPORT_MODE is tapped, delivers zero-clutter image+button cards, and serves on-demand guides", async () => {
    const psid = "PSID_BUTTON_FIRST_16";

    // 1. Default mode: casual chat returns 1-line button menu (NO free-text AI chat, has_r1 = no under qr=1)
    const freeTextRes = await fbBridgeGet(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${psid}&name=Khach&text=${encodeURIComponent("shop tư vấn giúp mình nên mua gì đi")}`,
        { method: "GET" }
      )
    );
    const freeTextJson = await freeTextRes.json();
    expect(freeTextJson.btn_mode).toBe("menu");
    expect(freeTextJson.route).toBe("menu");
    expect(freeTextJson.clear_payload).toBe("");
    expect(freeTextJson.has_r1).toBe("no");
    expect(freeTextJson.has_image).toBe("no");
    expect(freeTextJson.btn_text).toContain("Chăm sóc & Hỗ trợ");

    // 2. Category tap (FB_CAT:AI) under qr=1 -> zero pre-image text (has_r1 = no), PNG image + compact btn_text for permanent Pick Buttons
    const catRes = await fbBridgeGet(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${psid}&name=Khach&payload=FB_CAT:AI&text=stale`,
        { method: "GET" }
      )
    );
    const catJson = await catRes.json();
    expect(catJson.has_r1).toBe("no");
    expect(catJson.has_image).toBe("yes");
    expect(catJson.btn_mode).toMatch(/^pick_[123]$/);
    expect(catJson.route).toMatch(/^img_pick[123]$/);
    expect(catJson.btn_text.length).toBeGreaterThan(10);

    // 3. Tapping [💬 Chăm sóc & Hỗ trợ] (FB_SUPPORT_MODE) unlocks normal chatting (buttonMode = support)
    const supTapRes = await fbBridgeGet(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${psid}&name=Khach&payload=FB_SUPPORT_MODE&text=stale`,
        { method: "GET" }
      )
    );
    const supTapJson = await supTapRes.json();
    expect(supTapJson.btn_mode).toBe("support");
    expect(supTapJson.btn_text).toContain("Chăm sóc & Hỗ trợ");

    // 4. While in support mode, general message gets support reply (stays in support mode, NOT forced back to menu)
    const chatRes = await fbBridgeGet(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${psid}&name=Khach&text=${encodeURIComponent("mình muốn hỏi thêm về chính sách đổi gói")}`,
        { method: "GET" }
      )
    );
    const chatJson = await chatRes.json();
    expect(chatJson.btn_mode).toBe("support");

    // 5. Tapping [🛒 Menu mua nhanh] (FB_MENU) locks back to Button Shop mode
    const menuBack = await fbBridgeGet(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${psid}&name=Khach&payload=FB_MENU&text=stale`,
        { method: "GET" }
      )
    );
    expect((await menuBack.json()).btn_mode).toBe("menu");

    const afterMenu = await fbBridgeGet(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${psid}&name=Khach&text=${encodeURIComponent("cho mình hỏi xíu")}`,
        { method: "GET" }
      )
    );
    expect((await afterMenu.json()).btn_mode).toBe("menu");

    // 6. On-demand [📖 Xem hướng dẫn] (FB_DELIVERED_GUIDE) serves clean numbered steps without duplicate "2. 1." prefixes
    upsertCustomerSession(psid, { lastDeliveredOrderCode: ORDER_CODE, deliveredOrderCodes: [ORDER_CODE] });
    const guideRes = await fbBridgeGet(
      new NextRequest(
        `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${psid}&name=Khach&payload=FB_DELIVERED_GUIDE&text=stale`,
        { method: "GET" }
      )
    );
    const guideJson = await guideRes.json();
    expect(guideJson.btn_mode).toBe("support");
    expect(guideJson.btn_text).toContain("Hướng dẫn");
    expect(guideJson.btn_text).toContain(ORDER_CODE);
    expect(guideJson.btn_text).not.toMatch(/\b2\.\s*1\./);
  });

  it("17. Multi-page SMAX_PAGE_TRIGGERS routes auto-delivery per Page (FeedBack Sober vs KhoDee) and avoids 'để code' variant false positive", async () => {
    // 1. Programming question "để code" must NOT trigger false-positive "mã code/key hiện chưa có hàng"
    const devGap = detectVariantAndStockGap({
      rawQuery: "chatgpt plus với claude nên dùng cái nào để code",
      inStockMatches: [
        {
          id: "gpt_1",
          slug: "chatgpt-plus-1-thang",
          title: "Tài Khoản ChatGPT Plus 1 Tháng",
          price: 189000,
          categorySlug: "ai-tool",
          categoryName: "AI",
          description: "ChatGPT Plus",
          stockCount: 5,
          url: "https://daitruongstore.fly.dev/products/chatgpt-plus-1-thang",
        },
      ],
      outOfStockCatalog: [],
    });
    expect(devGap.variantGap).toBeUndefined();

    // Explicit redeem/license code request STILL detects code variant gap accurately
    const redeemGap = detectVariantAndStockGap({
      rawQuery: "có mã code chatgpt không shop",
      inStockMatches: [
        {
          id: "gpt_1",
          slug: "chatgpt-plus-1-thang",
          title: "Tài Khoản ChatGPT Plus 1 Tháng",
          price: 189000,
          categorySlug: "ai-tool",
          categoryName: "AI",
          description: "ChatGPT Plus",
          stockCount: 5,
          url: "https://daitruongstore.fly.dev/products/chatgpt-plus-1-thang",
        },
      ],
      outOfStockCatalog: [],
    });
    expect(redeemGap.variantGap?.type).toBe("variant_oos");
    expect(redeemGap.variantGap?.shortSubject).toBe("mã code/key ChatGPT");

    // 2. Multi-page Smax Trigger routing via bridge page_pid
    const soberPsid = "fb99001122334455";
    const soberPagePid = "fb111582241461515";
    const soberTriggerUrl = "https://api.smax.ai/public/bizs/khodee/triggers/sober_trigger_001";
    const soberTriggerToken = "jwt_sober_001";
    const khodeeTriggerUrl = "https://api.smax.ai/public/bizs/khodee/triggers/khodee_trigger_002";
    const khodeeTriggerToken = "jwt_khodee_002";

    saveStoredFbConfig({
      verifyToken: TEST_VERIFY,
      appSecret: TEST_APP_SECRET,
      pageAccessToken: "",
      smaxTriggerUrl: khodeeTriggerUrl,
      smaxTriggerToken: khodeeTriggerToken,
      smaxPagePid: "fb1507082899155497",
      smaxPageTriggers: {
        fb111582241461515: { url: soberTriggerUrl, token: soberTriggerToken },
        fb1507082899155497: { url: khodeeTriggerUrl, token: khodeeTriggerToken },
      },
    });

    const stockItem = await prisma.productItem.create({
      data: {
        productId: prodId,
        secretContent: "sober_auto_deliver@khodee.test|SoberPass777!",
        status: "AVAILABLE",
      },
    });

    const fetchCalls: Array<{ url: string; init: RequestInit }> = [];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("https://api.smax.ai/")) {
        fetchCalls.push({ url, init: init || {} });
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    let createdOrderId = "";
    try {
      // Customer chats on FeedBack Sober page -> bridge stores pagePid on session
      upsertCustomerSession(soberPsid, { lastPresentedSlugs: [PROD_SLUG] });
      const lockRes = await fbBridgeGet(
        new NextRequest(
          `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${soberPsid}&page_pid=${soberPagePid}&name=KhachSober&payload=FB_PICK:1&text=stale`,
          { method: "GET" }
        )
      );
      const lockJson = await lockRes.json();
      expect(lockJson.pending_order).toMatch(/^ORD\d{6}$/);
      const orderCode = lockJson.pending_order;

      // Unexpanded template {{page_pid}} must NOT overwrite saved pagePid!
      await fbBridgeGet(
        new NextRequest(
          `https://daitruongstore.fly.dev/api/webhooks/facebook/bridge?key=${TEST_VERIFY}&qr=1&psid=${soberPsid}&page_pid=${encodeURIComponent("{{page_pid}}")}&name=KhachSober&text=hu`,
          { method: "GET" }
        )
      );

      const orderRec = await prisma.order.findUnique({ where: { orderCode } });
      expect(orderRec).toBeTruthy();
      createdOrderId = orderRec!.id;

      // SePay payment webhook fires -> must push specifically to FeedBack Sober's trigger URL & token!
      const payRes = await handleIncomingTransaction({
        transactionId: `SEPAY_SOBER_${Date.now()}`,
        amount: orderRec!.totalAmount,
        content: `CHUYEN KHOAN ${orderCode}`,
        bankCode: "TPB",
      });
      expect(payRes.success).toBe(true);
      expect(fetchCalls).toHaveLength(1);
      expect(fetchCalls[0].url).toBe(soberTriggerUrl);
      expect((fetchCalls[0].init.headers as Record<string, string>)?.Authorization).toBe(
        `Bearer ${soberTriggerToken}`
      );
      const body = JSON.parse(String(fetchCalls[0].init.body || "{}"));
      expect(body.customer).toEqual({
        id: "99001122334455",
        page_id: "111582241461515",
      });
    } finally {
      fetchSpy.mockRestore();
      if (createdOrderId) {
        await prisma.paymentTransaction.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
        await prisma.paymentIntent.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
        await prisma.productItem.updateMany({ where: { orderId: createdOrderId }, data: { orderId: null, status: "AVAILABLE" } }).catch(() => {});
        await prisma.orderItem.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
        await prisma.order.deleteMany({ where: { id: createdOrderId } }).catch(() => {});
      }
      await prisma.productItem.deleteMany({ where: { id: stockItem.id } }).catch(() => {});
    }
  });
});
