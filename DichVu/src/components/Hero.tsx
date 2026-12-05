"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Search, ArrowDownRight, ArrowUpRight, LayoutGrid } from "lucide-react";
import { AI_FRONTIER_MODELS } from "@/lib/constants/ai-models";
import { useSidebar } from "@/contexts/SidebarContext";
import BrandLogo from "@/components/BrandLogo";
import HeroMotionReel from "@/components/HeroMotionReel";
import KineticFieldCanvas from "@/components/motion/KineticFieldCanvas";
import { EASE_EXPO, TextMaskLine } from "@/components/motion/MotionPrimitives";

interface HeroProps {
  initialSearch?: string;
  totalProductsCount?: number;
}

const FEATURED_SHORTCUTS = [
  { label: "Claude 5.5", href: "/brand/claude", brand: "claude" },
  { label: "Codex GPT-6", href: "/brand/codex", brand: "openai" },
  { label: "Gemini 4", href: "/brand/gemini", brand: "gemini" },
  { label: "Locket Gold", href: "/brand/locket", brand: "locket" },
  { label: "CapCut Pro", href: "/brand/capcut", brand: "capcut" },
  { label: "Canva Pro", href: "/brand/canva", brand: "canva" },
];

export default function Hero({ initialSearch = "", totalProductsCount }: HeroProps) {
  const [query, setQuery] = useState(initialSearch);
  const router = useRouter();
  const { setCollapsed, setMobileOpen } = useSidebar();

  const handleOpenDirectory = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setCollapsed(false);
    } else {
      setMobileOpen(true);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/?search=${encodeURIComponent(trimmed)}#catalog`);
    } else {
      const el = document.getElementById("catalog");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section
      data-frontier-model={AI_FRONTIER_MODELS.gemini.defaultModelId}
      className="relative overflow-hidden border-b border-border"
    >
      {/* Interactive 60FPS Monochrome Optical Dot-Field Canvas */}
      <KineticFieldCanvas className="absolute inset-0 w-full h-[640px] sm:h-[720px] opacity-90" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 lg:pt-20 pb-14 sm:pb-20">
        {/* Top Monumental Editorial Composition */}
        <div className="max-w-4xl mx-auto text-center flex flex-col items-center">
          {/* Minimal Swiss Eyebrow Hairline */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_EXPO }}
            className="inline-flex items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-6 sm:mb-8"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
            <span>Kho DEE</span>
            <span className="text-border">/</span>
            <span>Bàn giao tự động 24/7</span>
            {typeof totalProductsCount === "number" && totalProductsCount >= 10 && (
              <>
                <span className="hidden sm:inline text-border">/</span>
                <span className="hidden sm:inline text-foreground">
                  {totalProductsCount}+ dịch vụ
                </span>
              </>
            )}
          </motion.div>

          {/* Sculptural Architectural Display Headline */}
          <h1 className="font-display text-[clamp(2.5rem,6.6vw,5.25rem)] font-extrabold tracking-[-0.045em] text-foreground leading-[0.98]">
            <TextMaskLine delay={0.04}>Tài Nguyên AI</TextMaskLine>
            <TextMaskLine delay={0.14} className="text-foreground/55">
              &amp; Bản Quyền Số.
            </TextMaskLine>
          </h1>

          {/* Crisp Balanced Description (Strict Frontier AI Models SSOT) */}
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.22, ease: EASE_EXPO }}
            className="mt-6 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed text-balance"
          >
            Hạ tầng API{" "}
            <span className="text-foreground font-medium">Claude 5.5/5.6</span>,{" "}
            <span className="text-foreground font-medium">OpenAI GPT-6</span>,{" "}
            <span className="text-foreground font-medium">Gemini 4 Argon</span>, bản quyền ứng dụng chính chủ &amp; Buff MXH — thanh toán VietQR, mở khóa tức thì.
          </motion.p>

          {/* Minimalist Monochrome Command Search Bar */}
          <motion.form
            action="/#catalog"
            method="GET"
            onSubmit={handleSearchSubmit}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.28, ease: EASE_EXPO }}
            className="mt-8 sm:mt-10 w-full max-w-xl"
          >
            <div className="relative flex items-center rounded-xl border border-border bg-card/90 backdrop-blur-md surface-specular transition-colors focus-within:border-foreground/60">
              <Search
                aria-hidden="true"
                className="absolute left-4 h-4 w-4 text-muted-foreground pointer-events-none"
              />
              <input
                type="text"
                name="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm API Claude, Codex, Gemini 4, Locket Gold, CapCut..."
                className="w-full min-h-[50px] bg-transparent py-3 pl-11 pr-28 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="submit"
                className="absolute right-1.5 min-h-[44px] sm:min-h-[38px] rounded-lg bg-foreground text-background hover:opacity-85 px-4 py-1.5 text-xs font-semibold transition-opacity active:scale-[0.98] flex items-center justify-center cursor-pointer focus-visible:ring-2 focus-visible:ring-ring"
              >
                Tìm kiếm
              </button>
            </div>
          </motion.form>

          {/* Monochrome Quick Directory Strip (Immediate Above-the-Fold Discovery) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.32, ease: EASE_EXPO }}
            className="mt-5 flex flex-wrap items-center justify-center gap-2 max-w-3xl"
          >
            {FEATURED_SHORTCUTS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-border bg-card/80 hover:bg-secondary hover:border-foreground/40 text-xs font-medium text-foreground transition-colors"
              >
                <BrandLogo brandName={item.brand} size={14} className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            ))}
            <button
              type="button"
              onClick={handleOpenDirectory}
              className="lg:hidden inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-foreground/30 bg-secondary/80 hover:bg-foreground hover:text-background text-xs font-semibold text-foreground transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>Tất cả 25+ danh mục</span>
            </button>
          </motion.div>

          {/* Primary Actions & Direct Links (Strictly Monochrome) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.36, ease: EASE_EXPO }}
            className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-[13px]"
          >
            <a
              href="#catalog"
              className="min-h-[44px] inline-flex items-center gap-1.5 font-semibold text-foreground hover:opacity-75 transition-opacity"
            >
              <span>Khám phá kho hàng</span>
              <ArrowDownRight className="w-3.5 h-3.5" />
            </a>
            <Link
              href="/preview/guide"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Xem trước bàn giao</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/check-usage"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Check Quota Key</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/buff"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Buff MXH 6 Kênh</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </motion.div>
        </div>

        {/* 4-Column Architectural Spec Ledger */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.4, ease: EASE_EXPO }}
          className="mt-10 sm:mt-14 border-y border-border grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-border"
        >
          {[
            { label: "BÀN GIAO", value: "< 30 Giây Tự Động" },
            { label: "ĐỐI SOÁT", value: "VietQR NAPAS 24/7" },
            { label: "CAM KẾT", value: "Bảo Hành 1 Đổi 1" },
            { label: "BẢO MẬT KHO", value: "Atomic Lock Chống Trùng" },
          ].map((spec) => (
            <div key={spec.label} className="px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                {spec.label}
              </div>
              <div className="mt-1 text-xs sm:text-[13px] font-semibold text-foreground">
                {spec.value}
              </div>
            </div>
          ))}
        </motion.div>

        {/* Full-Width Scroll-Driven Widescreen Product Showreel */}
        <div className="mt-10 sm:mt-14">
          <HeroMotionReel />
        </div>
      </div>
    </section>
  );
}
