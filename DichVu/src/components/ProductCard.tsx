"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Eye, Clock } from "lucide-react";
import type { Product } from "@prisma/client";
import {
  formatVND,
  getProductTypeInfo,
  getProductBadgeLabel,
  isSmmServiceTitleOrSlug,
} from "@/lib/product-types";
import { resolveProductThumbnail } from "@/lib/catalog-grouping";
import { SpotlightCard } from "@/components/motion/MotionPrimitives";

export interface ProductCardProps {
  product: Product & {
    stockCount: number;
    category?: {
      name: string;
      slug: string;
    };
  };
  onQuickView?: (product: ProductCardProps["product"]) => void;
}

export default function ProductCard({ product, onQuickView }: ProductCardProps) {
  const { title, slug, price, originalPrice, type, stockCount, thumbnailUrl } = product;
  const [imgError, setImgError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const typeInfo = getProductTypeInfo(type, {
    categorySlug: product.category?.slug,
    title,
  });
  const TypeIcon = typeInfo.icon;

  const isSMM = isSmmServiceTitleOrSlug({
    categorySlug: product.category?.slug,
    title,
    slug,
  });

  const titleLower = (title || "").toLowerCase();
  const slugLower = (slug || "").toLowerCase();
  const isVoiceCreditPack =
    slugLower.includes("elevenlabs") ||
    slugLower.includes("minimax") ||
    titleLower.includes("elevenlabs") ||
    titleLower.includes("minimax");

  const isApiKey =
    !isVoiceCreditPack &&
    (product.category?.slug === "ai-api" ||
      product.category?.slug === "ai" ||
      titleLower.includes("api") ||
      titleLower.includes("codex") ||
      titleLower.includes("credit") ||
      titleLower.includes("token") ||
      titleLower.includes("key"));

  const isYoutube = !isSMM && (slugLower.includes("youtube") || titleLower.includes("youtube"));

  const isAccountUpgrade =
    !isYoutube &&
    (slugLower.includes("up-gemini") || titleLower.includes("up pro"));

  const hideExactStock =
    isSMM || isApiKey || isYoutube || isAccountUpgrade || stockCount >= 99999;
  const inStock = hideExactStock || stockCount > 0;

  let durationBadge: string | null = null;
  if (!isSMM) {
    if (titleLower.includes("vĩnh viễn") || slugLower.includes("vinh-vien")) {
      durationBadge = "VĨNH VIỄN";
    } else if (titleLower.includes("2 năm") || slugLower.includes("2-nam")) {
      durationBadge = "HẠN 2 NĂM";
    } else if (titleLower.includes("18 tháng") || slugLower.includes("18-thang")) {
      durationBadge = "18 THÁNG";
    } else if (
      titleLower.includes("1 năm") ||
      titleLower.includes("12 tháng") ||
      slugLower.includes("1-nam") ||
      slugLower.includes("12-thang")
    ) {
      durationBadge = "1 NĂM";
    } else if (titleLower.includes("6 tháng") || slugLower.includes("6-thang")) {
      durationBadge = "6 THÁNG";
    } else if (titleLower.includes("3 tháng") || slugLower.includes("3-thang")) {
      durationBadge = "3 THÁNG";
    } else if (titleLower.includes("28 ngày") || slugLower.includes("28-ngay")) {
      durationBadge = "28 NGÀY";
    } else if (
      titleLower.includes("30 ngày") ||
      titleLower.includes("1 tháng") ||
      slugLower.includes("1-thang") ||
      slugLower.includes("30-ngay")
    ) {
      durationBadge = "30 NGÀY";
    } else if (titleLower.includes("7 ngày") || slugLower.includes("7-ngay")) {
      durationBadge = "7 NGÀY";
    } else if (titleLower.includes("3 ngày") || slugLower.includes("3-ngay")) {
      durationBadge = "3 NGÀY";
    }
  }

  const discountPercent =
    originalPrice && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : 0;

  const resolvedThumbnail = resolveProductThumbnail(
    title,
    slug,
    imgError ? null : thumbnailUrl,
    product.category?.slug
  );

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth === 0) {
      setImgError(true);
    }
  }, [resolvedThumbnail]);

  return (
    <SpotlightCard className="group h-full flex flex-col justify-between overflow-hidden rounded-xl border border-border bg-card text-card-foreground surface-specular transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-foreground/35">
      <div>
        {/* Gallery-Grade 16:10 Media Stage */}
        <Link
          href={`/products/${slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="relative block aspect-[16/10] w-full overflow-hidden border-b border-border bg-secondary/40"
        >
          <img
            key={resolvedThumbnail}
            ref={imgRef}
            src={resolvedThumbnail}
            alt={title}
            onError={() => {
              if (!imgError) {
                setImgError(true);
              }
            }}
            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
          />

          {/* Monochrome Type Chip */}
          <div className="pointer-events-none absolute top-2.5 left-2.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-zinc-950/80 px-2 py-0.5 text-[10.5px] font-mono font-medium text-zinc-100 backdrop-blur-md whitespace-nowrap">
              <TypeIcon aria-hidden="true" className="h-3 w-3 text-zinc-300 shrink-0" />
              {typeInfo.shortLabel}
            </span>
          </div>

          {/* Monochrome Duration Tag */}
          {durationBadge && (
            <div className="pointer-events-none absolute bottom-2 left-2.5">
              <span className="inline-flex items-center gap-1 rounded-md bg-zinc-950/80 border border-white/15 px-2 py-0.5 text-[10px] font-mono font-semibold text-zinc-100 backdrop-blur-md whitespace-nowrap">
                <Clock aria-hidden="true" className="h-3 w-3 text-zinc-300 shrink-0" />
                {durationBadge}
              </span>
            </div>
          )}

          {/* Inverted Monochrome Discount Marker */}
          {discountPercent > 0 && (
            <div className="pointer-events-none absolute top-2.5 right-2.5">
              <span className="inline-flex items-center rounded-md bg-white text-zinc-950 px-1.5 py-0.5 text-[10.5px] font-bold font-mono shadow-sm whitespace-nowrap">
                -{discountPercent}%
              </span>
            </div>
          )}
        </Link>

        {/* Card Content Body */}
        <div className="px-4 pt-4">
          <p className="mb-1 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground truncate">
            {getProductBadgeLabel(product)}
          </p>

          <Link
            href={`/products/${slug}`}
            className="block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <h3 className="font-display line-clamp-2 text-[14px] font-bold text-foreground group-hover:opacity-80 transition-opacity leading-snug min-h-[2.5rem]">
              {title}
            </h3>
          </Link>
        </div>
      </div>

      {/* Pricing, Minimal 3-Tier Stock Readout & Monochrome Actions */}
      <div className="mx-4 mb-4 mt-4 pt-3 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 mb-3">
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-extrabold text-foreground tracking-tight whitespace-nowrap font-mono tabular-nums">
              {formatVND(price)}
              {isSMM && (
                <span className="text-[11px] font-normal text-muted-foreground ml-1 font-sans">
                  /lượt
                </span>
              )}
            </div>
            {originalPrice && originalPrice > price && (
              <div className="text-[11px] text-muted-foreground line-through font-mono tabular-nums whitespace-nowrap">
                {formatVND(originalPrice)}
              </div>
            )}
          </div>

          {/* Minimal Monochrome 3-Tier Live Stock Readout */}
          <div className="shrink-0">
            {hideExactStock ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground shrink-0" />
                {isYoutube ? "Gia hạn 24/7" : isAccountUpgrade ? "Nâng 24/7" : "Sẵn hàng"}
              </span>
            ) : stockCount > 5 ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground shrink-0" />
                Sẵn hàng ({stockCount})
              </span>
            ) : stockCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-foreground font-medium whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground/60 animate-pulse shrink-0" />
                Còn ít ({stockCount})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground/70 whitespace-nowrap">
                Hết hàng
              </span>
            )}
          </div>
        </div>

        {/* Action Row (>= 44px touch targets) */}
        <div className="flex items-center gap-2">
          {onQuickView ? (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              className="flex min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-transparent text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer active:scale-95"
              title="Xem nhanh"
              aria-label={`Xem nhanh ${title}`}
            >
              <Eye className="h-4 w-4" />
            </button>
          ) : (
            <Link
              href={`/products/${slug}`}
              className="flex min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-transparent text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring transition-colors active:scale-95"
              title="Chi tiết"
              aria-label={`Xem chi tiết ${title}`}
            >
              <Eye className="h-4 w-4" />
            </Link>
          )}

          {inStock ? (
            <Link
              href={`/products/${slug}`}
              className="group/cta flex min-h-[44px] h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-foreground text-background hover:opacity-85 px-3 text-xs font-semibold whitespace-nowrap transition-opacity active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{isAccountUpgrade ? "Nâng cấp" : "Mua ngay"}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
            </Link>
          ) : (
            <button
              disabled
              className="flex min-h-[44px] h-11 flex-1 items-center justify-center rounded-lg bg-muted text-muted-foreground text-xs font-medium cursor-not-allowed whitespace-nowrap"
            >
              Hết hàng
            </button>
          )}
        </div>
      </div>
    </SpotlightCard>
  );
}
