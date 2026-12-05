"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Eye, ArrowRight } from "lucide-react";
import type { Product } from "@prisma/client";
import { formatVND } from "@/lib/product-types";
import BrandLogo from "@/components/BrandLogo";
import { resolveProductThumbnail } from "@/lib/catalog-grouping";
import { SpotlightCard } from "@/components/motion/MotionPrimitives";

export interface VariantProduct extends Product {
  stockCount: number;
  category?: {
    name: string;
    slug: string;
  };
  variantLabel: string;
}

export interface GroupedProductCardProps {
  groupKey: string;
  brandName: string;
  title: string;
  description?: string;
  thumbnailUrl?: string | null;
  category?: {
    name: string;
    slug: string;
  };
  variants: VariantProduct[];
  onQuickView?: (product: VariantProduct) => void;
}

export default function GroupedProductCard({
  groupKey,
  brandName,
  title,
  thumbnailUrl,
  category,
  variants,
  onQuickView,
}: GroupedProductCardProps) {
  const sortedVariants = [...variants].sort((a, b) => a.price - b.price);

  const [selectedIndex, setSelectedIndex] = useState(0);

  const activeVariant = sortedVariants[selectedIndex] || sortedVariants[0];
  const isYoutube =
    (activeVariant?.slug || "").toLowerCase().includes("youtube") ||
    activeVariant?.title.toLowerCase().includes("youtube");
  const isManualAllowed =
    isYoutube ||
    (activeVariant?.slug || "").toLowerCase().includes("up-gemini") ||
    activeVariant?.title.toLowerCase().includes("up pro");
  const inStock = isManualAllowed || activeVariant.stockCount > 0;

  const cleanBrand = brandName.replace(/AI$/i, "").trim().toUpperCase();
  const badgeLabel = `API ${cleanBrand}`;

  const [imgError, setImgError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const candidateThumbnail = activeVariant.thumbnailUrl || thumbnailUrl;
  const displayThumbnail = resolveProductThumbnail(
    title,
    groupKey,
    imgError ? null : candidateThumbnail,
    category?.slug
  );

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth === 0) {
      setImgError(true);
    }
  }, [displayThumbnail]);

  return (
    <SpotlightCard className="group h-full flex flex-col justify-between overflow-hidden rounded-xl border border-border bg-card text-card-foreground surface-specular transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-foreground/35">
      <div>
        {/* Gallery-Grade 16:10 Thumbnail */}
        <Link
          href={`/products/${activeVariant.slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="relative block aspect-[16/10] w-full overflow-hidden border-b border-border bg-secondary/40"
        >
          <img
            key={displayThumbnail}
            ref={imgRef}
            src={displayThumbnail}
            alt={activeVariant.title || title}
            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
            onError={() => setImgError(true)}
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/50 via-black/10 to-transparent"
          />

          <div className="pointer-events-none absolute top-2.5 left-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-zinc-950/80 px-2 py-0.5 text-[10.5px] font-medium text-zinc-100 backdrop-blur-md whitespace-nowrap">
              <BrandLogo brandName={brandName} size={13} className="w-3.5 h-3.5 shrink-0" />
              {brandName}
            </span>
          </div>

          <div className="pointer-events-none absolute top-2.5 right-2.5">
            <span className="inline-flex items-center rounded-md bg-zinc-950/80 border border-white/15 px-2 py-0.5 text-[10.5px] font-mono font-semibold text-zinc-100 backdrop-blur-md whitespace-nowrap">
              {sortedVariants.length} gói
            </span>
          </div>
        </Link>

        {/* Card Content Body */}
        <div className="px-4 pt-4">
          <p className="mb-1 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground truncate">
            {category?.name || badgeLabel}
          </p>

          <Link
            href={`/products/${activeVariant.slug}`}
            className="block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <h3 className="font-display line-clamp-2 text-[14px] font-bold text-foreground group-hover:opacity-80 transition-opacity leading-snug min-h-[2.5rem]">
              {activeVariant.title || title}
            </h3>
          </Link>

          {/* Interactive Variant Selector Pills (>= 44px Touch Targets) */}
          <div className="mt-3 pt-2.5 border-t border-border">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-muted-foreground">
                Chọn mức gói
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {sortedVariants.map((variant, index) => {
                const isSelected = selectedIndex === index;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedIndex(index)}
                    className={`min-h-[44px] px-3.5 py-2 text-xs font-mono font-semibold rounded-lg transition-colors flex items-center justify-center touch-manipulation cursor-pointer focus-visible:ring-2 focus-visible:ring-ring ${
                      isSelected
                        ? "border border-foreground bg-foreground text-background font-bold"
                        : "border border-border bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                    title={`${variant.title} - ${formatVND(variant.price)}`}
                  >
                    {variant.variantLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Pricing, Minimal 3-Tier Stock & Monochrome Actions */}
      <div className="mx-4 mb-4 mt-4 pt-3 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 mb-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-sm sm:text-base font-extrabold text-foreground tracking-tight whitespace-nowrap font-mono tabular-nums">
                {formatVND(activeVariant.price)}
              </span>
              <span className="text-[11px] font-mono text-muted-foreground">
                ({activeVariant.variantLabel})
              </span>
            </div>
            {activeVariant.originalPrice &&
              activeVariant.originalPrice > activeVariant.price && (
                <div className="text-[11px] text-muted-foreground line-through font-mono tabular-nums whitespace-nowrap">
                  {formatVND(activeVariant.originalPrice)}
                </div>
              )}
          </div>

          <div className="shrink-0">
            {isManualAllowed ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
                {isYoutube ? "Gia hạn 24/7" : "Nhận nâng 24/7"}
              </span>
            ) : activeVariant.stockCount > 5 ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
                Sẵn hàng ({activeVariant.stockCount})
              </span>
            ) : activeVariant.stockCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-foreground font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground/60 animate-pulse" />
                Còn ít ({activeVariant.stockCount})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground/70">
                Hết hàng
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons (>= 44px Touch Targets) */}
        <div className="flex items-center gap-2">
          {onQuickView ? (
            <button
              type="button"
              onClick={() => onQuickView(activeVariant)}
              className="flex min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-transparent text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer active:scale-95"
              title="Xem nhanh gói này"
              aria-label={`Xem nhanh ${activeVariant.title || title}`}
            >
              <Eye className="h-4 w-4" />
            </button>
          ) : (
            <Link
              href={`/products/${activeVariant.slug}`}
              className="flex min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-transparent text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring transition-colors active:scale-95"
              title="Chi tiết"
              aria-label={`Xem chi tiết ${activeVariant.title || title}`}
            >
              <Eye className="h-4 w-4" />
            </Link>
          )}

          {inStock ? (
            <Link
              href={`/products/${activeVariant.slug}`}
              className="group/cta flex min-h-[44px] h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-foreground text-background hover:opacity-85 px-3 text-xs sm:text-sm font-semibold transition-opacity active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Mua ngay</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
            </Link>
          ) : (
            <button
              disabled
              className="flex min-h-[44px] h-11 flex-1 items-center justify-center rounded-lg bg-muted text-muted-foreground text-xs sm:text-sm font-medium cursor-not-allowed"
            >
              Hết hàng
            </button>
          )}
        </div>

        {cleanBrand === "CODEX" && (
          <div className="mt-2.5 pt-2 border-t border-border text-center">
            <Link
              href="/codex"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Đã có Key? Nạp thêm Credit tại đây</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}
