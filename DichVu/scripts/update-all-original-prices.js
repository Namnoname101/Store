const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const PRICE_MAP = {
  // Software / Bản quyền
  "office-365-1-nam": 280000,
  "canva-pro-1-thang": 149000,
  "canva-pro-vinh-vien": 250000,
  "meitu-vip-7-ngay": 69000,
  "duolingo-super-12-thang": 190000,
  "capcut-pro-7-ngay": 49000,
  "capcut-pro-30-ngay": 199000,
  "capcut-pro-1-nam": 450000,
  "nordvpn-premium-3-thang": 380000,
  "nordvpn-premium-1-nam": 590000,
  "locket-gold-vinh-vien": 199000,
  "microsoft-365-1-nam-1tb-onedrive": 350000,

  // AI & Gemini
  "gemini-advanced-18-thang": 350000,

  // Codex Credit
  "codex-credit-10usd": 30000,
  "codex-credit-50usd": 140000,

  // Streaming / Giải trí
  "netflix-premium-4k-uhd-1-thang": 260000,
  "spotify-premium-1-nam": 590000,
  "youtube-premium-1-nam": 790000,

  // Dịch vụ MXH
  "tang-tim-tiktok-1000": 50,
  "tang-follow-tiktok-1000": 129,
  "tang-like-facebook-1000": 65,
  "tang-follow-facebook-1000": 95,
  "tiktok-1000-follow-real": 120000,
  "facebook-1000-sub-profile": 110000,
};

async function main() {
  console.log("Updating originalPrice for all products...");

  const allProducts = await prisma.product.findMany();
  let updatedCount = 0;

  for (const p of allProducts) {
    let targetOriginal = PRICE_MAP[p.slug];

    // Auto-calculate for Codex API packages based on price
    if (!targetOriginal) {
      if (p.slug.includes("cdx-") || p.title.toLowerCase().includes("codex ai")) {
        if (p.price <= 25000) targetOriginal = 45000;
        else if (p.price <= 70000) targetOriginal = 120000;
        else if (p.price <= 130000) targetOriginal = 190000;
        else if (p.price <= 250000) targetOriginal = 360000;
        else if (p.price <= 550000) targetOriginal = 750000;
        else targetOriginal = Math.round((p.price * 1.5) / 10000) * 10000;
      } else if (!p.originalPrice || p.originalPrice <= p.price) {
        // Default fallback: 1.5x - 2x current price rounded
        targetOriginal = Math.round((p.price * 1.6) / 10000) * 10000;
      }
    }

    if (targetOriginal && targetOriginal > p.price && p.originalPrice !== targetOriginal) {
      await prisma.product.update({
        where: { id: p.id },
        data: { originalPrice: targetOriginal }
      });
      console.log(`✓ [${p.slug}] ${p.price}đ -> Original: ${targetOriginal}đ (Giảm ${Math.round((1 - p.price / targetOriginal) * 100)}%)`);
      updatedCount++;
    }
  }

  console.log(`\nSuccessfully updated ${updatedCount} products with attractive original prices!`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
