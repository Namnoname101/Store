import crypto from "crypto";
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { prisma, FulfillmentType, OrderStatus } from "@/lib/prisma";
import { GET as fbWebhookGet, POST as fbWebhookPost } from "@/app/api/webhooks/facebook/route";
import {
  GET as fbBridgeGet,
  POST as fbBridgePost,
} from "@/app/api/webhooks/facebook/bridge/route";
import { verifyMetaWebhookSignature } from "@/services/facebook-messenger/fb-messenger-client";
import {
  appendConversationTurn,
  clearFbTestFiles,
  getConversationHistory,
  getEffectiveFbConfig,
  isAiPausedForCustomer,
  resumeAiForCustomer,
  saveStoredFbConfig,
} from "@/services/facebook-messenger/fb-messenger-state.service";
import {
  buildFbCustomerReplyPlan,
  buildSoulfulSystemPrompt,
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

  it("4. Looks up real ORD order safely without leaking raw credentials", async () => {
    const orderPlan = await buildFbCustomerReplyPlan({
      psid: "PSID_ORDER_1",
      customerName: "An",
      text: `Tra giup minh don ${ORDER_CODE}`,
    });

    expect(orderPlan.matchedOrderCode).toBe(ORDER_CODE);
    expect(orderPlan.text).toContain(ORDER_CODE);
    expect(orderPlan.text).toContain("189.000đ");
    expect(orderPlan.text).toContain(`/orders/${ORDER_CODE}`);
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
      expect(plan.text).toContain("Kho DEE");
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

    // "he lo" must NEVER falsely match locket-gold via substring "lo"
    expect(searchLiveCatalogForQuery(mockCatalog, "he lo")).toHaveLength(0);
    // "ai" must NEVER falsely match "tai-khoan-netflix" via substring "t[ai]"
    const aiMatches = searchLiveCatalogForQuery(mockCatalog, "ai");
    expect(aiMatches.some((p) => p.slug === "tai-khoan-netflix-4k")).toBe(false);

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
    expect(prompt).toContain("KHÔNG chào giới thiệu lại cả shop từ đầu");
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

    // Valid Smax.ai / Botcake POST request -> flat reply fields + dynamic messages array with generic product cards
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
    expect(okJson.reply).toContain("189.000đ");
    expect(okJson.product_url).toContain(`/products/${PROD_SLUG}`);
    expect(Array.isArray(okJson.messages)).toBe(true);
    expect(okJson.messages.some((m: any) => m?.attachment?.payload?.template_type === "generic")).toBe(
      true
    );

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
    expect(mcJson.content.messages[0].text).toContain("Kho DEE");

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
    expect(followJson.messages).toEqual([]);
  });
});
