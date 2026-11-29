import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getCategoriesWithProducts } from "@/services/catalog.service";
import BuffHubClient, { type BuffServiceItem } from "@/components/BuffHubClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trung Tâm Buff Tương Tác Đa Kênh — KhoDEE Store",
  description:
    "Tăng Tim, Follow, View, Mắt Livestream, Thả Cảm Xúc tự động 24/7 cho TikTok, Facebook, Instagram, Telegram, YouTube và Shopee. Đa server Việt Nam & Quốc Tế, theo dõi tiến độ trực tiếp.",
};

interface BuffPageProps {
  searchParams?: Promise<{
    platform?: string;
    slug?: string;
  }>;
}

export default async function BuffPage({ searchParams }: BuffPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const categories = await getCategoriesWithProducts("dich-vu-mxh");

  const smmProducts: BuffServiceItem[] = categories.flatMap((cat) =>
    cat.products.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      description: p.description,
      price: p.price,
      originalPrice: p.originalPrice,
      type: p.type,
      stockCount: p.stockCount,
      thumbnailUrl: p.thumbnailUrl,
      minQuantity: p.minQuantity,
      maxQuantity: p.maxQuantity,
      category: {
        name: cat.name,
        slug: cat.slug,
      },
    }))
  );

  return (
    <div className="min-h-screen bg-background py-5 sm:py-7 px-4 sm:px-6 lg:px-8 pb-32 lg:pb-12">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Clean Minimal Tool Header (No heavy card frame or pill bloat) */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-border">
          <div className="space-y-1">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <Link href="/" className="hover:text-foreground transition-colors">
                Trang chủ
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-medium text-foreground">Buff tương tác MXH</span>
            </nav>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Trung tâm Buff tương tác đa kênh
            </h1>
          </div>

          <p className="text-xs sm:text-sm text-muted-foreground">
            6 nền tảng · {smmProducts.length} server tự động 24/7 qua VietQR &amp; Ví
          </p>
        </header>

        <BuffHubClient
          products={smmProducts}
          initialPlatform={resolvedParams?.platform}
          initialProductSlug={resolvedParams?.slug}
        />
      </div>
    </div>
  );
}
