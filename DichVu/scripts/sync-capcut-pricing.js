/**
 * sync-capcut-pricing.js
 * Aligns CapCut Pro 7D, 30D, and 6M retail pricing, CTV-safe margins, live DKEY_API mappings,
 * clean fallbacks, and real-time stock synchronization.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const CAPCUT_TARGETS = [
  {
    slug: "capcut-pro-7-ngay",
    price: 15000,
    originalPrice: 39000,
    supplierProductCode: "6b095d646cfddfc09be0de70",
    fallbackSupplierPrice: 7000,
    markupValue: 8000,
    alternativeSuppliers: [
      {
        supplierCode: "XOAINON_API",
        supplierProductCode: "local_21",
        supplierPrice: 5900,
      },
      {
        supplierCode: "DKEY_API",
        supplierProductCode: "6b0657b82f6c7c4988e0fcb3",
        supplierPrice: 7000,
      },
    ],
  },
  {
    slug: "capcut-pro-30-ngay",
    price: 69000,
    originalPrice: 139000,
    supplierProductCode: "6a339d1b086ed556b9f71e01",
    fallbackSupplierPrice: 40000,
    markupValue: 29000,
    alternativeSuppliers: [
      {
        supplierCode: "XOAINON_API",
        supplierProductCode: "local_35",
        supplierPrice: 39000,
      },
      {
        supplierCode: "DKEY_API",
        supplierProductCode: "6b0a346295c1656488e2b202",
        supplierPrice: 40000,
      },
      {
        supplierCode: "DKEY_API",
        supplierProductCode: "6b0b724a4430d2e65c6c505e",
        supplierPrice: 43000,
      },
    ],
  },
  {
    slug: "capcut-pro-6-thang",
    price: 369000,
    originalPrice: 590000,
    supplierProductCode: "6aaff3c086b4242014ba4440",
    fallbackSupplierPrice: 240000,
    markupValue: 129000,
    alternativeSuppliers: [],
  },
];

async function fetchDkeyProducts(dkey) {
  const baseUrl = (dkey.baseUrl || "https://canboso.com").replace(/\/+$/, "");
  const url = `${baseUrl}/api/v2/telegram-buyer/products?key=${encodeURIComponent(dkey.apiKey)}`;
  const res = await fetch(url, {
    headers: { "x-buyer-key": dkey.apiKey, Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`DKEY_API fetch failed with HTTP ${res.status}`);
  }
  const data = await res.json();
  return Array.isArray(data.products) ? data.products : [];
}

async function main() {
  console.log("=== SYNC CAPCUT PRICING & MAPPINGS ===");
  const dkey = await prisma.supplier.findUnique({ where: { code: "DKEY_API" } });
  if (!dkey || !dkey.isActive) {
    throw new Error("DKEY_API supplier missing or inactive");
  }

  const liveProducts = await fetchDkeyProducts(dkey);
  const liveMap = new Map(liveProducts.map((p) => [p.productId, p]));

  for (const cfg of CAPCUT_TARGETS) {
    const product = await prisma.product.findUnique({
      where: { slug: cfg.slug },
      include: { supplierMapping: true },
    });
    if (!product) {
      throw new Error(`Product not found: ${cfg.slug}`);
    }

    const live = liveMap.get(cfg.supplierProductCode);
    const livePrice = live?.price?.amount ?? cfg.fallbackSupplierPrice;
    const liveStock = live?.availability?.available ?? 0;
    const markupValue = cfg.price - livePrice;

    await prisma.product.update({
      where: { id: product.id },
      data: {
        price: cfg.price,
        originalPrice: cfg.originalPrice,
        isActive: true,
        fulfillmentType: "API_DROPSHIP",
      },
    });

    const mapData = {
      productId: product.id,
      supplierId: dkey.id,
      supplierProductCode: cfg.supplierProductCode,
      supplierPrice: livePrice,
      supplierStock: liveStock,
      markupType: "FIXED_AMOUNT",
      markupValue,
      isAutoSync: true,
      lastSyncAt: new Date(),
      customConfig: JSON.stringify({
        supplierCost: livePrice,
        alternativeSuppliers: cfg.alternativeSuppliers,
      }),
    };

    if (product.supplierMapping) {
      await prisma.supplierProductMapping.update({
        where: { id: product.supplierMapping.id },
        data: mapData,
      });
    } else {
      await prisma.supplierProductMapping.create({
        data: mapData,
      });
    }

    console.log(
      `[OK] ${cfg.slug} | price=${cfg.price} (orig ${cfg.originalPrice}) | DKEY:${cfg.supplierProductCode} | cost=${livePrice} | markup=${markupValue} | stock=${liveStock}`
    );
  }
}

main()
  .catch((err) => {
    console.error("[SYNC CAPCUT ERROR]", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
