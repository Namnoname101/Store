"use client";

import React, { useState, useMemo } from "react";
import BrandLogo from "@/components/BrandLogo";
import { LayoutGrid, X, ChevronDown, ChevronUp } from "lucide-react";
import { AI_FRONTIER_MODELS } from "@/lib/constants/ai-models";
import { BRAND_NAVIGATOR_ITEMS, type BrandFilterItem } from "@/lib/brand-matching";
export { BRAND_NAVIGATOR_ITEMS, type BrandFilterItem };

// Frontier AI Model Badges SSOT: "5.5/5.6", "GPT-6/o3", "ARGON 4", "PRO", "CREDIT"
export const FRONTIER_NAV_BADGES = ["5.5/5.6", "GPT-6/o3", "ARGON 4", "PRO", "CREDIT"] as const;

export interface BrandFilterNavigatorProps {
  activeBrandId?: string;
  activeQuery?: string;
  onSelectBrand: (brandId: string, brandName: string) => void;
  brandCounts?: Record<string, number>;
  totalCount: number;
  filteredCount?: number;
  className?: string;
}

export default function BrandFilterNavigator({
  activeBrandId,
  activeQuery,
  onSelectBrand,
  brandCounts,
  totalCount,
  filteredCount,
  className = "",
}: BrandFilterNavigatorProps) {
  const [isMobileExpanded, setIsMobileExpanded] = useState<boolean>(false);

  const activeBrand = useMemo(() => {
    if (activeBrandId) {
      if (activeBrandId === "all") return BRAND_NAVIGATOR_ITEMS[0];
      const found = BRAND_NAVIGATOR_ITEMS.find((b) => b.id === activeBrandId);
      if (found) return found;
    }
    if (!activeQuery || !activeQuery.trim()) return BRAND_NAVIGATOR_ITEMS[0];
    const q = activeQuery.toLowerCase().trim();
    const matched = BRAND_NAVIGATOR_ITEMS.find(
      (b) =>
        b.id !== "all" &&
        (b.id === q || (b.query && (q.includes(b.query) || b.query.includes(q))))
    );
    return matched || null;
  }, [activeBrandId, activeQuery]);

  const renderBrandButton = (item: BrandFilterItem) => {
    const isItemActive =
      (item.id === "all" && (!activeBrand || activeBrand.id === "all")) ||
      activeBrand?.id === item.id;

    const count = brandCounts ? brandCounts[item.id] : undefined;
    const isOutOfStock = count !== undefined && count === 0;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectBrand(item.id, item.name)}
        className={`group relative flex items-center justify-between gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-medium select-none transition-colors text-left active:scale-[0.98] w-full cursor-pointer ${
          isItemActive
            ? "border border-foreground bg-foreground text-background font-semibold"
            : isOutOfStock
            ? "border border-border/60 bg-background/40 hover:bg-secondary text-muted-foreground"
            : "border border-border bg-background hover:bg-secondary text-foreground"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          {item.id === "all" ? (
            <LayoutGrid className="w-4 h-4 shrink-0" />
          ) : (
            <div className="w-4 h-4 shrink-0 flex items-center justify-center">
              <BrandLogo brandName={item.iconKey} className="w-4 h-4" size={16} />
            </div>
          )}
          <span className="truncate text-[11.5px] sm:text-xs" title={item.name}>
            {item.name}
          </span>
        </div>

        {item.id === "all" ? (
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ml-1 ${
              isItemActive
                ? "bg-background/15 text-background"
                : "bg-secondary text-muted-foreground"
            }`}
          >
            {totalCount}
          </span>
        ) : isOutOfStock ? (
          <>
            <span className="sm:hidden text-[10px] font-mono text-muted-foreground shrink-0 ml-1">
              0
            </span>
            <span className="hidden sm:inline-block text-[9.5px] font-mono text-muted-foreground shrink-0 ml-1">
              Sắp về
            </span>
          </>
        ) : (
          <>
            {typeof count === "number" && (
              <span
                className={`sm:hidden text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ml-1 ${
                  isItemActive ? "bg-background/15 text-background" : "bg-secondary text-muted-foreground"
                }`}
              >
                {count}
              </span>
            )}
            {item.badge && (
              <span
                className={`hidden sm:inline-block text-[9.5px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ml-1 ${
                  isItemActive
                    ? "bg-background/15 text-background"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                {item.badge}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  return (
    <div
      data-frontier-model={AI_FRONTIER_MODELS.gemini.defaultModelId}
      className={`rounded-xl border border-border bg-card p-4 transition-all ${className}`}
    >
      <div className="flex items-center justify-between gap-3 mb-3 pb-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <h3 className="text-[11px] font-mono font-semibold text-foreground uppercase tracking-[0.12em]">
            Lọc thương hiệu
          </h3>
          <span className="text-[10.5px] text-muted-foreground font-mono hidden sm:inline">
            / {BRAND_NAVIGATOR_ITEMS.length} nhóm
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeBrand && activeBrand.id !== "all" ? (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-foreground text-background text-[11px] font-medium whitespace-nowrap">
              <span className="truncate max-w-[115px] sm:max-w-none">
                {activeBrand.name}
              </span>
              {typeof filteredCount === "number" && (
                <span className="font-mono text-[10px] opacity-75">({filteredCount})</span>
              )}
              <button
                type="button"
                onClick={() => onSelectBrand("all", "Tất cả")}
                className="ml-0.5 p-1 rounded hover:bg-background/15 transition-colors min-h-[44px] min-w-[44px] sm:min-h-[20px] sm:min-w-[20px] flex items-center justify-center -mr-1 cursor-pointer"
                title="Bỏ lọc"
                aria-label="Bỏ lọc"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-[11px] font-mono text-muted-foreground whitespace-nowrap">
              Tất cả ({totalCount})
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
        {(isMobileExpanded ? BRAND_NAVIGATOR_ITEMS : BRAND_NAVIGATOR_ITEMS.slice(0, 12)).map((item) =>
          renderBrandButton(item)
        )}
      </div>

      {BRAND_NAVIGATOR_ITEMS.length > 12 && (
        <div className="pt-3 mt-3 border-t border-border flex justify-center">
          <button
            type="button"
            onClick={() => setIsMobileExpanded((prev) => !prev)}
            className="w-full sm:w-auto py-2 px-4 rounded-lg border border-border bg-secondary/50 hover:bg-secondary text-xs font-medium text-foreground flex items-center justify-center gap-1.5 transition-colors min-h-[44px] active:scale-[0.98] cursor-pointer"
          >
            <span>
              {isMobileExpanded
                ? "Thu gọn thương hiệu"
                : `Xem tất cả ${BRAND_NAVIGATOR_ITEMS.length} thương hiệu`}
            </span>
            {isMobileExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}
    </div>
  );
}
