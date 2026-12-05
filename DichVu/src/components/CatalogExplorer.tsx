"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Search,
  X,
  PackageX,
  LayoutGrid,
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Cpu,
  Bot,
  Layers,
  Share2,
  Server,
} from "lucide-react";
import ProductCard, { ProductCardProps } from "@/components/ProductCard";
import GroupedProductCard from "@/components/GroupedProductCard";
import { processSectionProducts, isApiProduct } from "@/lib/catalog-grouping";
import QuickViewModal from "@/components/QuickViewModal";
import { formatVND } from "@/lib/product-types";
import {
  BUFF_PLATFORMS,
  getBuffPlatformForProduct,
  getBuffServiceType,
} from "@/lib/smm-buff";
import BrandLogo from "@/components/BrandLogo";
import BrandFilterNavigator from "@/components/BrandFilterNavigator";
import { BRAND_NAVIGATOR_ITEMS, matchProductBrand } from "@/lib/brand-matching";
import { SPRING_SNAPPY, SpotlightCard } from "@/components/motion/MotionPrimitives";
export { matchProductBrand };
import type { CategoryWithProducts } from "@/services/catalog.service";
import type { Category } from "@prisma/client";

interface CatalogExplorerProps {
  categories: CategoryWithProducts[];
  allCategories: Category[];
  initialCategory?: string;
  initialSearch?: string;
}

type SectionIconComponent = React.ComponentType<{ className?: string; size?: number }>;

// Generic industry / category vector icons for each catalog section (when unfiltered)
const ApiSectionIcon: SectionIconComponent = ({ className = "h-4 w-4" }) => (
  <Cpu className={className} />
);

const AiAccountSectionIcon: SectionIconComponent = ({ className = "h-4 w-4" }) => (
  <Bot className={className} />
);

const SoftwareSectionIcon: SectionIconComponent = ({ className = "h-4 w-4" }) => (
  <Layers className={className} />
);

const SocialSectionIcon: SectionIconComponent = ({ className = "h-4 w-4" }) => (
  <Share2 className={className} />
);

const ServerRackSectionIcon: SectionIconComponent = ({ className = "h-4 w-4" }) => (
  <Server className={className} />
);

const UtilitiesSectionIcon: SectionIconComponent = ({ className = "h-4 w-4" }) => (
  <LayoutGrid className={className} />
);

interface SectionDefinition {
  id: string;
  title: string;
  shortLabel: string;
  icon: SectionIconComponent;
  iconBg: string;
  iconColor: string;
  activeRing: string;
  categorySlugs: string[];
  keywords: string[];
}

