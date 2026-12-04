/**
 * migrate-tele-to-api-mappings.js
 * Migrates stale/fake-stock TELEGRAM_BOT product mappings to live HTTP API suppliers
 * (DKEY_API / XOAINON_API) with customConfig.priceLock = true so cron keeps stock
 * real-time while preserving curated retail prices, and zeroes remaining static bot stock.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const MIGRATIONS = [
  {
    slug: "chatgpt-plus-1-thang-bhf",
    supplierCode: "XOAINON_API",
    supplierProductCode: "local_1",
    defaultCost: 148000,
    expectedRetailPrice: 299000,
    forceDropship: true,
    warrantyPolicy: "Bảo hành full 30 ngày (1 đổi 1 suốt thời gian sử dụng).",
    alternativeSuppliers: [
      { supplierCode: "DKEY_API", supplierProductCode: "6afc36b7d8b8b2c2b4b651f0", supplierPrice: 150000 },
      { supplierCode: "DKEY_API", supplierProductCode: "6b077b59cc10418e66c6f02b", supplierPrice: 165000 },
    ],
  },
  {
    slug: "chatgpt-plus-1-thang",
    supplierCode: "XOAINON_API",
    supplierProductCode: "local_37",
    defaultCost: 89000,
    expectedRetailPrice: 199000,
    extraConfig: { ctvPrice: 159000 },
    alternativeSuppliers: [
      { supplierCode: "DKEY_API", supplierProductCode: "6b0fde34035522f04bd21570", supplierPrice: 125000 },
    ],
  },
  {
    slug: "youtube-premium-3-thang",
    supplierCode: "DKEY_API",
    supplierProductCode: "6ad0f16102296012a312bc0e",
    defaultCost: 100000,
    expectedRetailPrice: 169000,
  },
  {
    slug: "youtube-premium-6-thang",
    supplierCode: "DKEY_API",
    supplierProductCode: "6ac8e568fac0129822284756",
    defaultCost: 220000,
    expectedRetailPrice: 349000,
  },
  {
    slug: "wink-vip-90-ngay-bhf",
    supplierCode: "DKEY_API",
    supplierProductCode: "6a8e9a355bc0bcbeecc9aadb",
    defaultCost: 220000,
    expectedRetailPrice: 349000,
  },
  {
    slug: "kling-ai-video-66-credits",
    supplierCode: "DKEY_API",
    supplierProductCode: "6a3f1008cc06fe4bc3ab8e27",
    defaultCost: 15000,
    expectedRetailPrice: 20000,
  },
  {
    slug: "netflix-premium-4k-1-thang",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b0c42347d23f6c2af9c3ab6",
    defaultCost: 60000,
    expectedRetailPrice: 99000,
    alternativeSuppliers: [
      { supplierCode: "DKEY_API", supplierProductCode: "6ae49877d8eb770c7f282eb8", supplierPrice: 65000 },
    ],
  },
  {
    slug: "slot-chatgpt-business-1-thang",
    supplierCode: "DKEY_API",
    supplierProductCode: "6aa4079751155c938b655d88",
    defaultCost: 119000,
    expectedRetailPrice: 199000,
    extraConfig: { ctvPrice: 175000 },
    alternativeSuppliers: [],
  },
  {
    slug: "muse-ai-2-ty-token",
    supplierCode: "XOAINON_API",
    supplierProductCode: "local_88",
    defaultCost: 2900,
    expectedRetailPrice: 19000,
  },
];

const ZERO_STATIC_TELE_SLUGS = [
  "chatgpt-free-verify-phone",
  "canva-pro-admin-100-slots-1-thang",
  "gemini-ai-plus-400gb-6-thang-chinh-chu",
  "grok-premium-cursor-ai",
];

function safeParseJson(raw) {
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function main() {
  console.log("=== MIGRATE TELE MAPPINGS TO LIVE HTTP APIS ===");

  const suppliers = await prisma.supplier.findMany({
    where: { code: { in: ["DKEY_API", "XOAINON_API"] } },
  });
  const supplierByCode = new Map(suppliers.map((s) => [s.code, s]));

  for (const cfg of MIGRATIONS) {
    const supplier = supplierByCode.get(cfg.supplierCode);
    if (!supplier) {
      throw new Error(`Supplier ${cfg.supplierCode} not found in DB`);
    }

    const product = await prisma.product.findUnique({
      where: { slug: cfg.slug },
      include: { supplierMapping: true },
    });
    if (!product) {
      console.log(`- SKIP ${cfg.slug}: product not found`);
      continue;
    }

    const retailPrice = product.price || cfg.expectedRetailPrice;
    const markupValue = Math.max(0, retailPrice - cfg.defaultCost);
    const prevConfig = safeParseJson(product.supplierMapping?.customConfig);
    const nextConfig = {
      ...prevConfig,
      ...(cfg.extraConfig || {}),
      priceLock: true,
      retailPrice,
    };

    if (cfg.warrantyPolicy) {
      nextConfig.warrantyPolicy = cfg.warrantyPolicy;
    }

    if (Array.isArray(cfg.alternativeSuppliers)) {
      nextConfig.alternativeSuppliers = cfg.alternativeSuppliers;
    } else if (Array.isArray(prevConfig.alternativeSuppliers)) {
      nextConfig.alternativeSuppliers = prevConfig.alternativeSuppliers.filter(
        (alt) => !String(alt?.supplierCode || "").endsWith("_TELE")
      );
    }

    if (cfg.forceDropship && product.fulfillmentType !== "API_DROPSHIP") {
      await prisma.product.update({
        where: { id: product.id },
        data: { fulfillmentType: "API_DROPSHIP" },
      });
    }

    await prisma.supplierProductMapping.upsert({
      where: { productId: product.id },
      update: {
        supplierId: supplier.id,
        supplierProductCode: cfg.supplierProductCode,
        supplierPrice: cfg.defaultCost,
        markupType: "FIXED_AMOUNT",
        markupValue,
        supplierStock: 0,
        isAutoSync: true,
        customConfig: JSON.stringify(nextConfig),
      },
      create: {
        productId: product.id,
        supplierId: supplier.id,
        supplierProductCode: cfg.supplierProductCode,
        supplierPrice: cfg.defaultCost,
        markupType: "FIXED_AMOUNT",
        markupValue,
        supplierStock: 0,
        isAutoSync: true,
        customConfig: JSON.stringify(nextConfig),
      },
    });

    console.log(
      `- MIGRATED ${cfg.slug} -> ${cfg.supplierCode}#${cfg.supplierProductCode} (retail=${retailPrice}đ, priceLock=true, alts=${(nextConfig.alternativeSuppliers || []).length})`
    );
  }

  for (const slug of ZERO_STATIC_TELE_SLUGS) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: { supplierMapping: { include: { supplier: true } } },
    });
    if (
      product?.supplierMapping &&
      product.supplierMapping.supplier?.type === "TELEGRAM_BOT"
    ) {
      await prisma.supplierProductMapping.update({
        where: { id: product.supplierMapping.id },
        data: { supplierStock: 0 },
      });
      console.log(
        `- ZEROED stale tele stock: ${slug} (${product.supplierMapping.supplier.code})`
      );
    }
  }

  const remainingTele = await prisma.supplierProductMapping.findMany({
    where: {
      supplier: { type: "TELEGRAM_BOT" },
      product: { isActive: true },
    },
    include: {
      product: { select: { slug: true } },
      supplier: { select: { code: true, isActive: true } },
    },
  });
  console.log("=== REMAINING ACTIVE TELEGRAM_BOT MAPPINGS ===");
  for (const m of remainingTele) {
    console.log(
      `  ${m.product?.slug}: ${m.supplier?.code} (active=${m.supplier?.isActive}, stock=${m.supplierStock}, autoSync=${m.isAutoSync})`
    );
  }
}

main()
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
