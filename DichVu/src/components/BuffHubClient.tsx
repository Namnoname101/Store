"use client";

import React, { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  UserPlus,
  Eye,
  Bookmark,
  Share2,
  ThumbsUp,
  Users,
  Sparkles,
  ShieldCheck,
  Zap,
  Globe,
  Plus,
  Minus,
  ShoppingBag,
  Loader2,
  AlertCircle,
  Check,
  Ticket,
  Tag,
  ChevronDown,
  X,
  ArrowUpRight,
  Radio,
  Smile,
  MessageCircle,
  Swords,
  Bot,
  PlaySquare,
  Flame,
  ArrowDown,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import AuthRequiredModal from "@/components/AuthRequiredModal";
import { useCart } from "@/contexts/CartContext";
import {
  formatVND,
  getSmmLinkMeta,
  getSmmUnitLabel,
  validateSmmTargetLink,
  type SmmPlatform,
} from "@/lib/product-types";
import {
  BUFF_PLATFORMS,
  getBuffServiceType,
  extractBuffServerBadges,
  getBuffPlatformForProduct,
  parseBuffDescriptionLines,
  type BuffServiceTypeKey,
} from "@/lib/smm-buff";

export interface BuffServiceItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  originalPrice: number | null;
  type: string;
  stockCount: number;
  thumbnailUrl: string | null;
  minQuantity: number | null;
  maxQuantity: number | null;
  category?: {
    name: string;
    slug: string;
  };
}

export interface BuffHubClientProps {
  products: BuffServiceItem[];
  initialPlatform?: string;
  initialProductSlug?: string;
  compact?: boolean;
}

function getServiceTypeIcon(typeKey: BuffServiceTypeKey) {
  switch (typeKey) {
    case "tim":
      return Heart;
    case "follow":
      return UserPlus;
    case "view":
      return Eye;
    case "live":
      return Radio;
    case "live_interact":
      return Flame;
    case "story":
      return PlaySquare;
    case "reaction":
      return Smile;
    case "comment":
      return MessageCircle;
    case "pk":
      return Swords;
    case "bot":
      return Bot;
    case "save":
      return Bookmark;
    case "share":
      return Share2;
    case "like":
      return ThumbsUp;
    case "page":
    case "group":
    case "member":
      return Users;
    default:
      return Sparkles;
  }
}