const SECTION_DEFINITIONS: SectionDefinition[] = [
  {
    id: "ai-api",
    title: "Key & API Trí Tuệ Nhân Tạo (Claude, Codex, Cursor)",
    shortLabel: "API AI",
    icon: ApiSectionIcon,
    iconBg: "bg-secondary border border-border",
    iconColor: "text-foreground",
    activeRing: "ring-foreground/20",
    categorySlugs: [
      "ai-api",
      "ai-api-keys",
    ],
    keywords: [
      "api cursor",
      "api claude",
      "api gemini",
      "api deepseek",
      "api grok",
      "api kimi",
      "api codex",
      "codex",
      "api glm",
      "api zhipu",
      "api kiro",
    ],
  },
  {
    id: "tai-khoan-ai",
    title: "Tài Khoản AI & Trí Tuệ Nhân Tạo (ChatGPT, Gemini Pro...)",
    shortLabel: "Tài khoản AI",
    icon: AiAccountSectionIcon,
    iconBg: "bg-secondary border border-border",
    iconColor: "text-foreground",
    activeRing: "ring-foreground/20",
    categorySlugs: [
      "ai-tool",
      "ai-cong-nghe",
      "tai-khoan-ai",
    ],
    keywords: [
      "chatgpt",
      "gpt-4",
      "gemini pro",
      "gemini advanced",
      "claude pro",
      "midjourney",
      "poe",
      "suno",
      "runway",
      "copilot pro",
      "kling",
      "muse",
      "elevenlabs",
      "minimax",
      "higgsfield",
    ],
  },
  {
    id: "ban-quyen",
    title: "Phần Mềm & Bản Quyền Ứng Dụng (CapCut, Canva, Office...)",
    shortLabel: "Bản quyền",
    icon: SoftwareSectionIcon,
    iconBg: "bg-secondary border border-border",
    iconColor: "text-foreground",
    activeRing: "ring-foreground/20",
    categorySlugs: [
      "software",
      "hoc-tap-phan-mem",
      "phan-mem-ban-quyen",
      "giai-tri",
      "ban-quyen",
    ],
    keywords: [
      "capcut",
      "canva",
      "office",
      "windows",
      "adobe",
      "duolingo",
      "xingtu",
      "quizlet",
      "photoroom",
      "figma",
      "zoom",
      "ilovepdf",
      "grammarly",
      "vpn",
      "nordvpn",
      "netflix",
      "spotify",
      "youtube",
      "locket",
      "elsa",
      "khóa học",
    ],
  },
  {
    id: "mxh",
    title: "Trung Tâm Buff Tương Tác Đa Kênh (TikTok, FB, IG, Tele, YT, Shopee)",
    shortLabel: "Mạng xã hội",
    icon: SocialSectionIcon,
    iconBg: "bg-secondary border border-border",
    iconColor: "text-foreground",
    activeRing: "ring-foreground/20",
    categorySlugs: [
      "dich-vu-mxh",
      "mang-xa-hoi",
      "mxh",
    ],
    keywords: [
      "tiktok",
      "douyin",
      "facebook",
      "fb",
      "instagram",
      "ig",
      "telegram",
      "shopee",
      "youtube",
      "follower",
      "follow",
      "tăng tim",
      "like",
      "view",
      "buff",
      "sub",
    ],
  },
  {
    id: "cloud-vps",
    title: "Hạ Tầng Cloud & VPS",
    shortLabel: "Cloud VPS",
    icon: ServerRackSectionIcon,
    iconBg: "bg-secondary border border-border",
    iconColor: "text-foreground",
    activeRing: "ring-foreground/20",
    categorySlugs: [
      "cloud-vps",
      "may-chu",
      "hosting",
      "cloud",
    ],
    keywords: [
      "vps",
      "server",
      "aws",
      "azure",
      "onedrive",
      "hosting",
      "domain",
      "máy chủ",
    ],
  },
  {
    id: "khac",
    title: "Dịch Vụ & Tiện Ích Khác",
    shortLabel: "Khác",
    icon: UtilitiesSectionIcon,
    iconBg: "bg-secondary border border-border",
    iconColor: "text-foreground",
    activeRing: "ring-foreground/20",
    categorySlugs: [],
    keywords: [],
  },
];

type FlattenedProduct = CategoryWithProducts["products"][0] & {
  category?: { name: string; slug: string };
};

/**
 * Strict search matching: matches title, slug, or category name.
 * Excludes raw description to eliminate false keyword collisions.
 */
function matchSearchQuery(product: FlattenedProduct, q: string): boolean {
  if (!q) return true;
  const titleLower = product.title.toLowerCase();
  const slugLower = (product.slug || "").toLowerCase();
  const catName = (product.category?.name || "").toLowerCase();
  return titleLower.includes(q) || slugLower.includes(q) || catName.includes(q);
}

