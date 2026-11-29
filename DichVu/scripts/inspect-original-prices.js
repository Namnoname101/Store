const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    select: {
      id: true,
      title: true,
      slug: true,
      price: true,
      originalPrice: true,
      category: { select: { name: true, slug: true } }
    }
  });

  const missing = [];
  const hasOriginal = [];

  for (const p of products) {
    if (!p.originalPrice || p.originalPrice <= p.price) {
      missing.push(p);
    } else {
      hasOriginal.push(p);
    }
  }

  console.log(`=== PRODUCTS MISSING ORIGINAL PRICE (${missing.length}) ===`);
  missing.forEach(p => {
    console.log(`- [${p.category?.name || 'No Cat'}] ${p.title} (slug: ${p.slug}) | Current: ${p.price}đ | Original: ${p.originalPrice || 'null'}`);
  });

  console.log(`\n=== PRODUCTS WITH ORIGINAL PRICE (${hasOriginal.length}) ===`);
  hasOriginal.forEach(p => {
    console.log(`- [${p.category?.name || 'No Cat'}] ${p.title} (slug: ${p.slug}) | Current: ${p.price}đ | Original: ${p.originalPrice}đ`);
  });
}

main().catch(console.error).finally(() => prisma.$disconnect());
