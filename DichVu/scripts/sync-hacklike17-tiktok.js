/**
 * sync-hacklike17-tiktok.js
 * Registers/updates the HACKLIKE17 supplier (SMM Panel API v2) and publishes
 * the two empirically speed-benchmarked TikTok Heart servers:
 *  - #213 (sv5): Instant (<1–2 min), +20–38% over-delivery, No Refill
 *  - #656 (sv10): Fast (~2–4 min), high retention (~98% non-drop), No Refill
 *
 * Security: API key must be supplied via HACKLIKE17_API_KEY env var on initial
 * provisioning (or preserved from existing DB Supplier row on subsequent runs).
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const HACKLIKE17_USD_TO_VND = 27500;

const TIKTOK_HEART_PRODUCTS = [
  {
    slug: "tang-tim-tiktok-sieu-toc-len-lien",
    title: "Tăng Tim Video TikTok Siêu Tốc (Lên Liền ~1–2 Phút · Bù Dư)",
    price: 65,
    originalPrice: 99,
    minQuantity: 100,
    maxQuantity: 3000,
    serviceCode: "213",
    fallbackCost: 32,
    description: [
      "• Tốc độ thực tế (đã test trực tiếp): Tim bắt đầu nhảy chỉ sau ~25–30 giây và hoàn thành mốc 100 tim trong khoảng ~1–2 phút.",
      "• Chạy bù dư tự nhiên: Đơn thực tế thường lên dư thêm ~20–35% so với số lượng đặt.",
      "• Chính sách bảo hành: Gói KHÔNG bảo hành (có thể dao động giảm nhẹ ~8–12% trong quá trình chạy nhưng lượng dư vẫn vượt số lượng đặt).",
      "• Điều kiện chạy: Video phải để Công khai, giữ nguyên link/username trong suốt quá trình chạy và không đặt dồn nhiều đơn cùng lúc cho 1 video.",
      "• Lưu ý theo dõi: Hệ thống theo dõi tiến độ đọc trực tiếp từ bộ đếm TikTok live; trạng thái Completed trên server đối soát có thể cập nhật chậm hơn thực tế vài phút.",
    ].join("\n"),
  },
  {
    slug: "tang-tim-tiktok-nhanh-on-dinh",
    title: "Tăng Tim Video TikTok Nhanh Ổn Định (Không Tụt · ~2–4 Phút)",
    price: 55,
    originalPrice: 89,
    minQuantity: 50,
    maxQuantity: 100000,
    serviceCode: "656",
    fallbackCost: 28,
    description: [
      "• Tốc độ thực tế (đã test trực tiếp): Chờ khởi tạo ~2 phút rồi lên đủ 100% số lượng tim đặt trong vòng ~2–4 phút.",
      "• Độ ổn định cao: Tỉ lệ giữ tim sau khi chạy rất chắc (~98%+ không tụt), phù hợp cả đơn nhỏ từ 50 tim lẫn đơn lớn tối đa 100.000 tim.",
      "• Chính sách bảo hành: Gói không áp dụng nút bảo hành tự động trên server, đổi lại số tim thực tế giữ ổn định ngay từ đầu.",
      "• Điều kiện chạy: Video phải để Công khai, không ẩn/xóa video hoặc đổi username khi đơn đang xử lý.",
      "• Lưu ý theo dõi: Bộ đếm live trên trang tra cứu cập nhật trực tiếp từ TikTok ngay khi tim nổ (trạng thái server đối soát có thể chuyển Completed sau thực tế vài phút).",
    ].join("\n"),
  },
];

async function fetchLiveServices(apiKey) {
  const res = await fetch("https://hacklike17.com/api/v2", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ key: apiKey.trim(), action: "services" }),
  });
  if (!res.ok) {
    throw new Error(`Hacklike17 services HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) {
    throw new Error(`Hacklike17 services invalid payload: ${JSON.stringify(data)}`);
  }
  return data;
}

async function fetchLiveBalanceVnd(apiKey) {
  const res = await fetch("https://hacklike17.com/api/v2", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ key: apiKey.trim(), action: "balance" }),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.error) {
    return null;
  }
  const usd = Number(data?.balance ?? 0);
  return Number.isFinite(usd) ? Math.round(usd * HACKLIKE17_USD_TO_VND) : null;
}

async function main() {
  console.log("=== SYNC HACKLIKE17 SUPPLIER & TIKTOK HEART CHANNELS ===");

  const existingSupplier = await prisma.supplier.findUnique({
    where: { code: "HACKLIKE17" },
  });
  const apiKey = (process.env.HACKLIKE17_API_KEY || existingSupplier?.apiKey || "").trim();
  if (!apiKey) {
    throw new Error("Missing HACKLIKE17_API_KEY env var and no existing HACKLIKE17 key in DB");
  }

  const liveBalance = await fetchLiveBalanceVnd(apiKey);
  const supplier = await prisma.supplier.upsert({
    where: { code: "HACKLIKE17" },
    update: {
      name: "Hacklike17 (SMM API v2)",
      type: "HACKLIKE17",
      baseUrl: "https://hacklike17.com/api/v2",
      apiKey,
      apiSecret: String(HACKLIKE17_USD_TO_VND),
      isActive: true,
      ...(liveBalance !== null ? { currentBalance: liveBalance } : {}),
    },
    create: {
      code: "HACKLIKE17",
      name: "Hacklike17 (SMM API v2)",
      type: "HACKLIKE17",
      baseUrl: "https://hacklike17.com/api/v2",
      apiKey,
      apiSecret: String(HACKLIKE17_USD_TO_VND),
      isActive: true,
      currentBalance: liveBalance ?? 0,
    },
  });
  console.log(`[SUPPLIER] ${supplier.code} | type=${supplier.type} | balance=${supplier.currentBalance}d`);

  const smmCategory = await prisma.category.upsert({
    where: { slug: "dich-vu-mxh" },
    update: {},
    create: {
      name: "Dịch Vụ MXH (TikTok, Facebook, IG, Telegram)",
      slug: "dich-vu-mxh",
      description: "Dịch vụ tăng tương tác mạng xã hội tự động 24/7",
    },
  });

  const liveServices = await fetchLiveServices(apiKey);
  const serviceMap = new Map(liveServices.map((s) => [String(s.service), s]));

  for (const cfg of TIKTOK_HEART_PRODUCTS) {
    const svc = serviceMap.get(cfg.serviceCode);
    const liveCost = svc
      ? Math.max(1, Math.ceil((Number(svc.rate || 0) * HACKLIKE17_USD_TO_VND) / 1000))
      : cfg.fallbackCost;
    const markupValue = cfg.price - liveCost;

    const product = await prisma.product.upsert({
      where: { slug: cfg.slug },
      update: {
        title: cfg.title,
        description: cfg.description,
        price: cfg.price,
        originalPrice: cfg.originalPrice,
        type: "COURSE_LINK",
        thumbnailUrl: "/images/brands/tiktok.svg",
        isActive: true,
        fulfillmentType: "API_DROPSHIP",
        minQuantity: cfg.minQuantity,
        maxQuantity: cfg.maxQuantity,
        categoryId: smmCategory.id,
      },
      create: {
        slug: cfg.slug,
        title: cfg.title,
        description: cfg.description,
        price: cfg.price,
        originalPrice: cfg.originalPrice,
        type: "COURSE_LINK",
        thumbnailUrl: "/images/brands/tiktok.svg",
        isActive: true,
        fulfillmentType: "API_DROPSHIP",
        minQuantity: cfg.minQuantity,
        maxQuantity: cfg.maxQuantity,
        categoryId: smmCategory.id,
      },
    });

    await prisma.supplierProductMapping.upsert({
      where: { productId: product.id },
      update: {
        supplierId: supplier.id,
        supplierProductCode: cfg.serviceCode,
        supplierPrice: liveCost,
        supplierStock: 999999,
        markupType: "FIXED_AMOUNT",
        markupValue,
        isAutoSync: true,
        lastSyncAt: new Date(),
        customConfig: JSON.stringify({
          supplierCost: liveCost,
          testedSpeed: cfg.serviceCode === "213" ? "instant_1_2_min" : "fast_2_4_min",
        }),
      },
      create: {
        productId: product.id,
        supplierId: supplier.id,
        supplierProductCode: cfg.serviceCode,
        supplierPrice: liveCost,
        supplierStock: 999999,
        markupType: "FIXED_AMOUNT",
        markupValue,
        isAutoSync: true,
        lastSyncAt: new Date(),
        customConfig: JSON.stringify({
          supplierCost: liveCost,
          testedSpeed: cfg.serviceCode === "213" ? "instant_1_2_min" : "fast_2_4_min",
        }),
      },
    });

    console.log(
      `[OK] ${cfg.slug} | price=${cfg.price}d (orig ${cfg.originalPrice}d) | HACKLIKE17:#${cfg.serviceCode} | cost=${liveCost}d | markup=+${markupValue}d | min=${cfg.minQuantity} max=${cfg.maxQuantity}`
    );
  }
}

main()
  .catch((err) => {
    console.error("[SYNC HACKLIKE17 ERROR]", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
