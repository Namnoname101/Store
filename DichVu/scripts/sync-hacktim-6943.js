/**
 * sync-hacktim-6943.js
 * Publishes HackTim #6943 (TikTok Followers | Tây Hiếm tụt | 5K/Ngày)
 * as a white-label storefront product without overwriting prices of other catalog items.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const CFG = {
  slug: "tang-follow-tiktok-tay-hiem-tut",
  title: "Tăng Follower TikTok Tây Hiếm Tụt (5K/Ngày · Max 12K)",
  price: 45,
  originalPrice: 79,
  minQuantity: 50,
  maxQuantity: 12000,
  serviceCode: "6943",
  fallbackCost: 20,
  thumbnailUrl: "/images/products/tiktok-follow-intl.svg",
  description: [
    "• Hình thức chạy: Dán đường link kênh TikTok công khai của bạn (https://www.tiktok.com/@username) và chọn số lượng cần tăng.",
    "• Nguồn & chất lượng: Follower tài khoản Quốc tế (Tây), tỷ lệ hiếm tụt, hỗ trợ kéo follow ổn định để mở Livestream, gắn giỏ hàng TikTok Shop hoặc tăng độ uy tín kênh.",
    "• Tốc độ & giới hạn: Tốc độ ~5.000 follow/ngày; nhận đơn tối thiểu 50 follow, tối đa 12.000 follow/đơn.",
    "• Chính sách bảo hành: Gói KHÔNG bảo hành tự động (nhờ nguồn Tây hiếm tụt); có hỗ trợ hủy đơn hoàn tiền nếu đơn bị treo trước khi chạy.",
    "• Điều kiện chạy: Để tài khoản TikTok ở chế độ Công khai (Public) và không đổi username/ID kênh trong suốt quá trình xử lý.",
  ].join("\n"),
};

async function main() {
  console.log("=== SYNC HACKTIM #6943 TIKTOK FOLLOWERS ===");

  const supplier = await prisma.supplier.findUnique({
    where: { code: "HACKTIM" },
  });
  if (!supplier || !supplier.apiKey) {
    throw new Error("Missing active HACKTIM supplier or apiKey in DB");
  }

  const fxRate = Number(supplier.apiSecret) || 27000;
  let liveCost = CFG.fallbackCost;
  let liveMax = CFG.maxQuantity;

  const res = await fetch(supplier.baseUrl || "https://hacktim.com/api/v2", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      key: supplier.apiKey.trim(),
      action: "services",
    }),
  });
  if (!res.ok) {
    throw new Error(`HackTim services HTTP ${res.status}`);
  }
  const services = await res.json();
  if (!Array.isArray(services)) {
    throw new Error(`HackTim services invalid payload: ${JSON.stringify(services)}`);
  }

  const svc = services.find((s) => String(s.service) === CFG.serviceCode);
  if (!svc) {
    throw new Error(`HackTim service #${CFG.serviceCode} not found in live API`);
  }

  liveCost = Math.max(1, Math.ceil((Number(svc.rate || 0) * fxRate) / 1000));
  if (Number(svc.max) > 0) {
    liveMax = Number(svc.max);
  }
  const markupValue = CFG.price - liveCost;
  if (markupValue <= 0) {
    throw new Error(`Unsafe markup (${CFG.price} - ${liveCost} = ${markupValue})`);
  }

  const category = await prisma.category.upsert({
    where: { slug: "dich-vu-mxh" },
    update: {},
    create: {
      name: "Dịch Vụ MXH (TikTok, Facebook, IG, Telegram)",
      slug: "dich-vu-mxh",
      description: "Dịch vụ tăng tương tác mạng xã hội tự động 24/7",
    },
  });

  const product = await prisma.product.upsert({
    where: { slug: CFG.slug },
    update: {
      title: CFG.title,
      description: CFG.description,
      price: CFG.price,
      originalPrice: CFG.originalPrice,
      type: "COURSE_LINK",
      thumbnailUrl: CFG.thumbnailUrl,
      isActive: true,
      fulfillmentType: "API_DROPSHIP",
      minQuantity: CFG.minQuantity,
      maxQuantity: liveMax,
      categoryId: category.id,
    },
    create: {
      slug: CFG.slug,
      title: CFG.title,
      description: CFG.description,
      price: CFG.price,
      originalPrice: CFG.originalPrice,
      type: "COURSE_LINK",
      thumbnailUrl: CFG.thumbnailUrl,
      isActive: true,
      fulfillmentType: "API_DROPSHIP",
      minQuantity: CFG.minQuantity,
      maxQuantity: liveMax,
      categoryId: category.id,
    },
  });

  await prisma.supplierProductMapping.upsert({
    where: { productId: product.id },
    update: {
      supplierId: supplier.id,
      supplierProductCode: CFG.serviceCode,
      supplierPrice: liveCost,
      supplierStock: 999999,
      markupType: "FIXED_AMOUNT",
      markupValue,
      isAutoSync: true,
      lastSyncAt: new Date(),
      customConfig: JSON.stringify({
        supplierCost: liveCost,
        speed: "5k_per_day",
        refill: Boolean(svc.refill),
        cancel: Boolean(svc.cancel),
      }),
    },
    create: {
      productId: product.id,
      supplierId: supplier.id,
      supplierProductCode: CFG.serviceCode,
      supplierPrice: liveCost,
      supplierStock: 999999,
      markupType: "FIXED_AMOUNT",
      markupValue,
      isAutoSync: true,
      lastSyncAt: new Date(),
      customConfig: JSON.stringify({
        supplierCost: liveCost,
        speed: "5k_per_day",
        refill: Boolean(svc.refill),
        cancel: Boolean(svc.cancel),
      }),
    },
  });

  console.log(
    `[OK] ${CFG.slug} | price=${CFG.price}d (orig ${CFG.originalPrice}d) | HACKTIM:#${CFG.serviceCode} | rate=${svc.rate} | cost=${liveCost}d | markup=+${markupValue}d | min=${CFG.minQuantity} max=${liveMax} | bal=${supplier.currentBalance}d`
  );
}

main()
  .catch((err) => {
    console.error("[SYNC HACKTIM #6943 ERROR]", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
