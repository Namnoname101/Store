import { getCategoriesWithProducts, getAllCategories } from "@/services/catalog.service";
import CatalogExplorer from "@/components/CatalogExplorer";
import Hero from "@/components/Hero";
import BrandMarqueeRibbon from "@/components/BrandMarqueeRibbon";
import ShowcaseBentoSection from "@/components/ShowcaseBentoSection";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams?: {
    category?: string;
    search?: string;
  };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const categorySlug = searchParams?.category;
  const search = searchParams?.search;

  // Retrieve categories with products and live stock count
  const categories = await getCategoriesWithProducts(undefined, search);
  const allCategories = await getAllCategories();
  const totalProductsCount = categories.reduce(
    (sum, cat) => sum + (cat.products?.length || 0),
    0
  );

  return (
    <div className="flex flex-col pb-24">
      {/* Full-Bleed Editorial Hero + Interactive Canvas Field + Widescreen Showreel */}
      <Hero initialSearch={search} totalProductsCount={totalProductsCount} />

      {/* Quiet Architectural Brand Logo Wall */}
      <BrandMarqueeRibbon />

      {/* Seamless 1px Swiss Grid Showcase */}
      <div className="mt-12 sm:mt-16">
        <ShowcaseBentoSection />
      </div>

      {/* Main Product Catalog Section */}
      <section id="catalog" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 w-full mt-14 sm:mt-20">
        <CatalogExplorer
          categories={categories}
          allCategories={allCategories}
          initialCategory={categorySlug || "all"}
          initialSearch={search || ""}
        />
      </section>
    </div>
  );
}