export default function CatalogExplorer({
  categories,
  allCategories,
  initialCategory = "all",
  initialSearch = "",
}: CatalogExplorerProps) {
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [selectedBrandId, setSelectedBrandId] = useState<string>(
    initialCategory && initialCategory !== "all" ? initialCategory.toLowerCase() : "all"
  );
  const [activeSectionId, setActiveSectionId] = useState<string>(SECTION_DEFINITIONS[0].id);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductCardProps["product"] | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState<boolean>(false);
  const [selectedSubBrands, setSelectedSubBrands] = useState<Record<string, string>>({});
  const [expandedMobileGroups, setExpandedMobileGroups] = useState<Record<string, boolean>>({});

  const toggleMobileGroup = (groupKey: string) => {
    setExpandedMobileGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  const router = useRouter();
  const searchParams = useSearchParams();

  // Sync state if searchParams change externally (e.g. from Navbar search or direct links)
  useEffect(() => {
    const urlBrand = searchParams.get("brand");
    const urlCategory = searchParams.get("category");

    if (urlBrand) {
      setSelectedBrandId(urlBrand.toLowerCase());
    } else if (urlCategory) {
      setSelectedBrandId(urlCategory.toLowerCase());
    }

    const urlSearch = searchParams.get("search");
    if (urlSearch !== null && urlSearch !== undefined) {
      setSearchQuery(urlSearch);
    }
  }, [searchParams]);

  // Flatten all products with category info
  const allProducts = useMemo(() => {
    const list: FlattenedProduct[] = [];
    categories.forEach((cat) => {
      cat.products.forEach((prod) => {
        list.push({
          ...prod,
          category: {
            name: cat.name,
            slug: cat.slug,
          },
        });
      });
    });
    return list;
  }, [categories]);

  // Compute live product counts for each brand pill in BrandFilterNavigator
  const brandCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allProducts.length };
    BRAND_NAVIGATOR_ITEMS.forEach((b) => {
      if (b.id !== "all") {
        counts[b.id] = allProducts.filter((p) => matchProductBrand(p, b.id)).length;
      }
    });
    return counts;
  }, [allProducts]);

  // Filter products strictly based on selected brand and search query
  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (selectedBrandId && selectedBrandId !== "all") {
        if (!matchProductBrand(p, selectedBrandId)) return false;
      }
      if (query) {
        if (!matchSearchQuery(p, query)) return false;
      }
      return true;
    });
  }, [allProducts, selectedBrandId, searchQuery]);

  // Group filtered products into sections according to definitions
  const populatedSections = useMemo(() => {
    const map = new Map<string, FlattenedProduct[]>();
    SECTION_DEFINITIONS.forEach((s) => map.set(s.id, []));

    filteredProducts.forEach((product) => {
      const titleLower = product.title.toLowerCase();
      const catSlug = product.category?.slug.toLowerCase() || "";
      const catName = product.category?.name.toLowerCase() || "";

      let assignedSectionId = "khac";

      // 1. Primary: match by product category slug from DB
      for (const section of SECTION_DEFINITIONS) {
        if (section.id === "khac") continue;
        if (section.categorySlugs.includes(catSlug)) {
          assignedSectionId = section.id;
          break;
        }
      }

      // 2. Secondary fallback: match keywords in title or category name if not classified by slug
      if (assignedSectionId === "khac") {
        for (const section of SECTION_DEFINITIONS) {
          if (section.id === "khac") continue;
          const matches = section.keywords.some(
            (kw) =>
              titleLower.includes(kw) ||
              catName.includes(kw)
          );
          if (matches) {
            assignedSectionId = section.id;
            break;
          }
        }
      }

      // 3. Special fallback: if product type is LICENSE_KEY, group into ban-quyen if not already classified
      if (assignedSectionId === "khac" && product.type === "LICENSE_KEY") {
        assignedSectionId = "ban-quyen";
      }

      // 4. Strict safety overrides:
      // A. CapCut and Meitu are editing software, always place in ban-quyen
      if (titleLower.includes("capcut") || titleLower.includes("meitu")) {
        assignedSectionId = "ban-quyen";
      }

      // B. If a product ended up in ai-api but is not an API product, route to tai-khoan-ai
      if (assignedSectionId === "ai-api" && !isApiProduct(product)) {
        assignedSectionId = "tai-khoan-ai";
      }

      map.get(assignedSectionId)?.push(product);
    });

    // Return only sections that have at least 1 product, sorted ascending by price
    return SECTION_DEFINITIONS.map((def) => {
      const sectionProducts = map.get(def.id) || [];
      sectionProducts.sort((a, b) => a.price - b.price);
      return {
        ...def,
        products: sectionProducts,
      };
    }).filter((sec) => sec.products.length > 0);
  }, [filteredProducts]);

  const isManualScrollingRef = useRef(false);
  const manualScrollTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Scrollspy effect: track which section is currently at the top of the viewport
  useEffect(() => {
    if (populatedSections.length === 0) return;

    const handleScroll = () => {
      if (isManualScrollingRef.current) return;

      // If scrolled to the very bottom of the document, activate the last section
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 60) {
        setActiveSectionId(populatedSections[populatedSections.length - 1].id);
        return;
      }

      const headerOffset = 130; // navbar height + viewing margin

      for (let i = 0; i < populatedSections.length; i++) {
        const sec = populatedSections[i];
        const el = document.getElementById(`section-${sec.id}`);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= headerOffset + 60 && rect.bottom > headerOffset) {
            setActiveSectionId(sec.id);
            break;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (manualScrollTimerRef.current) clearTimeout(manualScrollTimerRef.current);
    };
  }, [populatedSections]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(`section-${sectionId}`);
    if (el) {
      isManualScrollingRef.current = true;
      setActiveSectionId(sectionId);

      if (manualScrollTimerRef.current) clearTimeout(manualScrollTimerRef.current);
      manualScrollTimerRef.current = setTimeout(() => {
        isManualScrollingRef.current = false;
      }, 700);

      const yOffset = -132; // offset for sticky navbar + section jump bar
      const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
  };

  const handlePillClick = (sectionId: string) => {
    scrollToSection(sectionId);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedBrandId("all");
    router.replace("/#catalog", { scroll: false });
  };

  const handleOpenQuickView = (product: ProductCardProps["product"]) => {
    setQuickViewProduct(product);
    setIsQuickViewOpen(true);
  };

  const handleCloseQuickView = () => {
    setIsQuickViewOpen(false);
    setQuickViewProduct(null);
  };

  return (
    <div id="catalog" className="scroll-mt-24">
      {/* Editorial Catalog Header with Search and Count */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-1.5">
            <span>CATALOG // KHO TRỰC TUYẾN</span>
            <span className="text-border">/</span>
            <span className="text-foreground font-semibold">
              {filteredProducts.length} dịch vụ
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Danh mục sản phẩm
          </h2>
          <p className="text-xs sm:text-[13px] text-muted-foreground mt-1">
            Chọn nhóm hoặc nhập từ khóa để lọc tức thì — toàn bộ sản phẩm cấp phát tự động 24/7.
          </p>
        </div>

        {/* Live Filter Search Input */}
        <div className="relative w-full sm:w-72 md:w-80">
          <input
            type="text"
            placeholder="Lọc tài nguyên, API, key..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-border bg-card py-2.5 pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none transition-colors"
          />
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                handleSearchChange("");
                if (selectedBrandId === "all") {
                  router.replace("/#catalog", { scroll: false });
                }
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-secondary transition-colors cursor-pointer"
              aria-label="Xóa từ khóa"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sticky Section Quick-Jump Bar with Monochrome Framer Motion Pill */}
      {populatedSections.length > 1 && (
        <div className="sticky top-[62px] z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 mb-6">
          <div className="glass-surface rounded-xl p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {populatedSections.map((sec, sIdx) => {
              const isActive = activeSectionId === sec.id;
              const Icon = sec.icon;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handlePillClick(sec.id)}
                  className={`relative min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? "text-background font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="catalog-active-section"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-foreground -z-10"
                    />
                  )}
                  <span
                    className={`text-[10px] font-mono ${
                      isActive ? "text-background/70" : "text-muted-foreground/70"
                    }`}
                  >
                    0{sIdx + 1}
                  </span>
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{sec.shortLabel}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      isActive
                        ? "bg-background/15 text-background"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {sec.products.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Brand & Resource Quick Navigator: Mobile/Tablet (< 1024px, since Desktop shows the Launchpad Sidebar) */}
      <BrandFilterNavigator
        activeBrandId={selectedBrandId}
        activeQuery={searchQuery}
        onSelectBrand={(brandId) => {
          setSelectedBrandId(brandId);
          if (brandId === "all") {
            setSearchQuery("");
            router.replace("/#catalog", { scroll: false });
          } else {
            router.replace(`/?brand=${encodeURIComponent(brandId)}#catalog`, { scroll: false });
          }
        }}
        brandCounts={brandCounts}
        totalCount={allProducts.length}
        filteredCount={filteredProducts.length}
        className="mb-8 lg:hidden"
      />

      {/* Desktop Active Filter Indicator */}
      {selectedBrandId && selectedBrandId !== "all" && (
        <div className="hidden lg:flex items-center justify-between px-4 py-2.5 mb-6 rounded-xl bg-secondary border border-border text-xs">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Đang lọc thương hiệu:</span>
            <span className="font-bold text-foreground uppercase tracking-wide font-mono">
              {BRAND_NAVIGATOR_ITEMS.find((b) => b.id === selectedBrandId)?.name || selectedBrandId}
            </span>
            <span className="text-muted-foreground font-mono">({filteredProducts.length} sản phẩm)</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedBrandId("all");
              router.replace("/#catalog", { scroll: false });
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-background hover:bg-card border border-border text-foreground text-xs font-medium transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Xem tất cả</span>
          </button>
        </div>
      )}

      {/* Main Container: Category Sections spanning full width */}
      {populatedSections.length > 0 ? (
        <div className="relative w-full">
          {/* Category Sections */}
          <div className="w-full space-y-12 sm:space-y-16">
            {populatedSections.map((sec, secIdx) => {
              // 1. Probe available sub-brands across products in this section
              const { availableBrands: allAvailableBrands } = processSectionProducts(
                sec.products,
                "all"
              );

              // 2. If sub-brands exist (or a specific single API brand filter is active), show individual cards
              const hasSubBrands = allAvailableBrands.length > 1;
              const isExplicitSingleApiBrand =
                Boolean(selectedBrandId && selectedBrandId !== "all") &&
                allAvailableBrands.length === 1;
              const defaultSubBrand = hasSubBrands ? allAvailableBrands[0].key : "all";
              const currentSubBrand = isExplicitSingleApiBrand
                ? allAvailableBrands[0].key
                : hasSubBrands && (!selectedSubBrands[sec.id] || selectedSubBrands[sec.id] === "all")
                ? defaultSubBrand
                : selectedSubBrands[sec.id] || "all";

              // 3. Process products for active sub-brand
              const { items } = processSectionProducts(
                sec.products,
                currentSubBrand
              );

              const activeBrandObj =
                selectedBrandId && selectedBrandId !== "all"
                  ? BRAND_NAVIGATOR_ITEMS.find((b) => b.id === selectedBrandId)
                  : null;

              return (
                <section
                  key={sec.id}
                  id={`section-${sec.id}`}
                  className="scroll-mt-32"
                >
                  {/* Architectural Editorial Section Header */}
                  <div className="mb-5 pb-3 border-b border-border flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-secondary text-foreground shrink-0">
                        {activeBrandObj ? (
                          <BrandLogo brandName={activeBrandObj.iconKey} className="h-4 w-4" size={16} />
                        ) : (
                          <sec.icon className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono text-muted-foreground">
                            0{secIdx + 1} //
                          </span>
                          <h3 className="font-display text-base sm:text-xl font-bold tracking-tight text-foreground truncate">
                            {activeBrandObj ? activeBrandObj.name : sec.title}
                          </h3>
                          <span className="rounded-md bg-secondary border border-border px-2 py-0.5 text-[11px] font-mono text-muted-foreground whitespace-nowrap shrink-0">
                            {hasSubBrands && !activeBrandObj
                              ? allAvailableBrands.reduce((sum, b) => sum + b.count, 0)
                              : items.length}{" "}
                            dịch vụ
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                      className="hidden sm:inline-flex items-center gap-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors min-h-[44px] px-2 cursor-pointer shrink-0"
                      title="Lên đầu trang"
                    >
                      <span>Lên đầu</span>
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Streamlined Multi-Channel Buff Launcher (links directly to /buff studio) */}
                  {sec.id === "mxh" ? (
                    (() => {
                      const activePlatFilter = [
                        "tiktok",
                        "facebook",
                        "instagram",
                        "telegram",
                        "youtube",
                        "shopee",
                      ].includes(selectedBrandId)
                        ? selectedBrandId
                        : null;
                      const hubHref = activePlatFilter
                        ? `/buff?platform=${activePlatFilter}`
                        : "/buff";

                      return (
                        <div className="space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-border bg-card">
                            <p className="text-[13px] text-muted-foreground">
                              Chọn nhanh kênh hoặc loại dịch vụ bên dưới để mở{" "}
                              <strong className="font-semibold text-foreground">
                                Trung tâm Buff &amp; Tương tác ({sec.products.length} server)
                              </strong>
                              .
                            </p>
                            <Link
                              href={hubHref}
                              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-foreground text-background hover:opacity-85 text-xs font-semibold shrink-0 transition-opacity"
                            >
                              <span>Mở Trung tâm Buff</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {BUFF_PLATFORMS.map((plat) => {
                              const platItems = sec.products.filter(
                                (p) => getBuffPlatformForProduct(p) === plat.id
                              );
                              if (platItems.length === 0) return null;

                              const typeMap = new Map<
                                string,
                                {
                                  key: string;
                                  label: string;
                                  sampleSlug: string;
                                  count: number;
                                }
                              >();
                              let minPlatPrice = platItems[0].price;

                              for (const item of platItems) {
                                if (item.price < minPlatPrice) {
                                  minPlatPrice = item.price;
                                }
                                const st = getBuffServiceType(item.title, item.slug);
                                const existing = typeMap.get(st.key);
                                if (existing) {
                                  existing.count += 1;
                                } else {
                                  typeMap.set(st.key, {
                                    key: st.key,
                                    label: st.label,
                                    sampleSlug: item.slug,
                                    count: 1,
                                  });
                                }
                              }

                              const types = Array.from(typeMap.values());
                              const visibleTypes = types.slice(0, 4);

                              return (
                                <SpotlightCard
                                  key={plat.id}
                                  className="rounded-xl border border-border bg-card p-4 surface-specular flex flex-col justify-between gap-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-foreground/35"
                                >
                                  <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                      <Link
                                        href={`/buff?platform=${plat.id}`}
                                        className="flex items-center gap-3 min-w-0 group"
                                      >
                                        <div className="w-10 h-10 rounded-lg border border-border bg-secondary/60 flex items-center justify-center shrink-0">
                                          <BrandLogo brandName={plat.id} size={20} />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="font-display text-[15px] font-bold text-foreground truncate">
                                            {plat.name}
                                          </div>
                                          <div className="text-[11px] font-mono text-muted-foreground tabular-nums">
                                            {types.length} loại · {platItems.length} server
                                          </div>
                                        </div>
                                      </Link>

                                      <div className="text-right shrink-0">
                                        <div className="text-[10px] font-mono uppercase text-muted-foreground">
                                          Từ
                                        </div>
                                        <div className="text-[13px] font-bold font-mono text-foreground tabular-nums">
                                          {formatVND(minPlatPrice)}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                      {visibleTypes.map((t) => (
                                        <Link
                                          key={t.key}
                                          href={`/buff?platform=${plat.id}&slug=${t.sampleSlug}`}
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-background hover:bg-secondary text-xs font-medium text-foreground transition-colors"
                                        >
                                          <span>{t.label}</span>
                                          {t.count > 1 && (
                                            <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                                              ({t.count})
                                            </span>
                                          )}
                                        </Link>
                                      ))}
                                      {types.length > 4 && (
                                        <Link
                                          href={`/buff?platform=${plat.id}`}
                                          className="inline-flex items-center px-2 py-1.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                                        >
                                          +{types.length - 4} loại khác
                                        </Link>
                                      )}
                                    </div>
                                  </div>

                                  <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2">
                                    <span className="text-[11.5px] text-muted-foreground truncate">
                                      {plat.shortDesc}
                                    </span>
                                    <Link
                                      href={`/buff?platform=${plat.id}`}
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-foreground shrink-0 hover:underline"
                                    >
                                      <span>Đặt đơn</span>
                                      <ArrowUpRight className="w-3.5 h-3.5" />
                                    </Link>
                                  </div>
                                </SpotlightCard>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()
                  ) : hasSubBrands ? (
                    <div className="space-y-8 sm:space-y-10">
                      {allAvailableBrands.map((b) => {
                        const { items: brandItems } = processSectionProducts(
                          sec.products,
                          b.key
                        );
                        if (brandItems.length === 0) return null;

                        const isCodex = b.key === "codex";
                        const isClaude = b.key === "claude";
                        const isDeepSeek = b.key === "deepseek";
                        const isGrok = b.key === "grok";
                        const subtitle = isCodex
                          ? "Hạn mức Credit cấp phát tự động 24/7 cho Cursor & IDE"
                          : isClaude
                          ? "API Anthropic Claude 5.5 & 5.6 (Sonnet 5.5 & Opus 5.5) chính hãng tốc độ cao"
                          : isDeepSeek
                          ? "DeepSeek V4.1 Flash + Multi-Model Gateway qua vibi.top (Redeem CDK tức thì)"
                          : isGrok
                          ? "xAI Grok 4.3 – 4.7 & grok-build-0.1 API Key dùng ngay (Endpoint vibi.top)"
                          : "Cấp phát tự động 24/7";

                        const groupKey = `subbrand-${b.key}`;
                        const isExpanded = !!expandedMobileGroups[groupKey];
                        const remainingCount = brandItems.length - 3;

                        return (
                          <div
                            key={b.key}
                            id={groupKey}
                            className="space-y-3"
                          >
                            {/* Sub-brand Monochrome Header Bar */}
                            <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
                              <div className="flex items-center gap-2.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-foreground shrink-0" />
                                <h4 className="text-sm sm:text-base font-bold tracking-tight text-foreground flex items-center gap-2">
                                  <span>{b.name}</span>
                                  <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded border border-border bg-secondary text-muted-foreground">
                                    {b.count} dịch vụ
                                  </span>
                                </h4>
                                <span className="hidden sm:inline text-xs text-muted-foreground">
                                  / {subtitle}
                                </span>
                              </div>

                              {brandItems.length > 3 && (
                                <button
                                  type="button"
                                  onClick={() => toggleMobileGroup(groupKey)}
                                  className="md:hidden inline-flex items-center gap-1 text-xs font-medium text-foreground bg-secondary px-2.5 py-1 min-h-[44px] rounded-lg border border-border active:scale-95 transition-all"
                                >
                                  <span>{isExpanded ? "Thu gọn" : `Xem thêm (${b.count})`}</span>
                                  {isExpanded ? (
                                    <ChevronUp className="h-3 w-3" />
                                  ) : (
                                    <ChevronDown className="h-3 w-3" />
                                  )}
                                </button>
                              )}
                            </div>

                            {/* Products Grid for this Brand */}
                            <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                              {brandItems.map((item, idx) => {
                                const isHiddenOnMobile = idx >= 3 && !isExpanded;
                                return (
                                  <div
                                    key={item.type === "grouped" && item.groupedData ? `group-${item.groupKey}-${idx}` : item.singleProduct.id}
                                    className={isHiddenOnMobile ? "hidden md:block" : "block"}
                                  >
                                    {item.type === "grouped" && item.groupedData ? (
                                      <GroupedProductCard
                                        {...item.groupedData}
                                        onQuickView={handleOpenQuickView}
                                      />
                                    ) : (
                                      <ProductCard
                                        product={item.singleProduct}
                                        onQuickView={handleOpenQuickView}
                                      />
                                    )}
                                  </div>
                                );
                              })}

                              {/* 4th slot on mobile: Show "Xem thêm" card if collapsed */}
                              {brandItems.length > 3 && !isExpanded && (
                                <button
                                  type="button"
                                  onClick={() => toggleMobileGroup(groupKey)}
                                  className="md:hidden flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-border bg-card hover:bg-secondary active:scale-[0.98] transition-all text-center min-h-[190px]"
                                  aria-label={`Xem thêm ${remainingCount} gói ${b.name}`}
                                >
                                  <div className="w-10 h-10 rounded-lg border border-border bg-secondary text-foreground flex items-center justify-center mb-2">
                                    <ChevronDown className="w-5 h-5" />
                                  </div>
                                  <span className="text-xs font-bold text-foreground">
                                    +{remainingCount} gói khác
                                  </span>
                                  <span className="text-xs text-muted-foreground font-medium mt-1">
                                    Xem tất cả {b.name} →
                                  </span>
                                </button>
                              )}
                            </div>

                            {/* Expanded footer button on mobile */}
                            {brandItems.length > 3 && isExpanded && (
                              <div className="md:hidden pt-1 flex justify-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    toggleMobileGroup(groupKey);
                                    const el = document.getElementById(groupKey);
                                    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                                  }}
                                  className="w-full py-2 px-3 min-h-[44px] rounded-lg border border-border bg-card text-xs font-medium text-foreground flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                                >
                                  <span>Thu gọn danh sách {b.name}</span>
                                  <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* Dense Product Grid: Grouped Service Cards or Single Products with Mobile Collapsible */
                    (() => {
                      const sectionGroupKey = `section-${sec.id}`;
                      const isSectionExpanded = !!expandedMobileGroups[sectionGroupKey];
                      const remainingSectionCount = items.length - 3;

                      return (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                            {items.map((item, idx) => {
                              const isHiddenOnMobile = idx >= 3 && !isSectionExpanded;
                              return (
                                <div
                                  key={item.type === "grouped" && item.groupedData ? `group-${item.groupKey}-${idx}` : item.singleProduct.id}
                                  className={isHiddenOnMobile ? "hidden md:block" : "block"}
                                >
                                  {item.type === "grouped" && item.groupedData ? (
                                    <GroupedProductCard
                                      {...item.groupedData}
                                      onQuickView={handleOpenQuickView}
                                    />
                                  ) : (
                                    <ProductCard
                                      product={item.singleProduct}
                                      onQuickView={handleOpenQuickView}
                                    />
                                  )}
                                </div>
                              );
                            })}

                            {/* 4th slot on mobile: Show "Xem thêm" card if collapsed */}
                            {items.length > 3 && !isSectionExpanded && (
                              <button
                                type="button"
                                onClick={() => toggleMobileGroup(sectionGroupKey)}
                                className="md:hidden flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-border bg-card hover:bg-secondary active:scale-[0.98] transition-all text-center min-h-[190px]"
                                aria-label={`Xem thêm ${remainingSectionCount} dịch vụ ${sec.shortLabel}`}
                              >
                                <div className="w-10 h-10 rounded-lg border border-border bg-secondary text-foreground flex items-center justify-center mb-2">
                                  <ChevronDown className="w-5 h-5" />
                                </div>
                                <span className="text-xs font-bold text-foreground">
                                  +{remainingSectionCount} dịch vụ khác
                                </span>
                                <span className="text-xs text-muted-foreground font-medium mt-1">
                                  Xem tất cả {sec.shortLabel} →
                                </span>
                              </button>
                            )}
                          </div>

                          {/* Expanded footer button on mobile */}
                          {items.length > 3 && isSectionExpanded && (
                            <div className="md:hidden pt-1 flex justify-center">
                              <button
                                type="button"
                                onClick={() => {
                                  toggleMobileGroup(sectionGroupKey);
                                  const el = document.getElementById(`section-${sec.id}`);
                                  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                                }}
                                className="w-full py-2 px-3 min-h-[44px] rounded-lg border border-border bg-card text-xs font-medium text-foreground flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                              >
                                <span>Thu gọn danh sách {sec.shortLabel}</span>
                                <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )}
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        /* Polished Monochrome Empty State */
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center max-w-md mx-auto my-10">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-secondary border border-border text-muted-foreground">
            <PackageX className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-foreground">
            {selectedBrandId && selectedBrandId !== "all"
              ? `Chưa có sản phẩm ${
                  BRAND_NAVIGATOR_ITEMS.find((b) => b.id === selectedBrandId)?.name || selectedBrandId
                }`
              : "Không tìm thấy sản phẩm phù hợp"}
          </h3>
          <p className="mt-2 max-w-sm text-xs text-muted-foreground leading-relaxed">
            {selectedBrandId && selectedBrandId !== "all"
              ? `Hiện tại kho hàng đang cập nhật thêm các gói dịch vụ mới cho ${
                  BRAND_NAVIGATOR_ITEMS.find((b) => b.id === selectedBrandId)?.name || selectedBrandId
                }. Bạn có thể khám phá các dịch vụ khác đang sẵn sàng bên dưới.`
              : searchQuery
              ? `Không tìm thấy sản phẩm nào khớp với từ khóa "${searchQuery}". Vui lòng thử tìm với từ khóa khác.`
              : "Danh mục này hiện chưa có sản phẩm sẵn sàng. Đội ngũ kỹ thuật đang cập nhật thêm dịch vụ mới!"}
          </p>
          <button
            onClick={clearFilters}
            className="mt-5 inline-flex items-center gap-1.5 min-h-[44px] rounded-lg bg-foreground text-background px-5 py-2 text-xs font-semibold hover:opacity-85 transition-opacity cursor-pointer"
          >
            <span>Xem tất cả sản phẩm ({allProducts.length})</span>
          </button>
        </div>
      )}

      {/* Quick View Modal */}
      <QuickViewModal
        isOpen={isQuickViewOpen}
        product={quickViewProduct}
        onClose={handleCloseQuickView}
      />
    </div>
  );
}
