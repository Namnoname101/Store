"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Eye, Clock } from "lucide-react";
import type { Product } from "@prisma/client";
import { formatVND, getProductTypeInfo, getProductBadgeLabel } from "@/lib/product-types";
import { resolveProductThumbnail } from "@/lib/catalog-grouping";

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

  const isSMM =
    product.category?.slug === "dich-vu-mxh" ||
    title.toLowerCase().includes("tiktok") ||
    title.toLowerCase().includes("facebook") ||
    title.toLowerCase().includes("tim") ||
    title.toLowerCase().includes("like") ||
    title.toLowerCase().includes("follow");

  const isApiKey =
    product.category?.slug === "ai-api" ||
    product.category?.slug === "ai" ||
    title.toLowerCase().includes("api") ||
    title.toLowerCase().includes("codex") ||
    title.toLowerCase().includes("credit") ||
    title.toLowerCase().includes("token") ||
    title.toLowerCase().includes("key");

  const hideExactStock = isSMM || isApiKey || stockCount >= 99999;
  const inStock = hideExactStock || stockCount > 0;

  const titleLower = (title || "").toLowerCase();
  const slugLower = (slug || "").toLowerCase();
  let durationBadge: string | null = null;
  if (titleLower.includes("2 năm") || slugLower.includes("2-nam")) {
    durationBadge = "HẠN 2 NĂM";
  } else if (titleLower.includes("18 tháng") || slugLower.includes("18-thang")) {
    durationBadge = "18 THÁNG";
  } else if (titleLower.includes("1 năm") || titleLower.includes("12 tháng") || slugLower.includes("1-nam") || slugLower.includes("12-thang")) {
    durationBadge = "1 NĂM";
  } else if (titleLower.includes("6 tháng") || slugLower.includes("6-thang")) {
    durationBadge = "6 THÁNG";
  } else if (titleLower.includes("3 tháng") || slugLower.includes("3-thang")) {
    durationBadge = "3 THÁNG";
  } else if (titleLower.includes("30 ngày") || titleLower.includes("1 tháng") || slugLower.includes("1-thang") || slugLower.includes("30-ngay")) {
    durationBadge = "30 NGÀY";
  } else if (titleLower.includes("7 ngày") || slugLower.includes("7-ngay")) {
    durationBadge = "7 NGÀY";
  } else if (titleLower.includes("vĩnh viễn") || slugLower.includes("vinh-vien")) {
    durationBadge = "VĨNH VIỄN";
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
    <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0c1424] text-zinc-200 p-3.5 sm:p-4 transition-all duration-200 hover:-translate-y-1 hover:border-blue-500/30 hover:shadow-xl hover:shadow-blue-500/5">
      <div>
        {/* Aspect Ratio Product Image */}
        <div className="relative mb-3 flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-xl bg-slate-900/80">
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
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />

          {/* Duration Pill at bottom-left */}
          {durationBadge && (
            <div className="absolute bottom-2.5 left-2.5">
              <span className="inline-flex items-center gap-1 rounded-md bg-black/75 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold font-mono text-amber-300 backdrop-blur-md">
                <Clock className="h-3 w-3 text-amber-400 shrink-0" />
                {durationBadge}
              </span>
            </div>
          )}

          {/* Discount Badge */}
          {discountPercent > 0 && (
            <div className="absolute top-2.5 right-2.5">
              <span className="rounded-md bg-rose-500/20 border border-rose-500/30 px-1.5 py-0.5 text-[10px] font-bold font-mono text-rose-300 backdrop-blur-md">
                -{discountPercent}%
              </span>
            </div>
          )}
        </div>

        {/* Category Label */}
        <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500 truncate">
          {getProductBadgeLabel(product)}
        </p>

        {/* Product Title */}
        <Link href={`/products/${slug}`} className="block">
          <h3 className="line-clamp-2 text-sm font-medium text-zinc-100 group-hover:text-blue-400 transition-colors leading-snug min-h-[2.5rem]">
            {title}
          </h3>
        </Link>
      </div>

      <div className="mt-3.5 pt-3 border-t border-white/[0.06]">
        {/* Price & Stock Row */}
        <div className="flex items-center justify-between gap-1 mb-3">
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-bold text-white tracking-tight whitespace-nowrap font-mono">
              {formatVND(price)}
              {isSMM && (
                <span className="text-xs font-normal text-zinc-400 ml-1 font-sans">
                  /lượt
                </span>
              )}
            </div>
            {originalPrice && originalPrice > price && (
              <div className="text-xs text-zinc-500 line-through font-mono">
                {formatVND(originalPrice)}
              </div>
            )}
          </div>

          {/* 3-Tier Live Stock Indicator */}
          <div className="shrink-0">
            {hideExactStock ? (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium text-emerald-400 font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Sẵn hàng
              </span>
            ) : stockCount > 5 ? (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium text-emerald-400 font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Sẵn hàng ({stockCount})
              </span>
            ) : stockCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400 font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                Còn ít ({stockCount})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/20 bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">
                Hết hàng
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons with >= 40px Touch Targets */}
        <div className="flex items-center gap-2">
          {onQuickView ? (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              className="flex min-h-[40px] min-w-[40px] h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-all"
              title="Xem nhanh"
              aria-label={`Xem nhanh ${title}`}
            >
              <Eye className="h-4 w-4" />
            </button>
          ) : (
            <Link
              href={`/products/${slug}`}
              className="flex min-h-[40px] min-w-[40px] h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-all"
              title="Chi tiết"
              aria-label={`Xem chi tiết ${title}`}
            >
              <Eye className="h-4 w-4" />
            </Link>
          )}

          {inStock ? (
            <Link
              href={`/products/${slug}`}
              className="flex min-h-[40px] h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-3 text-xs sm:text-sm font-semibold shadow-md shadow-blue-600/20 transition-all duration-150 active:scale-[0.98]"
            >
              <span>Mua ngay</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <button
              disabled
              className="flex min-h-[40px] h-10 flex-1 items-center justify-center rounded-xl bg-white/[0.05] text-zinc-500 text-xs sm:text-sm font-medium cursor-not-allowed"
            >
              Tạm hết hàng
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
