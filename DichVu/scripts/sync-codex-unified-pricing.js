/**
 * sync-codex-unified-pricing.js
 * Unifies ModelAPI Codex pricing across:
 * 1) Storefront packages (`cdx-0055..0060-api-codex-ai-toc-o-nhanh-*-credit`)
 * 2) Direct /codex topup packages (`codex-credit-10usd..500usd`)
 * Both share the exact same canonical pricing table:
 *   $10 = 19,000đ | $50 = 89,000đ | $100 = 169,000đ | $200 = 329,000đ | $500 = 749,000đ
 * Also disables `isAutoSync` on dead legacy `GENZSHOP` mappings for `cdx-*` so cron sync
 * stops emitting 5 revoked-key errors while keeping cost history & priceLock intact.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const CANONICAL_TIERS = [
  { usd: 10, quota: "5.000.000", price: 19000, orig: 35000, cost: 10000, storefrontSlug: "cdx-0055-api-codex-ai-toc-o-nhanh-10-credit", topupSlug: "codex-credit-10usd", code: "CDX-0055" },
  { usd: 50, quota: "25.000.000", price: 89000, orig: 150000, cost: 50000, storefrontSlug: "cdx-0056-api-codex-ai-toc-o-nhanh-50-credit", topupSlug: "codex-credit-50usd", code: "CDX-0056" },
  { usd: 100, quota: "50.000.000", price: 169000, orig: 290000, cost: 100000, storefrontSlug: "cdx-0057-api-codex-ai-toc-o-nhanh-100-credit", topupSlug: "codex-credit-100usd", code: "CDX-0057" },
  { usd: 200, quota: "100.000.000", price: 329000, orig: 550000, cost: 200000, storefrontSlug: "cdx-0058-api-codex-ai-toc-o-nhanh-200-credit", topupSlug: "codex-credit-200usd", code: "CDX-0058" },
  { usd: 500, quota: "250.000.000", price: 749000, orig: 1250000, cost: 450000, storefrontSlug: "cdx-0060-api-codex-ai-toc-o-nhanh-500-credit", topupSlug: "codex-credit-500usd", code: "CDX-0060" },
];

async function main() {
  console.log("=== UNIFYING CODEX API PRICING & DISABLING DEAD GENZSHOP AUTOSYNC ===");

  const catAiApi = await prisma.category.findFirst({ where: { slug: "ai-api" } });
  const catCodexCredit = await prisma.category.findFirst({ where: { slug: "codex-credit" } });

  for (const tier of CANONICAL_TIERS) {
    const desc = [
      `• Hạn mức: ${tier.usd}$ Credit (${tier.quota} Quota Points) — đồng giá giữa Mua Key mới & Nạp thêm vào Key có sẵn tại /codex`,
      `• Thời hạn: Bảo lưu vĩnh viễn, không giới hạn thời gian sử dụng`,
      `• Chuẩn API: Tương thích 100% chuẩn OpenAI / Codex Responses API (Codex CLI, Cursor IDE, VS Code Cline, Roo Code)`,
      `• Mô hình AI: Hỗ trợ đầy đủ OpenAI GPT-6 series, GPT-5 Reasoning, o3, o3-mini, o1-pro`,
      `• Bàn giao & Nạp tiếp: Chọn "Nạp vào Key đã có" (chọn Key đã lưu 1-click hoặc dán sk-...) hoặc "Cấp Key mới" tự động 24/7`,
    ].join("\n");

    const storeProd = await prisma.product.findUnique({ where: { slug: tier.storefrontSlug } });
    if (storeProd) {
      await prisma.product.update({
        where: { id: storeProd.id },
        data: {
          price: tier.price,
          originalPrice: tier.orig,
          description: desc,
          isActive: true,
          ...(catAiApi ? { categoryId: catAiApi.id } : {}),
        },
      });
      await prisma.supplierProductMapping.updateMany({
        where: { productId: storeProd.id },
        data: {
          isAutoSync: false,
          supplierPrice: tier.cost,
          markupValue: tier.price - tier.cost,
        },
      });
      console.log(`[STORE] ${tier.storefrontSlug} -> ${tier.price.toLocaleString("en-US")}đ (isAutoSync=false on dead GENZSHOP)`);
    }

    if (catCodexCredit) {
      await prisma.product.upsert({
        where: { slug: tier.topupSlug },
        update: {
          title: `Gói Codex ${tier.usd}$ Credit`,
          price: tier.price,
          originalPrice: tier.orig,
          description: desc,
          type: "CODEX_CREDIT",
          fulfillmentType: "API_DROPSHIP",
        },
        create: {
          slug: tier.topupSlug,
          title: `Gói Codex ${tier.usd}$ Credit`,
          price: tier.price,
          originalPrice: tier.orig,
          description: desc,
          type: "CODEX_CREDIT",
          fulfillmentType: "API_DROPSHIP",
          categoryId: catCodexCredit.id,
          isActive: false,
        },
      });
      console.log(`[TOPUP] ${tier.topupSlug} -> ${tier.price.toLocaleString("en-US")}đ`);
    }
  }

  // Also ensure old hidden legacy `cdx-0055..0060-api-codex-ai-toc-o-nhanh` mappings don't spam dead GENZSHOP errors
  await prisma.supplierProductMapping.updateMany({
    where: {
      supplier: { code: "GENZSHOP" },
      isAutoSync: true,
    },
    data: { isAutoSync: false },
  });

  console.log("=== CODEX UNIFIED PRICING SYNC COMPLETE ===");
}

main()
  .catch((err) => {
    console.error("[CODEX UNIFIED SYNC ERROR]", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
