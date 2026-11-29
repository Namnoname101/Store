import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getCategoriesWithProducts } from "@/services/catalog.service";
import { BRAND_NAVIGATOR_ITEMS, matchProductBrand } from "@/lib/brand-matching";
import BrandLogo from "@/components/BrandLogo";
import ProductCard from "@/components/ProductCard";
import BuffHubClient from "@/components/BuffHubClient";
import { ArrowLeft, Sparkles, ShieldCheck, Zap, PackageCheck, ArrowUpRight } from "lucide-react";

export const dynamic = "force-dynamic";

interface BrandPageProps {
  params: {
    slug: string;
  };
  searchParams?: {
    type?: string;
  };
}

export async function generateMetadata({ params }: BrandPageProps): Promise<Metadata> {
  const brandSlug = params.slug.toLowerCase();
  const brandItem = BRAND_NAVIGATOR_ITEMS.find((b) => b.id === brandSlug);
  const brandName = brandItem ? brandItem.name : brandSlug.toUpperCase();
  const isSmmBrand = ["tiktok", "facebook", "instagram", "shopee"].includes(brandSlug);

  if (isSmmBrand) {
    return {
      title: `Dịch Vụ Buff Tương Tác ${brandName} Tự Động 24/7 | Kho DEE Store`,
      description: `Tăng tương tác ${brandName} (Follow, Like, Tim, View, Share, Thành viên Group) tự động 24/7, theo dõi tiến độ trực tiếp và bảo hành minh bạch tại Kho DEE Store.`,
    };
  }

  return {
    title: `${brandName} Bản Quyền Tự Động 24/7 | Kho DEE Store`,
    description: `Mua tài khoản và key bản quyền ${brandName} chính chủ, kích hoạt tự động < 30s, chính sách bảo hành minh bạch theo từng gói tại Kho DEE Store.`,
  };
}

export default async function BrandPage({ params, searchParams }: BrandPageProps) {
  const brandSlug = params.slug.toLowerCase();
  const brandItem = BRAND_NAVIGATOR_ITEMS.find((b) => b.id === brandSlug);

  // Retrieve all active categories and products
  const categories = await getCategoriesWithProducts();

  // Flatten and match products strictly belonging to this brand
  const allBrandProducts: any[] = [];
  const matchedProducts: any[] = [];
  categories.forEach((cat) => {
    cat.products.forEach((prod) => {
      const flattened = {
        ...prod,
        category: {
          name: cat.name,
          slug: cat.slug,
        },
      };
      if (matchProductBrand(flattened, brandSlug)) {
        allBrandProducts.push(flattened);
        // If sub-type requested (e.g. account vs api)
        if (searchParams?.type === "account") {
          const t = prod.title.toLowerCase();
          if (t.includes("api") || t.includes("codex")) return;
        } else if (searchParams?.type === "api") {
          const t = prod.title.toLowerCase();
          if (!t.includes("api") && !t.includes("codex")) return;
        }
        matchedProducts.push(flattened);
      }
    });
  });

  // Fallback to allBrandProducts if sub-type filter resulted in 0 items (e.g. /brand/claude?type=account)
  const displayProducts = (matchedProducts.length > 0 ? matchedProducts : allBrandProducts).sort(
    (a, b) => a.price - b.price
  );

  const displayName = brandItem ? brandItem.name : brandSlug.toUpperCase();
  const isSmmBrand = ["tiktok", "facebook", "instagram", "shopee"].includes(brandSlug);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* 1. Breadcrumb & Back Button */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
          <Link href="/" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
            Trang chủ
          </Link>
          <span>/</span>
          <span className="text-slate-400 dark:text-zinc-500">Thương hiệu</span>
          <span>/</span>
          <span className="font-semibold text-slate-900 dark:text-white capitalize">{displayName}</span>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold transition-all hover:-translate-x-0.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Tất cả sản phẩm</span>
        </Link>
      </div>

      {/* 2. Sleek Dedicated Brand Header Card (NO Giant Generic Home Hero!) */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-gradient-to-br from-slate-900 via-[#0a1020] to-slate-950 p-6 sm:p-8 text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5">
            {/* Brand Emblem */}
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex items-center justify-center shadow-lg shrink-0">
              <BrandLogo brandName={brandItem ? brandItem.iconKey : brandSlug} className="w-8 h-8 sm:w-9 sm:h-9" size={36} />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white">
                  {displayName}
                </h1>
                {brandItem?.badge && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[10px] font-black uppercase tracking-wider">
                    {brandItem.badge}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-xl">
                {isSmmBrand
                  ? `Dịch vụ tăng tương tác ${displayName} tự động 24/7 — khởi chạy tức thì sau thanh toán, theo dõi tiến độ trực tiếp và bảo hành minh bạch theo từng server.`
                  : `Tài khoản & gói dịch vụ ${displayName} chính chủ, kích hoạt tự động 24/7 với chính sách bảo hành minh bạch theo từng gói.`}
              </p>
            </div>
          </div>

          {/* Value Badges */}
          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0 text-xs text-zinc-300">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
              <Zap className="w-3.5 h-3.5 text-zinc-400" />
              <span>{isSmmBrand ? "Chạy tự động < 30s" : "Giao tự động < 30s"}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
              <span>{isSmmBrand ? "Bảo hành theo server" : "Bảo hành theo gói"}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
              <PackageCheck className="w-3.5 h-3.5 text-zinc-400" />
              <span>{displayProducts.length} dịch vụ sẵn có</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Product Grid */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {isSmmBrand ? `Danh sách dịch vụ ${displayName}` : "Danh sách gói & tài khoản"}
            </h2>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              ({displayProducts.length} sản phẩm)
            </span>
          </div>
        </div>

        {displayProducts.length > 0 ? (
          isSmmBrand ? (
            <div className="space-y-8">
              <BuffHubClient products={displayProducts} initialPlatform={brandSlug} />
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                    Tất cả gói {displayName} dạng thẻ chi tiết
                  </h3>
                  <Link
                    href="/buff"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>Mở Trung tâm Buff 6 Kênh</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                  {displayProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {brandSlug === "youtube" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-xs">
                  <span className="font-medium text-foreground">
                    Cần <strong>Tăng View SEO / Tăng Like Video YouTube</strong>? Trải nghiệm bảng chọn server chuyên dụng.
                  </span>
                  <Link
                    href="/buff?platform=youtube"
                    className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 transition-colors"
                  >
                    <span>Mở YouTube Buff</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {displayProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-card/40 p-12 text-center">
            <p className="text-sm text-slate-500 dark:text-zinc-400 mb-4">
              Hiện tại các gói của {displayName} đang tạm hết hàng hoặc đang được bổ sung kho.
            </p>
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md transition-all"
            >
              Xem các sản phẩm khác
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
