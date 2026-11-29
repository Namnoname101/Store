import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("=== CHECKING CATEGORIES ===");
  const cats = await prisma.category.findMany();
  for (const c of cats) {
    console.log(`Category [${c.id}] ${c.slug} | ${c.name} | desc: ${c.description}`);
  }

  console.log("\n=== CHECKING PRODUCTS WITH LEAKS ===");
  const prods = await prisma.product.findMany();
  for (const p of prods) {
    const text = `${p.title} ${p.description || ""} ${p.slug}`.toLowerCase();
    if (text.includes("modelapi") || text.includes("genz") || text.includes("gwai")) {
      console.log(`LEAK in Product [${p.id}] ${p.slug}: ${p.title}`);
      console.log(`Description: ${p.description}`);
    }
  }

  console.log("\n=== CHECKING SUPPLIERS ===");
  const sups = await prisma.supplier.findMany();
  for (const s of sups) {
    console.log(`Supplier [${s.id}] ${s.name} (${s.code})`);
  }
}

main().finally(() => prisma.$disconnect());
