const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("=== Temporarily Disabling Non-Codex API Packages ===");

  const allProducts = await prisma.product.findMany({
    include: {
      category: true,
      supplierMapping: true,
    },
  });

  const apiRelated = allProducts.filter(
    (p) =>
      p.category?.slug === "ai-api" ||
      p.category?.slug === "ai-api-keys" ||
      p.slug.startsWith("cdx-") ||
      p.slug.startsWith("cla-") ||
      p.slug.startsWith("cur-") ||
      p.slug.startsWith("dsk-") ||
      p.slug.startsWith("gem-") ||
      p.slug.startsWith("grk-") ||
      p.slug.startsWith("kmi-") ||
      p.slug.startsWith("zhp-") ||
      p.slug.startsWith("kir-")
  );

  let disabledCount = 0;
  let codexCount = 0;

  for (const p of apiRelated) {
    const isCodex =
      p.slug.toLowerCase().includes("codex") ||
      p.title.toLowerCase().includes("codex") ||
      p.slug.startsWith("cdx-");

    if (!isCodex) {
      await prisma.product.update({
        where: { id: p.id },
        data: { isActive: false },
      });

      if (p.supplierMapping) {
        await prisma.supplierProductMapping.update({
          where: { id: p.supplierMapping.id },
          data: { isAutoSync: false },
        });
      }
      disabledCount++;
    } else {
      // Ensure Codex products remain active and auto-synced
      await prisma.product.update({
        where: { id: p.id },
        data: { isActive: true },
      });

      if (p.supplierMapping) {
        await prisma.supplierProductMapping.update({
          where: { id: p.supplierMapping.id },
          data: { isAutoSync: true },
        });
      }
      codexCount++;
    }
  }

  // Update category title/description
  await prisma.category.updateMany({
    where: { slug: { in: ["ai-api", "ai-api-keys"] } },
    data: {
      name: "API & Key AI (Codex)",
      description: "Cung cấp Key API và Tài khoản Codex AI chính hãng, tự động giao tức thì qua GenzShop",
    },
  });

  console.log(`✓ Completed: Disabled ${disabledCount} non-Codex API products (and paused auto-sync).`);
  console.log(`✓ Preserved ${codexCount} Codex products as ACTIVE.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
