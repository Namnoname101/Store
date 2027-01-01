/**
 * migrate-tele-to-api-mappings.js
 * Migrates stale/fake-stock TELEGRAM_BOT product mappings to live HTTP API suppliers
 * (DKEY_API / XOAINON_API / CHODAUMOI_API / KHOMMO_API / LOCKET_VN) with
 * customConfig.priceLock = true so cron keeps stock real-time while preserving
 * curated retail prices, cleans all remaining *_TELE fallbacks, enables price-locked
 * live stock sync on HTTP API products, and zeroes remaining static bot stock.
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
    defaultCost: 150000,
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
    maxQuantity: 1, // Canboso purchaseRequirements.quantityFixed = 1
    alternativeSuppliers: [],
  },
  {
    slug: "youtube-premium-6-thang",
    supplierCode: "DKEY_API",
    supplierProductCode: "6ac8e568fac0129822284756",
    defaultCost: 220000,
    expectedRetailPrice: 349000,
    maxQuantity: 1, // Canboso purchaseRequirements.quantityFixed = 1
    alternativeSuppliers: [],
  },
  {
    slug: "wink-vip-90-ngay-bhf",
    supplierCode: "DKEY_API",
    supplierProductCode: "6a8e9a355bc0bcbeecc9aadb",
    defaultCost: 220000,
    expectedRetailPrice: 349000,
    alternativeSuppliers: [],
  },
  {
    slug: "kling-ai-video-66-credits",
    supplierCode: "DKEY_API",
    supplierProductCode: "6a3f1008cc06fe4bc3ab8e27",
    defaultCost: 15000,
    expectedRetailPrice: 20000,
    alternativeSuppliers: [],
  },
  {
    slug: "netflix-premium-4k-1-thang",
    supplierCode: "CHODAUMOI_API",
    supplierProductCode: "ds_axn0un",
    defaultCost: 75000,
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
    alternativeSuppliers: [],
  },
  {
    slug: "canva-pro-admin-100-slots-1-thang",
    supplierCode: "DKEY_API",
    supplierProductCode: "6aa91a5d910baa7b963c4f68",
    defaultCost: 49000,
    expectedRetailPrice: 89000,
    overrideRetailPrice: 89000, // DKEY API cost 49k -> 89k charm price (+81.6% on cost, CTV 10% safe)
    overrideOriginalPrice: 149000,
    warrantyPolicy: "Bảo hành full 30 ngày (1 đổi 1 suốt thời gian sử dụng).",
    alternativeSuppliers: [],
  },
  {
    slug: "gemini-ai-plus-400gb-6-thang-chinh-chu",
    supplierCode: "DKEY_API",
    supplierProductCode: "6afab09bcf8ca0be16b0a70a",
    defaultCost: 29000,
    expectedRetailPrice: 59000,
    overrideRetailPrice: 59000, // DKEY API cost 29k -> 59k charm price (+103% on cost, CTV 10% safe)
    overrideOriginalPrice: 99000,
    alternativeSuppliers: [],
  },
  {
    slug: "chatgpt-free-verify-phone",
    supplierCode: "KHOMMO_API",
    supplierProductCode: "2636",
    defaultCost: 5700,
    expectedRetailPrice: 19000,
    // Avoid "Codex"/"API" in title so it doesn't falsely match isCodexProduct / isAllowManualFulfillmentProduct
    overrideTitle: "Tài Khoản ChatGPT Free Đã Xác Minh SĐT (Sẵn Dùng AI & Lập Trình)",
    alternativeSuppliers: [],
  },
];

// Clean *_TELE fallbacks on already-API products & replace with HTTP API alts where available
const FALLBACK_CLEANUPS = [
  {
    slug: "duolingo-super-12-thang",
    alternativeSuppliers: [
      { supplierCode: "LOCKET_VN", supplierProductCode: "82", supplierPrice: 17777 },
    ],
  },
  {
    slug: "office-365-1-nam",
    alternativeSuppliers: [],
  },
  {
    slug: "canva-pro-1-thang",
    alternativeSuppliers: [],
  },
  {
    slug: "adobe-full-apps-1-thang",
    alternativeSuppliers: [],
  },
];

// Remaining active HTTP API mappings that had isAutoSync=false (can hold stale phantom stock)
// Enable priceLock=true + isAutoSync=true so stock updates live while curated retail price never changes
const ENABLE_PRICELOCK_AUTOSYNC_SLUGS = [
  "office-365-1-nam",
  "adobe-full-apps-1-thang",
  "adobe-express-12-thang",
  "key-hma-vpn-1-thang",
  "tai-khoan-gemini-pro-argon-4-chu-family-3-thang",
  "gemini-pro-argon-4-family-5tb",
  "photoroom-max-7-ngay",
  "quizlet-plus-1-thang",
  "xingtu-vip-30-ngay",
  "figma-pro-education-2-nam",
  "muse-ai-31-ty-token",
];

// Products with no HTTP API equivalent: zero stale phantom stock so storefront disables checkout cleanly
const ZERO_STATIC_TELE_SLUGS = [
  "grok-premium-cursor-ai",
  "zoom-pro-1-thang-ready",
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
  const healOnly = process.argv.includes("--heal-only");
  console.log(`=== MIGRATE TELE MAPPINGS TO LIVE HTTP APIS (healOnly=${healOnly}) ===`);

  const neededCodes = Array.from(new Set(MIGRATIONS.map((m) => m.supplierCode)));
  const suppliers = await prisma.supplier.findMany({
    where: { code: { in: neededCodes } },
  });
  const supplierByCode = new Map(suppliers.map((s) => [s.code, s]));

  for (const cfg of MIGRATIONS) {
    const supplier = supplierByCode.get(cfg.supplierCode);
    if (!supplier) {
      if (healOnly) continue;
      throw new Error(`Supplier ${cfg.supplierCode} not found in DB`);
    }

    const product = await prisma.product.findUnique({
      where: { slug: cfg.slug },
      include: { supplierMapping: { include: { supplier: true } } },
    });
    if (!product) {
      console.log(`- SKIP ${cfg.slug}: product not found`);
      continue;
    }

    // In --heal-only mode (boot / bot self-heal), preserve any already-valid active HTTP API mapping & admin prices!
    if (
      healOnly &&
      product.supplierMapping &&
      product.supplierMapping.supplier?.isActive &&
      product.supplierMapping.supplier?.type !== "TELEGRAM_BOT"
    ) {
      continue;
    }

    const retailPrice = cfg.overrideRetailPrice || product.price || cfg.expectedRetailPrice;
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

    const productUpdate = {};
    if (cfg.forceDropship && product.fulfillmentType !== "API_DROPSHIP") {
      productUpdate.fulfillmentType = "API_DROPSHIP";
    }
    if (cfg.overrideRetailPrice && product.price !== cfg.overrideRetailPrice) {
      productUpdate.price = cfg.overrideRetailPrice;
    }
    if (cfg.overrideOriginalPrice && product.originalPrice !== cfg.overrideOriginalPrice) {
      productUpdate.originalPrice = cfg.overrideOriginalPrice;
    }
    if (cfg.overrideTitle && product.title !== cfg.overrideTitle) {
      productUpdate.title = cfg.overrideTitle;
    }
    if (typeof cfg.maxQuantity === "number" && product.maxQuantity !== cfg.maxQuantity) {
      productUpdate.maxQuantity = cfg.maxQuantity;
    }
    if (Object.keys(productUpdate).length > 0) {
      await prisma.product.update({
        where: { id: product.id },
        data: productUpdate,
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
      `- MIGRATED ${cfg.slug} -> ${cfg.supplierCode}#${cfg.supplierProductCode} (cost=${cfg.defaultCost}đ, retail=${retailPrice}đ, priceLock=true, alts=${(nextConfig.alternativeSuppliers || []).length})`
    );
  }

  if (!healOnly) {
  console.log("\n=== CLEAN *_TELE FALLBACKS ===");
  for (const item of FALLBACK_CLEANUPS) {
    const product = await prisma.product.findUnique({
      where: { slug: item.slug },
      include: { supplierMapping: true },
    });
    if (!product?.supplierMapping) continue;
    const prevConfig = safeParseJson(product.supplierMapping.customConfig);
    const nextConfig = {
      ...prevConfig,
      priceLock: true,
      retailPrice: product.price,
      alternativeSuppliers: item.alternativeSuppliers,
    };
    await prisma.supplierProductMapping.update({
      where: { id: product.supplierMapping.id },
      data: {
        customConfig: JSON.stringify(nextConfig),
      },
    });
    console.log(
      `- CLEANED FALLBACKS ${item.slug} -> alts=${JSON.stringify(item.alternativeSuppliers)}`
    );
  }

  console.log("\n=== ENABLE PRICELOCK + LIVE STOCK SYNC ===");
  for (const slug of ENABLE_PRICELOCK_AUTOSYNC_SLUGS) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: { supplierMapping: { include: { supplier: true } } },
    });
    if (!product?.supplierMapping) continue;
    if (product.supplierMapping.supplier?.type === "TELEGRAM_BOT") continue;
    const prevConfig = safeParseJson(product.supplierMapping.customConfig);
    const cleanedAlts = Array.isArray(prevConfig.alternativeSuppliers)
      ? prevConfig.alternativeSuppliers.filter(
          (alt) => !String(alt?.supplierCode || "").endsWith("_TELE")
        )
      : prevConfig.alternativeSuppliers;
    const nextConfig = {
      ...prevConfig,
      priceLock: true,
      retailPrice: product.price,
      ...(cleanedAlts !== undefined ? { alternativeSuppliers: cleanedAlts } : {}),
    };
    await prisma.supplierProductMapping.update({
      where: { id: product.supplierMapping.id },
      data: {
        isAutoSync: true,
        customConfig: JSON.stringify(nextConfig),
      },
    });
    console.log(
      `- ENABLED LIVE SYNC ${slug} (${product.supplierMapping.supplier.code}, retail=${product.price}đ locked)`
    );
  }

  }

  console.log("\n=== ZERO STALE TELEGRAM_BOT STOCK ===");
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
        data: { supplierStock: 0, isAutoSync: false },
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
  console.log("\n=== REMAINING ACTIVE TELEGRAM_BOT MAPPINGS ===");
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
