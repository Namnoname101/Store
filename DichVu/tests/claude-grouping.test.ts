import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/lib/prisma";
import { processSectionProducts } from "../src/lib/catalog-grouping";

describe("Catalog Grouping with Claude API", () => {
  const createdSlugs: string[] = [];
  let createdCat = false;

  beforeAll(async () => {
    let cat = await prisma.category.findUnique({ where: { slug: "ai-api" } });
    if (!cat) {
      cat = await prisma.category.create({ data: { name: "AI & API", slug: "ai-api" } });
      createdCat = true;
    }
    const existingClaude = await prisma.product.count({
      where: { categoryId: cat.id, isActive: true, slug: { contains: "claude" } },
    });
    if (existingClaude === 0) {
      for (const amt of [10, 30, 50, 100, 5000]) {
        const slug = `api-claude-${amt}-usd-test-${Date.now()}`;
        createdSlugs.push(slug);
        await prisma.product.create({
          data: {
            title: `API Claude ${amt}$ Max Credit`,
            slug,
            description: "Claude API",
            price: amt * 2500,
            categoryId: cat.id,
            type: "LICENSE_KEY",
            isActive: true,
          },
        });
      }
    }
  });

  afterAll(async () => {
    if (createdSlugs.length > 0) {
      await prisma.product.deleteMany({ where: { slug: { in: createdSlugs } } });
    }
    if (createdCat) {
      await prisma.category.deleteMany({ where: { slug: "ai-api" } });
    }
  });
  it("should group Claude API products into a grouped card with variants", async () => {
    const products = await prisma.product.findMany({
      where: {
        category: { slug: "ai-api" },
        isActive: true,
      },
      include: {
        category: true,
        supplierMapping: true,
      },
    });

    const productsWithStock = products.map((p) => ({
      ...p,
      stockCount: p.supplierMapping?.supplierStock || 0,
    }));

    const result = processSectionProducts(productsWithStock);
    console.log("Available brands in ai-api:", result.availableBrands);

    const claudeBrand = result.availableBrands.find((b) => b.key === "claude");
    expect(claudeBrand).toBeDefined();
    expect(claudeBrand?.name).toBe("API Claude");
    expect(claudeBrand?.count).toBe(5);

    const claudeCard = result.items.find(
      (item) => item.type === "grouped" && item.groupKey === "claude"
    );
    expect(claudeCard).toBeDefined();
    expect(claudeCard?.groupedData?.variants.length).toBe(5);

    const variantLabels = claudeCard?.groupedData?.variants.map((v) => v.variantLabel);
    console.log("Claude variant labels:", variantLabels);
    expect(variantLabels).toContain("$10");
    expect(variantLabels).toContain("$30");
    expect(variantLabels).toContain("$50");
    expect(variantLabels).toContain("$100");
    expect(variantLabels).toContain("$5000");
  });
});
