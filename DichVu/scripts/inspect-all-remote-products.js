const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: { category: true }
  });
  console.log("All products in DB:");
  products.forEach(p => console.log(`- [${p.category?.name || 'No Cat'}] ${p.title} (slug: ${p.slug}, price: ${p.price}, thumb: ${p.thumbnailUrl})`));
}

main().catch(console.error).finally(() => prisma.$disconnect());
