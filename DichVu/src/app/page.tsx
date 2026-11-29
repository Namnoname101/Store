import Link from "next/link";
import { Wallet } from "lucide-react";
import { getCategoriesWithProducts, getAllCategories } from "@/services/catalog.service";
import CatalogExplorer from "@/components/CatalogExplorer";
import Hero from "@/components/Hero";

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

  return (
    <div className="flex flex-col gap-10 sm:gap-12 pb-20">
      {/* Extracted Swiss Tech Minimalism Hero Section */}
      <Hero initialSearch={search} />

      {/* Flagship Bento Highlights & Topup Bonus */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 w-full space-y-6">
        <div className="rounded-2xl p-4 sm:p-5 bg-[#0c1424] border border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3.5 text-left">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                  Ưu đãi nạp số dư ví tự động
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold font-mono">
                  +5% Thưởng
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Nạp từ <b>100.000đ</b> tặng ngay <b className="text-emerald-400">+3%</b> · Nạp từ <b>500.000đ</b> tặng ngay <b className="text-emerald-400">+5%</b> vào số dư ví.
              </p>
            </div>
          </div>
          <Link
            href="/topup"
            className="w-full sm:w-auto px-4 py-2 min-h-[40px] flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/20 transition-all shrink-0 active:scale-[0.98]"
          >
            Nạp tiền vào ví →
          </Link>
        </div>
      </section>

      {/* Main Product Catalog Section */}
      <section id="catalog" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 w-full">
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
