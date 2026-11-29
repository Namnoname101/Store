import { getCategoriesWithProducts } from "../src/services/catalog.service";
import { processSectionProducts } from "../src/lib/catalog-grouping";

async function check() {
  const categories = await getCategoriesWithProducts();
  const apiCat = categories.find(c => c.slug === "ai-api" || c.slug === "ai-api-keys");
  if (!apiCat) {
    console.log("No AI category found");
    return;
  }

  const { availableBrands } = processSectionProducts(apiCat.products, "all");
  console.log("Available brands:", availableBrands.map(b => b.key));

  for (const b of availableBrands) {
    const { items } = processSectionProducts(apiCat.products, b.key);
    console.log(`\n=== Brand: ${b.name} (${b.key}) ===`);
    items.forEach((it, idx) => {
      const prod = it.type === "single" ? it.singleProduct : it.groupedData;
      console.log(`[${idx+1}] ${prod.title} -> ${prod.price || prod.variants?.[0]?.price} VND`);
    });
  }
}

check().catch(console.error).finally(() => process.exit(0));