export default function BuffHubClient({
  products,
  initialPlatform,
  initialProductSlug,
  compact = false,
}: BuffHubClientProps) {
  const router = useRouter();
  const { addToCart } = useCart();

  // Group products by platform
  const productsByPlatform = useMemo(() => {
    const map = new Map<SmmPlatform, BuffServiceItem[]>();
    for (const p of BUFF_PLATFORMS) {
      map.set(p.id, []);
    }
    for (const item of products) {
      const platform = getBuffPlatformForProduct(item);
      if (map.has(platform)) {
        map.get(platform)!.push(item);
      }
    }
    return map;
  }, [products]);

  const initialMatch = useMemo(() => {
    if (initialProductSlug) {
      const found = products.find((p) => p.slug === initialProductSlug);
      if (found) {
        const plat = getBuffPlatformForProduct(found);
        const typeMeta = getBuffServiceType(found.title, found.slug);
        return {
          platform: plat === "other" ? "tiktok" : plat,
          typeKey: typeMeta.key,
          slug: found.slug,
        };
      }
    }

    const reqPlatform = (initialPlatform || "").toLowerCase() as SmmPlatform;
    const validPlatform =
      BUFF_PLATFORMS.find(
        (p) => p.id === reqPlatform && (productsByPlatform.get(p.id)?.length || 0) > 0
      )?.id ||
      BUFF_PLATFORMS.find((p) => (productsByPlatform.get(p.id)?.length || 0) > 0)?.id ||
      "tiktok";

    const list = productsByPlatform.get(validPlatform) || [];
    const first = list[0];
    return {
      platform: validPlatform,
      typeKey: first ? getBuffServiceType(first.title, first.slug).key : ("tim" as BuffServiceTypeKey),
      slug: first?.slug || "",
    };
  }, [initialPlatform, initialProductSlug, products, productsByPlatform]);

  const [selectedPlatform, setSelectedPlatform] = useState<Exclude<SmmPlatform, "other">>(
    initialMatch.platform as Exclude<SmmPlatform, "other">
  );
  const [selectedTypeKey, setSelectedTypeKey] = useState<BuffServiceTypeKey>(initialMatch.typeKey);
  const [selectedProductSlug, setSelectedProductSlug] = useState<string>(initialMatch.slug);

  useEffect(() => {
    setSelectedPlatform(initialMatch.platform as Exclude<SmmPlatform, "other">);
    setSelectedTypeKey(initialMatch.typeKey);
    setSelectedProductSlug(initialMatch.slug);
  }, [initialMatch]);

  const platformProducts = useMemo(
    () => productsByPlatform.get(selectedPlatform) || [],
    [productsByPlatform, selectedPlatform]
  );

  // Distinct service types available for selected platform
  const availableTypes = useMemo(() => {
    const seen = new Map<BuffServiceTypeKey, { key: BuffServiceTypeKey; label: string; count: number }>();
    for (const item of platformProducts) {
      const t = getBuffServiceType(item.title, item.slug);
      const existing = seen.get(t.key);
      if (existing) {
        existing.count += 1;
      } else {
        seen.set(t.key, { key: t.key, label: t.label, count: 1 });
      }
    }
    return Array.from(seen.values());
  }, [platformProducts]);

  // Servers matching selected type (ordered cheapest to premium)
  const matchingServers = useMemo(() => {
    const list = platformProducts.filter(
      (p) => getBuffServiceType(p.title, p.slug).key === selectedTypeKey
    );
    return (list.length > 0 ? list : platformProducts).slice().sort((a, b) => a.price - b.price);
  }, [platformProducts, selectedTypeKey]);

  const selectedProduct = useMemo(() => {
    return (
      matchingServers.find((p) => p.slug === selectedProductSlug) ||
      matchingServers[0] ||
      platformProducts[0] ||
      null
    );
  }, [matchingServers, selectedProductSlug, platformProducts]);

  const effectiveMin = Math.max(1, selectedProduct?.minQuantity || 50);
  const effectiveMax = Math.max(effectiveMin, selectedProduct?.maxQuantity || 100000);
  const unitLabel = getSmmUnitLabel(selectedProduct?.title);
  const linkMeta = getSmmLinkMeta(selectedProduct?.title, selectedProduct?.category?.slug);
  const descLines = parseBuffDescriptionLines(selectedProduct?.description);

  // Order form state
  const [targetLink, setTargetLink] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(effectiveMin);
  const [showCouponInput, setShowCouponInput] = useState<boolean>(false);
  const [couponCode, setCouponCode] = useState<string>("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    finalTotal: number;
  } | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState<boolean>(false);
  const [couponFeedback, setCouponFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cartAddedFeedback, setCartAddedFeedback] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [orderFormInView, setOrderFormInView] = useState<boolean>(false);

  // Keep quantity clamped cleanly when switching server
  useEffect(() => {
    setQuantity((prev) => {
      const nextBase = Math.max(prev || effectiveMin, effectiveMin);
      return Math.min(nextBase, effectiveMax);
    });
    setErrorMessage(null);
    setAppliedCoupon(null);
    setCouponFeedback(null);
  }, [selectedProduct?.id, effectiveMin, effectiveMax]);

  // Hide mobile quick-jump bar once the order form itself enters viewport
  useEffect(() => {
    if (compact || typeof IntersectionObserver === "undefined") return;
    const target = document.getElementById("buff-order-form");
    if (!target) return;
    const observer = new IntersectionObserver(
      ([entry]) => setOrderFormInView(entry.isIntersecting),
      { threshold: 0.15 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [compact, selectedProduct?.id]);

  const handleSelectPlatform = (platId: Exclude<SmmPlatform, "other">) => {
    setSelectedPlatform(platId);
    const items = productsByPlatform.get(platId) || [];
    if (items.length > 0) {
      const firstType = getBuffServiceType(items[0].title, items[0].slug);
      setSelectedTypeKey(firstType.key);
      const sameType = items
        .filter((p) => getBuffServiceType(p.title, p.slug).key === firstType.key)
        .sort((a, b) => a.price - b.price);
      const nextProd = sameType[0] || items[0];
      setSelectedProductSlug(nextProd.slug);
      setQuantity(Math.max(1, nextProd.minQuantity || 50));
    }
    setTargetLink("");
    setErrorMessage(null);
  };

  const handleSelectType = (typeKey: BuffServiceTypeKey) => {
    setSelectedTypeKey(typeKey);
    const sameType = platformProducts
      .filter((p) => getBuffServiceType(p.title, p.slug).key === typeKey)
      .sort((a, b) => a.price - b.price);
    if (sameType[0]) {
      setSelectedProductSlug(sameType[0].slug);
      setQuantity(Math.max(1, sameType[0].minQuantity || 50));
    }
    setErrorMessage(null);
  };

  const handleSelectServer = (product: BuffServiceItem) => {
    setSelectedProductSlug(product.slug);
    setQuantity(Math.max(1, product.minQuantity || 50));
    setErrorMessage(null);
  };

  const subtotal = (selectedProduct?.price || 0) * (quantity || 0);
  const netTotal = appliedCoupon
    ? Math.max(1000, subtotal - appliedCoupon.discountAmount)
    : subtotal;

  const quickChips = useMemo(() => {
    if (effectiveMin >= 500) {
      return [500, 1000, 2000, 5000].filter((v) => v >= effectiveMin && v <= effectiveMax);
    }
    return [100, 200, 500, 1000, 2000]
      .filter((v) => v >= effectiveMin && v <= effectiveMax)
      .slice(0, 4);
  }, [effectiveMin, effectiveMax]);

  const handleQuantityStep = (delta: number) => {
    const step = effectiveMin >= 500 ? 100 : 10;
    setQuantity((prev) => {
      const cur = typeof prev === "number" && !Number.isNaN(prev) ? prev : effectiveMin;
      const next = cur + delta * step;
      return Math.min(effectiveMax, Math.max(effectiveMin, next));
    });
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponFeedback({ type: "error", message: "Vui lòng nhập mã giảm giá." });
      return;
    }
    setIsValidatingCoupon(true);
    setCouponFeedback(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode.trim(), cartTotal: subtotal }),
      });
      const data = await res.json();
      if (data.valid) {
        setAppliedCoupon({
          code: data.code,
          discountAmount: data.discountAmount,
          finalTotal: data.finalTotal,
        });
        setCouponFeedback({
          type: "success",
          message: data.message || `Đã giảm ${formatVND(data.discountAmount)}`,
        });
      } else {
        setAppliedCoupon(null);
        setCouponFeedback({
          type: "error",
          message: data.message || "Mã giảm giá không hợp lệ.",
        });
      }
    } catch {
      setCouponFeedback({ type: "error", message: "Không thể kiểm tra mã lúc này." });
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const validateBeforeSubmit = (): string | null => {
    if (!selectedProduct) return "Vui lòng chọn server dịch vụ.";
    const linkErr = validateSmmTargetLink(
      targetLink,
      selectedProduct.title,
      selectedProduct.category?.slug
    );
    if (linkErr) return linkErr;
    if (!quantity || quantity < effectiveMin) {
      return `Số lượng tối thiểu là ${effectiveMin.toLocaleString("vi-VN")} ${unitLabel}.`;
    }
    if (quantity > effectiveMax) {
      return `Số lượng tối đa là ${effectiveMax.toLocaleString("vi-VN")} ${unitLabel}.`;
    }
    if (subtotal < 1000) {
      return "Tổng đơn tối thiểu 1.000 đ (hãy tăng số lượng lên).";
    }
    return null;
  };

  const handleAddToCart = () => {
    setErrorMessage(null);
    const err = validateBeforeSubmit();
    if (err || !selectedProduct) {
      setErrorMessage(err || "Vui lòng kiểm tra lại thông tin.");
      return;
    }
    addToCart({
      productId: selectedProduct.id,
      title: selectedProduct.title,
      slug: selectedProduct.slug,
      price: selectedProduct.price,
      originalPrice: selectedProduct.originalPrice,
      thumbnailUrl: selectedProduct.thumbnailUrl,
      quantity,
      minQuantity: effectiveMin,
      maxQuantity: effectiveMax,
      stockCount: selectedProduct.stockCount,
      fulfillmentType: selectedProduct.type || "COURSE_LINK",
      categorySlug: selectedProduct.category?.slug || "dich-vu-mxh",
      requiresLink: true,
      targetLink: targetLink.trim(),
    });
    setCartAddedFeedback(true);
    setTimeout(() => setCartAddedFeedback(false), 2400);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const err = validateBeforeSubmit();
    if (err || !selectedProduct) {
      setErrorMessage(err || "Vui lòng kiểm tra lại thông tin.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerEmail: null,
          customerNote: targetLink.trim(),
          couponCode: appliedCoupon?.code || undefined,
          items: [
            {
              productId: selectedProduct.id,
              quantity,
              targetLink: targetLink.trim(),
            },
          ],
        }),
      });

      const data = await res.json();
      if (res.status === 401 || data.requireAuth) {
        setAuthModalOpen(true);
        setIsLoading(false);
        return;
      }

      if (!res.ok || !data.success || !data.order?.orderCode) {
        throw new Error(data.error || "Không thể tạo đơn hàng. Vui lòng thử lại.");
      }

      const orderCode = data.order.orderCode;
      if (typeof window !== "undefined") {
        window.location.assign(`/checkout/${orderCode}`);
      } else {
        router.push(`/checkout/${orderCode}`);
      }
    } catch (error: any) {
      setErrorMessage(error?.message || "Đã xảy ra lỗi khi tạo đơn.");
      setIsLoading(false);
    }
  };

  if (products.length === 0) {
    return null;
  }

  const activePlatformName =
    BUFF_PLATFORMS.find((p) => p.id === selectedPlatform)?.name || "Mạng xã hội";

  return (
    <div className="space-y-6">
      {/* Platform Selector — No clipped subtitles, responsive breakpoints to avoid single-letter truncation */}
      <section aria-labelledby="buff-platform-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="buff-platform-heading" className="text-sm font-semibold text-foreground">
            Chọn Kênh Mạng Xã Hội
          </h2>
          {compact && (
            <Link
              href={`/buff?platform=${selectedPlatform}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Mở toàn trang</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {BUFF_PLATFORMS.map((plat) => {
            const list = productsByPlatform.get(plat.id) || [];
            const count = list.length;
            if (count === 0) return null;
            const typeCount = new Set(list.map((i) => getBuffServiceType(i.title, i.slug).key)).size;
            const active = selectedPlatform === plat.id;

            return (
              <button
                key={plat.id}
                type="button"
                onClick={() => handleSelectPlatform(plat.id)}
                className={`group flex flex-col justify-between gap-1.5 rounded-xl border p-3 text-left transition-all min-h-[68px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  active
                    ? "border-blue-600 dark:border-blue-500 bg-blue-600/[0.07] dark:bg-blue-500/15 ring-1 ring-blue-500/30"
                    : "border-border bg-card hover:bg-secondary/60"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-background border border-border/80">
                    <BrandLogo brandName={plat.id} size={15} />
                  </div>
                  <span className="text-sm font-bold text-foreground whitespace-nowrap">
                    {plat.name}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {typeCount} loại · {count} gói
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Interactive Configurator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Service Types + Server Comparison */}
        <div className="lg:col-span-7 space-y-5">
          {/* Service Type Selector */}
          <section aria-labelledby="buff-service-type-heading" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="buff-service-type-heading" className="text-sm font-semibold text-foreground">
                Loại dịch vụ {activePlatformName}
              </h2>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {availableTypes.length} loại · {platformProducts.length} server
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {availableTypes.map((t) => {
                const TypeIcon = getServiceTypeIcon(t.key);
                const isActive = selectedTypeKey === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => handleSelectType(t.key)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 min-h-[44px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isActive
                        ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                        : "border-border bg-card text-foreground hover:bg-secondary/80"
                    }`}
                  >
                    <TypeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.label}</span>
                    {t.count > 1 && (
                      <span
                        className={`text-[11px] font-medium ${
                          isActive ? "text-blue-100" : "text-muted-foreground"
                        }`}
                      >
                        ({t.count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Server List */}
          <section aria-labelledby="buff-server-heading" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="buff-server-heading" className="text-sm font-semibold text-foreground">
                Chọn server thực hiện
              </h2>
              <span className="text-xs text-muted-foreground">Sắp xếp theo giá từ thấp lên cao</span>
            </div>

            <div className="space-y-2">
              {matchingServers.map((srv) => {
                const isSelected = selectedProduct?.id === srv.id;
                const badges = extractBuffServerBadges(srv.title);
                const srvUnit = getSmmUnitLabel(srv.title);
                const per1k = srv.price * 1000;
                const discountPct =
                  srv.originalPrice && srv.originalPrice > srv.price
                    ? Math.round(((srv.originalPrice - srv.price) / srv.originalPrice) * 100)
                    : 0;

                const metaLine = [
                  ...badges,
                  `Min ${(srv.minQuantity || 50).toLocaleString("vi-VN")} – Max ${(srv.maxQuantity || 100000).toLocaleString("vi-VN")}`,
                ].join(" · ");

                return (
                  <div
                    key={srv.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectServer(srv)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectServer(srv);
                      }
                    }}
                    className={`rounded-xl border p-3.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isSelected
                        ? "border-blue-600 dark:border-blue-500 bg-blue-600/[0.06] dark:bg-blue-500/10 ring-1 ring-blue-500/25"
                        : "border-border bg-card hover:bg-secondary/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            isSelected
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-muted-foreground/40"
                          }`}
                        >
                          {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <h3 className="text-sm font-semibold text-foreground leading-snug">
                            {srv.title}
                          </h3>
                          <p className="text-xs text-muted-foreground leading-relaxed">{metaLine}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        <div className="flex items-baseline justify-end gap-1">
                          <span className="text-sm sm:text-base font-bold text-blue-600 dark:text-blue-400 font-mono">
                            {formatVND(srv.price)}
                          </span>
                          <span className="text-xs text-muted-foreground">/{srvUnit}</span>
                        </div>
                        <div className="text-xs text-muted-foreground font-mono">
                          {formatVND(per1k)} / 1k
                        </div>
                        {discountPct > 0 && (
                          <span className="inline-block rounded-md border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                            -{discountPct}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Server Technical Details */}
            {selectedProduct && (
              <div className="rounded-xl border border-border bg-secondary/40 p-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-foreground">
                    Lưu ý vận hành server đang chọn
                  </span>
                  <Link
                    href={`/products/${selectedProduct.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Trang chi tiết</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
                <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
                  {descLines.map((line, i) => (
                    <li key={i}>• {line}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Live Order Form */}
        <div className="lg:col-span-5" id="buff-order-form">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:sticky lg:top-20">
            <div className="flex items-start gap-3 pb-4 mb-4 border-b border-border">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary border border-border mt-0.5">
                <BrandLogo brandName={selectedPlatform} size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-xs font-medium text-muted-foreground block">
                  Thông tin đơn hàng
                </span>
                <h3 className="text-sm font-bold text-foreground leading-snug line-clamp-2">
                  {selectedProduct?.title}
                </h3>
              </div>
            </div>

            <form onSubmit={handleCheckout} className="space-y-4">
              {/* Target Link Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="buff-target-link"
                  className="text-xs font-semibold text-foreground flex items-center gap-1.5"
                >
                  <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                  <span>{linkMeta.label}</span>
                </label>
                <input
                  id="buff-target-link"
                  type="url"
                  value={targetLink}
                  onChange={(e) => {
                    setTargetLink(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={linkMeta.placeholder}
                  className="w-full min-h-[44px] rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  Mở chế độ Công khai (Public) trước khi thanh toán.
                </p>
              </div>

              {/* Quantity Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="buff-quantity"
                    className="text-xs font-semibold text-foreground"
                  >
                    Số lượng ({unitLabel})
                  </label>
                  <span className="text-xs font-mono text-muted-foreground">
                    Min {effectiveMin.toLocaleString("vi-VN")} · Max{" "}
                    {effectiveMax.toLocaleString("vi-VN")}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuantityStep(-1)}
                    disabled={isLoading || quantity <= effectiveMin}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-secondary text-foreground hover:bg-secondary/80 disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    aria-label="Giảm số lượng"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    id="buff-quantity"
                    type="number"
                    min={effectiveMin}
                    max={effectiveMax}
                    value={quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setQuantity(Number.isNaN(val) ? effectiveMin : val);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-input bg-background px-3 text-center text-sm font-bold font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => handleQuantityStep(1)}
                    disabled={isLoading || quantity >= effectiveMax}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-secondary text-foreground hover:bg-secondary/80 disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    aria-label="Tăng số lượng"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Quick preset quantity chips with mobile >= 44px touch targets */}
                <div className="flex flex-wrap gap-2">
                  {quickChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setQuantity(chip)}
                      className={`min-h-[44px] sm:min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        quantity === chip
                          ? "border-blue-600 bg-blue-600/12 text-blue-600 dark:text-blue-400"
                          : "border-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      +{chip.toLocaleString("vi-VN")}
                    </button>
                  ))}
                </div>
              </div>

              {/* Coupon Accordion */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowCouponInput((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer min-h-[36px]"
                >
                  <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{appliedCoupon ? `Đã áp mã ${appliedCoupon.code}` : "Nhập mã giảm giá / CTV (-5%)"}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 transition-transform ${showCouponInput ? "rotate-180" : ""}`}
                  />
                </button>

                {showCouponInput && (
                  <div className="mt-2 space-y-2 rounded-xl border border-border bg-background p-2.5">
                    {!appliedCoupon ? (
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Tag className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                          <input
                            type="text"
                            value={couponCode}
                            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                            placeholder="NHẬP MÃ..."
                            aria-label="Mã giảm giá hoặc CTV"
                            className="w-full min-h-[40px] rounded-lg border border-input bg-card pl-8 pr-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          disabled={isValidatingCoupon}
                          className="min-h-[40px] rounded-lg bg-secondary px-3.5 text-xs font-semibold text-foreground hover:bg-secondary/80 cursor-pointer whitespace-nowrap"
                        >
                          {isValidatingCoupon ? "..." : "Áp dụng"}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          Mã {appliedCoupon.code} (-{formatVND(appliedCoupon.discountAmount)})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedCoupon(null);
                            setCouponCode("");
                            setCouponFeedback(null);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-rose-500 cursor-pointer"
                          aria-label="Xóa mã giảm giá"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                    {couponFeedback && (
                      <p
                        className={`text-xs font-medium ${
                          couponFeedback.type === "success"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {couponFeedback.message}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Price Summary Card */}
              <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Đơn giá server</span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatVND(selectedProduct?.price || 0)} / {unitLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Số lượng</span>
                  <span className="font-mono font-semibold text-foreground">
                    {quantity.toLocaleString("vi-VN")} {unitLabel}
                  </span>
                </div>
                {appliedCoupon && (
                  <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400">
                    <span>Giảm giá ({appliedCoupon.code})</span>
                    <span className="font-mono font-semibold">
                      -{formatVND(appliedCoupon.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="pt-2 mt-1 border-t border-border flex items-baseline justify-between">
                  <span className="text-xs font-bold text-foreground">Tổng thanh toán</span>
                  <span className="text-xl font-bold text-blue-600 dark:text-blue-400 font-mono">
                    {formatVND(netTotal)}
                  </span>
                </div>
              </div>

              {/* Error Alert */}
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Action Buttons — Single line, unified Royal Blue primary button */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isLoading}
                  className="sm:shrink-0 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-3 text-xs sm:text-sm font-semibold text-foreground hover:bg-secondary/80 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {cartAddedFeedback ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                      <span>Đã thêm giỏ</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      <span>Thêm giỏ</span>
                    </>
                  )}
                </button>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Đang lên đơn...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>Đặt chạy ngay • {formatVND(netTotal)}</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Footer Guarantees */}
            <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                VietQR &amp; Ví 5 giây
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                Tiến độ realtime
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Quick-Jump Bar to Order Panel (sits cleanly above MobileBottomDock when scrolled above the order form) */}
      {!compact && selectedProduct && !orderFormInView && (
        <div className="fixed bottom-16 inset-x-0 z-30 lg:hidden border-t border-border bg-card/95 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-muted-foreground truncate">
              {selectedProduct.title}
            </div>
            <div className="text-sm font-bold text-blue-600 dark:text-blue-400 font-mono">
              {formatVND(netTotal)} ({quantity.toLocaleString("vi-VN")} {unitLabel})
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById("buff-order-form");
              if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 text-xs font-bold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Đặt đơn</span>
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <AuthRequiredModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        callbackUrl={
          selectedProduct
            ? `/buff?platform=${selectedPlatform}&slug=${selectedProduct.slug}`
            : `/buff?platform=${selectedPlatform}`
        }
      />
    </div>
  );
}
