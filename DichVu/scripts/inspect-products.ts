import { prisma } from "../src/lib/prisma";

async function main() {
  const products = await prisma.product.findMany({
    include: { category: true }
  });
  console.log("Total products:", products.length);
  for (const p of products) {
    console.log(`[${p.id}] [${p.slug}] ${p.title} (${p.category?.name})`);
    console.log(`DESC: ${p.description}`);
    console.log("---");
  }
}

main().finally(() => prisma.$disconnect());
