"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useSidebar } from "@/contexts/SidebarContext";
import BrandMark from "@/components/BrandMark";
import BrandLogo from "@/components/BrandLogo";
import { EASE_EXPO, SpotlightCard } from "@/components/motion/MotionPrimitives";
import {
  Sparkles,
  ChevronDown,
  ChevronRight,
  Search,
  ShieldCheck,
  Send,
  PanelLeftClose,
  X,
  LogIn,
  Wallet,
  Compass,
  Coins,
  BookOpen,
  Terminal,
  Activity,
  Database,
  Share2,
  ArrowUpRight,
} from "lucide-react";

interface UserProfile {
  id: string;
  username: string;
  balance: number;
  role?: string;
  isAffiliate?: boolean;
}

const AI_MODEL_TILES = [
  { href: "/brand/claude", label: "Claude 5.5/5.6", tag: "OPUS API", brand: "claude", keywords: "claude anthropic opus sonnet api" },
  { href: "/brand/gemini", label: "Gemini 4 Argon", tag: "PRO 5TB", brand: "gemini", keywords: "gemini google argon pro 5tb" },
  { href: "/brand/grok", label: "Grok & Cursor", tag: "DEV IDE", brand: "grok", keywords: "grok xai cursor ide code" },
  { href: "/brand/deepseek", label: "DeepSeek V4", tag: "GATEWAY", brand: "deepseek", keywords: "deepseek v4 api r1" },
  { href: "/brand/elevenlabs", label: "ElevenLabs", tag: "VOICE AI", brand: "elevenlabs", keywords: "elevenlabs voice tts giong" },
  { href: "/brand/muse", label: "MUSE AI", tag: "CREATIVE", brand: "muse", keywords: "muse ai" },
  { href: "/brand/minimax", label: "MiniMax", tag: "SPEECH", brand: "minimax", keywords: "minimax speech audio" },
  { href: "/brand/higgsfield", label: "Higgsfield", tag: "VIDEO AI", brand: "higgsfield", keywords: "higgsfield video ai" },
];

const APP_LICENSE_TILES = [
  { href: "/brand/locket", short: "Locket", full: "Locket Gold · Kích hoạt iOS DNS", brand: "locket", keywords: "locket gold ios dns" },
  { href: "/brand/youtube", short: "YouTube", full: "YouTube Premium · Gia hạn 24/7", brand: "youtube", keywords: "youtube premium family" },
  { href: "/brand/netflix", short: "Netflix", full: "Netflix Premium 4K HDR", brand: "netflix", keywords: "netflix 4k phim" },
  { href: "/brand/canva", short: "Canva", full: "Canva Pro · Thiết kế chính chủ", brand: "canva", keywords: "canva pro thiet ke" },
  { href: "/brand/capcut", short: "CapCut", full: "CapCut Pro · Dựng video VIP", brand: "capcut", keywords: "capcut pro edit video" },
  { href: "/brand/wink", short: "Wink", full: "Wink VIP+ · Làm nét video AI", brand: "wink", keywords: "wink vip video" },
  { href: "/brand/meitu", short: "Meitu", full: "Meitu VIP · Chỉnh ảnh Pro", brand: "meitu", keywords: "meitu vip anh" },
  { href: "/brand/adobe", short: "Adobe", full: "Adobe Creative Cloud Full App", brand: "adobe", keywords: "adobe photoshop premiere" },
  { href: "/brand/figma", short: "Figma", full: "Figma Pro · Bản quyền 2 năm", brand: "figma", keywords: "figma pro edu ui ux" },
  { href: "/brand/duolingo", short: "Duolingo", full: "Duolingo Super · Học ngoại ngữ", brand: "duolingo", keywords: "duolingo super hoc" },
  { href: "/brand/office", short: "Office 365", full: "Microsoft 365 · 5 thiết bị", brand: "microsoft", keywords: "microsoft 365 office" },
  { href: "/brand/windows", short: "Windows", full: "Windows 10/11 Pro · Key bản quyền", brand: "windows", keywords: "windows 10 11 key" },
  { href: "/brand/zoom", short: "Zoom", full: "Zoom Pro · Phòng họp 100 người", brand: "zoom", keywords: "zoom pro hop" },
  { href: "/brand/grammarly", short: "Grammarly", full: "Grammarly AI Pro · Soát lỗi viết", brand: "grammarly", keywords: "grammarly ai pro" },
  { href: "/brand/ilovepdf", short: "iLovePDF", full: "iLovePDF Premium · Xử lý PDF", brand: "ilovepdf", keywords: "ilovepdf premium pdf" },
];

export default function AppSidebar() {
  const { isCollapsed, isMobileOpen, setCollapsed, setMobileOpen } = useSidebar();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [filterQuery, setFilterQuery] = useState("");
  const [hoveredApp, setHoveredApp] = useState<string | null>(null);
  const [openTrees, setOpenTrees] = useState<{
    quota: boolean;
    devGuides: boolean;
  }>({
    quota: false,
    devGuides: false,
  });
  const pathname = usePathname();
  const router = useRouter();

  // Fetch live authentication session (Hooks called unconditionally before early return)
  useEffect(() => {
    const fetchUser = () => {
      fetch("/api/auth/me")
        .then((res) => res.json())
        .then((data) => {
          if (data?.authenticated && data?.user) {
            setUser(data.user);
          } else {
            setUser(null);
          }
        })
        .catch(() => setUser(null));
    };

    fetchUser();
    window.addEventListener("auth-change", fetchUser);
    return () => window.removeEventListener("auth-change", fetchUser);
  }, []);

  const normalizedFilter = filterQuery.trim().toLowerCase();

  const visibleAiTiles = useMemo(() => {
    if (!normalizedFilter) return AI_MODEL_TILES;
    return AI_MODEL_TILES.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedFilter) ||
        item.tag.toLowerCase().includes(normalizedFilter) ||
        item.keywords.includes(normalizedFilter)
    );
  }, [normalizedFilter]);

  const visibleAppTiles = useMemo(() => {
    if (!normalizedFilter) return APP_LICENSE_TILES;
    return APP_LICENSE_TILES.filter(
      (item) =>
        item.short.toLowerCase().includes(normalizedFilter) ||
        item.full.toLowerCase().includes(normalizedFilter) ||
        item.keywords.includes(normalizedFilter)
    );
  }, [normalizedFilter]);

  const showOpenAiCard =
    !normalizedFilter ||
    "chatgpt openai codex gpt-6 o3 tai khoan".includes(normalizedFilter) ||
    normalizedFilter.includes("gpt") ||
    normalizedFilter.includes("codex") ||
    normalizedFilter.includes("openai");

  // Hide sidebar entirely on admin routes
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const closeMobile = () => {
    setMobileOpen(false);
  };

  const toggleTree = (key: "quota" | "devGuides") => {
    setOpenTrees((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleNavClick = (url: string) => {
    // Keep desktop Launchpad Dock open while browsing across brands; close mobile drawer on tap
    setMobileOpen(false);
    router.push(url);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-card/95 backdrop-blur-2xl text-foreground select-none overflow-hidden border-r border-border">
      {/* 1. Monolith Launchpad Header */}
      <div className="px-3.5 pt-3.5 pb-3 border-b border-border shrink-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            onClick={closeMobile}
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <BrandMark size={28} className="shrink-0" />
            <div className="flex flex-col leading-none">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display font-extrabold text-[15px] tracking-tight text-foreground">
                  Kho DEE
                </span>
              </div>
              <span className="text-[9.5px] font-mono text-muted-foreground mt-0.5 tracking-wider">
                AI API &amp; BẢN QUYỀN SỐ
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Thu gọn thanh danh mục (Ctrl+B)"
              aria-label="Thu gọn thanh danh mục"
              className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg border border-transparent hover:border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={closeMobile}
              title="Đóng danh mục"
              aria-label="Đóng danh mục"
              className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg border border-transparent hover:border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Built-in Instant Dock Filter */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Lọc nhanh Claude, CapCut, Locket..."
            aria-label="Lọc nhanh danh mục thương hiệu"
            className="w-full h-9 rounded-lg border border-border bg-background pl-8.5 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/50 focus:outline-none transition-colors"
            style={{ paddingLeft: "2rem" }}
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery("")}
              aria-label="Xóa bộ lọc"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-5 w-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Scrollable Creative Launchpad Body */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-5 text-xs">
        {/* SECTION 01: Core Architectural Action Strip */}
        {!normalizedFilter && (
          <div>
            <div className="flex items-center justify-between px-1 mb-2 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
              <span>01 // Khám phá &amp; Mua sắm</span>
            </div>
            <div className="rounded-xl border border-border bg-background divide-y divide-border overflow-hidden">
              <Link
                href="/"
                onClick={() => handleNavClick("/")}
                className={`group flex items-center justify-between px-3 py-2.5 transition-colors ${
                  pathname === "/"
                    ? "bg-foreground text-background font-semibold"
                    : "text-foreground hover:bg-secondary/70"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Compass className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span>Tất cả sản phẩm</span>
                </div>
                <span
                  className={`text-[10px] font-mono ${
                    pathname === "/" ? "text-background/75" : "text-muted-foreground"
                  }`}
                >
                  LIVE
                </span>
              </Link>

              <Link
                href="/buff"
                onClick={() => handleNavClick("/buff")}
                className={`group flex items-center justify-between px-3 py-2.5 transition-colors ${
                  pathname === "/buff"
                    ? "bg-foreground text-background font-semibold"
                    : "text-foreground hover:bg-secondary/70"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Share2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span>Trung tâm Buff MXH</span>
                </div>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                    pathname === "/buff"
                      ? "border-background/25 bg-background/15 text-background"
                      : "border-border bg-secondary text-muted-foreground"
                  }`}
                >
                  6 Kênh
                </span>
              </Link>

              <Link
                href={user?.isAffiliate ? "/dashboard/affiliate" : "/ctv"}
                onClick={() =>
                  handleNavClick(user?.isAffiliate ? "/dashboard/affiliate" : "/ctv")
                }
                className={`group flex items-center justify-between px-3 py-2.5 transition-colors ${
                  pathname?.startsWith("/ctv") || pathname?.startsWith("/dashboard/affiliate")
                    ? "bg-foreground text-background font-semibold"
                    : "text-foreground hover:bg-secondary/70"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Coins className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span>Cộng Tác Viên</span>
                </div>
                <span
                  className={`text-[10px] font-mono ${
                    pathname?.startsWith("/ctv") || pathname?.startsWith("/dashboard/affiliate")
                      ? "text-background/80"
                      : "text-muted-foreground"
                  }`}
                >
                  8–20%
                </span>
              </Link>
            </div>
          </div>
        )}

        {/* SECTION 02: Studio Free Tool Feature Card */}
        {!normalizedFilter && (
          <div className="space-y-2">
            <div className="px-1 mb-2 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
              02 // Công cụ miễn phí
            </div>
            <Link
              href="/tools"
              onClick={() => handleNavClick("/tools")}
              className={`group block rounded-xl border p-3 transition-all atelier-dots ${
                pathname === "/tools" ||
                pathname.startsWith("/tools/kho-prompt") ||
                pathname.startsWith("/tools/cuu-deadline") ||
                pathname.startsWith("/tools/tien-ich") ||
                pathname.startsWith("/tools/templates")
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background hover:border-foreground/45"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-display font-bold text-xs">Trạm Công Cụ Sinh Viên</span>
                </div>
                <span
                  className={`text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded border ${
                    pathname === "/tools" ||
                    pathname.startsWith("/tools/kho-prompt") ||
                    pathname.startsWith("/tools/cuu-deadline") ||
                    pathname.startsWith("/tools/tien-ich") ||
                    pathname.startsWith("/tools/templates")
                      ? "border-background/25 bg-background/15"
                      : "border-border bg-secondary text-muted-foreground"
                  }`}
                >
                  FREE
                </span>
              </div>
              <div
                className={`mt-1.5 flex items-center justify-between text-[11px] ${
                  pathname === "/tools" ||
                  pathname.startsWith("/tools/kho-prompt") ||
                  pathname.startsWith("/tools/cuu-deadline") ||
                  pathname.startsWith("/tools/tien-ich") ||
                  pathname.startsWith("/tools/templates")
                    ? "text-background/75"
                    : "text-muted-foreground"
                }`}
              >
                <span>AI→Word • APA 7 • Bìa • Prompt • PDF</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
            <Link
              href="/tools/prompt-master"
              onClick={() => handleNavClick("/tools/prompt-master")}
              className={`group block rounded-xl border p-2.5 transition-all ${
                pathname === "/tools/prompt-master"
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background hover:border-foreground/45"
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold">Prompt AI Master Studio</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          </div>
        )}

        {/* SECTION 03: Frontier AI Hardware Keycap Grid */}
        {(showOpenAiCard || visibleAiTiles.length > 0) && (
          <div>
            <div className="flex items-center justify-between px-1 mb-2 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
              <span>03 // Mô hình AI &amp; Dev API</span>
              <span>{visibleAiTiles.length + (showOpenAiCard ? 2 : 0)}</span>
            </div>

            <div className="space-y-2">
              {/* OpenAI Split Capsule (1-Click ChatGPT Account | Codex API) */}
              {showOpenAiCard && (
                <div className="rounded-xl border border-border bg-background overflow-hidden">
                  <div className="px-3 py-2 border-b border-border flex items-center justify-between bg-secondary/35">
                    <div className="flex items-center gap-2">
                      <BrandLogo brandName="openai" size={14} className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-[11px] font-semibold text-foreground">
                        OpenAI Ecosystem
                      </span>
                    </div>
                    <span className="text-[9.5px] font-mono text-muted-foreground">GPT-6 / o3</span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-border">
                    <Link
                      href="/brand/chatgpt?type=account"
                      onClick={() => handleNavClick("/brand/chatgpt?type=account")}
                      className={`px-2.5 py-2.5 text-center transition-colors ${
                        pathname === "/brand/chatgpt"
                          ? "bg-foreground text-background font-semibold"
                          : "hover:bg-secondary/70 text-foreground"
                      }`}
                    >
                      <div className="text-[11px] font-semibold">ChatGPT</div>
                      <div
                        className={`text-[9.5px] font-mono mt-0.5 ${
                          pathname === "/brand/chatgpt" ? "text-background/70" : "text-muted-foreground"
                        }`}
                      >
                        Tài khoản
                      </div>
                    </Link>
                    <Link
                      href="/brand/codex"
                      onClick={() => handleNavClick("/brand/codex")}
                      className={`px-2.5 py-2.5 text-center transition-colors ${
                        pathname === "/brand/codex"
                          ? "bg-foreground text-background font-semibold"
                          : "hover:bg-secondary/70 text-foreground"
                      }`}
                    >
                      <div className="text-[11px] font-semibold">Codex API</div>
                      <div
                        className={`text-[9.5px] font-mono mt-0.5 ${
                          pathname === "/brand/codex" ? "text-background/70" : "text-muted-foreground"
                        }`}
                      >
                        Key &amp; Credit
                      </div>
                    </Link>
                  </div>
                  <Link
                    href="/codex"
                    onClick={() => handleNavClick("/codex")}
                    className={`flex items-center justify-center gap-1.5 border-t border-border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      pathname === "/codex"
                        ? "bg-foreground text-background"
                        : "bg-secondary/35 text-foreground hover:bg-secondary/80"
                    }`}
                  >
                    <Terminal className="w-3 h-3 shrink-0" />
                    <span>Đã có Key? Nạp Credit (/codex)</span>
                  </Link>
                </div>
              )}

              {/* 2-Column Tactile AI Keycap Tiles */}
              {visibleAiTiles.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5">
                  {visibleAiTiles.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <SpotlightCard key={item.href} className="rounded-xl">
                        <Link
                          href={item.href}
                          onClick={() => handleNavClick(item.href)}
                          className={`group flex flex-col justify-between gap-2.5 p-2.5 rounded-xl border transition-all h-full ${
                            active
                              ? "border-foreground bg-foreground text-background"
                              : "border-border bg-background hover:border-foreground/45 text-foreground"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span
                              className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 ${
                                active
                                  ? "border-background/20 bg-background/10"
                                  : "border-border bg-secondary/60"
                              }`}
                            >
                              <BrandLogo brandName={item.brand} size={15} className="w-[15px] h-[15px]" />
                            </span>
                            <ArrowUpRight
                              className={`w-3 h-3 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                                active ? "opacity-80" : "opacity-35 group-hover:opacity-90"
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-semibold truncate leading-tight">
                              {item.label}
                            </div>
                            <div
                              className={`text-[9px] font-mono tracking-wider mt-0.5 truncate ${
                                active ? "text-background/70" : "text-muted-foreground"
                              }`}
                            >
                              {item.tag}
                            </div>
                          </div>
                        </Link>
                      </SpotlightCard>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION 04: 3-Column Monochrome App Launchpad Matrix with Live Hover Readout */}
        {visibleAppTiles.length > 0 && (
          <div>
            <div className="flex items-center justify-between gap-2 px-1 mb-2 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
              <span className="shrink-0">04 // Ứng dụng Bản quyền</span>
              <span className="truncate text-right text-foreground/80 normal-case tracking-normal font-sans text-[10.5px]">
                {hoveredApp || `${visibleAppTiles.length} app`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {visibleAppTiles.map((app) => {
                const active = pathname === app.href;
                return (
                  <Link
                    key={app.href}
                    href={app.href}
                    onClick={() => handleNavClick(app.href)}
                    onMouseEnter={() => setHoveredApp(app.full)}
                    onMouseLeave={() => setHoveredApp(null)}
                    title={app.full}
                    className={`group flex flex-col items-center justify-center gap-1.5 px-1.5 py-2.5 rounded-xl border text-center transition-all hover:-translate-y-0.5 ${
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-background hover:border-foreground/45 text-foreground"
                    }`}
                  >
                    <BrandLogo
                      brandName={app.brand}
                      size={18}
                      className="w-[18px] h-[18px] shrink-0 transition-transform group-hover:scale-110"
                    />
                    <span className="text-[10.5px] font-medium leading-none truncate w-full">
                      {app.short}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty Filter State */}
        {normalizedFilter && !showOpenAiCard && visibleAiTiles.length === 0 && visibleAppTiles.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center space-y-2">
            <div className="text-xs font-semibold text-foreground">
              Không khớp thương hiệu &ldquo;{filterQuery}&rdquo;
            </div>
            <button
              type="button"
              onClick={() => {
                const q = filterQuery.trim();
                setFilterQuery("");
                handleNavClick(`/?search=${encodeURIComponent(q)}#catalog`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-foreground text-background text-[11px] font-semibold hover:opacity-85 transition-opacity cursor-pointer"
            >
              <span>Tìm trong kho hàng</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* SECTION 05: Support, Lookup & Dev Docs */}
        {!normalizedFilter && (
          <div>
            <div className="px-1 mb-2 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
              05 // Hỗ trợ &amp; Tra cứu
            </div>
            <div className="rounded-xl border border-border bg-background divide-y divide-border overflow-hidden">
              <Link
                href="/lookup"
                onClick={() => handleNavClick("/lookup")}
                className={`flex items-center justify-between px-3 py-2.5 transition-colors ${
                  pathname === "/lookup"
                    ? "bg-foreground text-background font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span>Tra cứu đơn hàng</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 opacity-50" />
              </Link>

              {/* Collapsible: Quota */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleTree("quota")}
                  className={`w-full flex items-center justify-between px-3 py-2.5 transition-colors cursor-pointer ${
                    pathname === "/check-usage" || pathname === "/developer/usage"
                      ? "text-foreground font-semibold bg-secondary/70"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Activity className="w-3.5 h-3.5 shrink-0" />
                    <span>Check Quota API Key</span>
                  </div>
                  {openTrees.quota ||
                  pathname === "/check-usage" ||
                  pathname === "/developer/usage" ? (
                    <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  )}
                </button>

                {(openTrees.quota ||
                  pathname === "/check-usage" ||
                  pathname === "/developer/usage") && (
                  <div className="border-t border-border bg-secondary/25 px-3 py-1.5 space-y-0.5">
                    <Link
                      href="/check-usage"
                      onClick={() => handleNavClick("/check-usage")}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] transition-colors ${
                        pathname === "/check-usage"
                          ? "bg-foreground text-background font-semibold"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <Activity className="w-3 h-3 shrink-0" />
                      <span>Claude / Cursor</span>
                    </Link>
                    <Link
                      href="/developer/usage"
                      onClick={() => handleNavClick("/developer/usage")}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] transition-colors ${
                        pathname === "/developer/usage"
                          ? "bg-foreground text-background font-semibold"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <Database className="w-3 h-3 shrink-0" />
                      <span>Codex &amp; Logs</span>
                    </Link>
                  </div>
                )}
              </div>

              {/* Collapsible: Dev Setup Guides */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleTree("devGuides")}
                  className={`w-full flex items-center justify-between px-3 py-2.5 transition-colors cursor-pointer ${
                    pathname?.startsWith("/huong-dan/")
                      ? "text-foreground font-semibold bg-secondary/70"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>Hướng dẫn cài đặt AI</span>
                  </div>
                  {openTrees.devGuides || pathname?.startsWith("/huong-dan/") ? (
                    <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  )}
                </button>

                {(openTrees.devGuides || pathname?.startsWith("/huong-dan/") || pathname === "/codex") && (
                  <div className="border-t border-border bg-secondary/25 px-3 py-1.5 space-y-0.5">
                    <Link
                      href="/codex"
                      onClick={() => handleNavClick("/codex")}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] transition-colors ${
                        pathname === "/codex"
                          ? "bg-foreground text-background font-semibold"
                          : "text-foreground/90 hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <Terminal className="w-3 h-3 shrink-0" />
                      <span>Nạp Credit API Codex</span>
                    </Link>
                    <Link
                      href="/huong-dan/api-claude"
                      onClick={() => handleNavClick("/huong-dan/api-claude")}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] transition-colors ${
                        pathname === "/huong-dan/api-claude"
                          ? "bg-foreground text-background font-semibold"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <BookOpen className="w-3 h-3 shrink-0" />
                      <span>Cấu hình API Claude</span>
                    </Link>
                    <Link
                      href="/huong-dan/codex"
                      onClick={() => handleNavClick("/huong-dan/codex")}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] transition-colors ${
                        pathname === "/huong-dan/codex"
                          ? "bg-foreground text-background font-semibold"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <Terminal className="w-3 h-3 shrink-0" />
                      <span>Kích hoạt Codex (1-Click)</span>
                    </Link>
                  </div>
                )}
              </div>

              <a
                href="https://t.me/daitruongstore"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between px-3 py-2.5 text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Hỗ trợ &amp; Bảo hành</span>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-50" />
              </a>
            </div>
          </div>
        )}
      </div>

      {/* 3. Sticky Bottom Account & Telegram Concierge Dock */}
      <div className="p-3 border-t border-border bg-background/90 shrink-0 space-y-2">
        {user ? (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-border bg-card">
            <Link
              href="/profile"
              onClick={closeMobile}
              className="flex items-center gap-2 min-w-0"
            >
              <div className="w-7 h-7 rounded-lg bg-foreground text-background flex items-center justify-center text-[10.5px] font-mono font-bold shrink-0">
                {user.username.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-foreground truncate max-w-[100px]">
                  {user.username}
                </span>
                <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                  {new Intl.NumberFormat("vi-VN").format(user.balance || 0)}đ
                </span>
              </div>
            </Link>
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/topup"
                onClick={closeMobile}
                className="px-2 py-1.5 rounded-lg bg-foreground text-background hover:opacity-85 text-[10.5px] font-semibold transition-opacity"
              >
                + Nạp
              </Link>
              <a
                href="https://t.me/daitruongstore"
                target="_blank"
                rel="noreferrer"
                title="Telegram CSKH 24/7"
                aria-label="Telegram CSKH 24/7"
                className="h-7 w-7 rounded-lg border border-border bg-secondary/60 hover:bg-secondary flex items-center justify-center text-foreground transition-colors"
              >
                <Send className="w-3 h-3" />
              </a>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-border bg-card">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground shrink-0">
                <Wallet className="w-3.5 h-3.5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-foreground truncate">Tài khoản</span>
                <span className="text-[10px] text-muted-foreground truncate">Nạp ví +5%</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/login"
                onClick={closeMobile}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-foreground text-background hover:opacity-85 text-[11px] font-semibold transition-opacity"
              >
                <LogIn className="w-3 h-3" />
                <span>Đăng nhập</span>
              </Link>
              <a
                href="https://t.me/daitruongstore"
                target="_blank"
                rel="noreferrer"
                title="Telegram CSKH 24/7"
                aria-label="Telegram CSKH 24/7"
                className="h-7 w-7 rounded-lg border border-border bg-secondary/60 hover:bg-secondary flex items-center justify-center text-foreground transition-colors"
              >
                <Send className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Left-Edge Rail Handle (Appears only if user collapses the dock) */}
      {isCollapsed && (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Mở kho danh mục 25+ thương hiệu (Ctrl+B)"
          aria-label="Mở thanh danh mục"
          className="hidden lg:flex fixed left-0 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-2 py-3.5 px-1.5 rounded-r-xl border border-l-0 border-border bg-card/90 hover:bg-foreground hover:text-background hover:border-foreground hover:pl-2.5 backdrop-blur-md text-muted-foreground shadow-lg transition-all duration-200 cursor-pointer group focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
          <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] font-mono font-semibold uppercase tracking-[0.18em] whitespace-nowrap">
            Danh mục
          </span>
        </button>
      )}

      {/* Desktop Open-by-Default Monolith Launchpad Dock (288px) */}
      <aside
        aria-label="Thanh điều hướng danh mục chính"
        className={`hidden lg:block fixed inset-y-0 left-0 w-[288px] z-40 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCollapsed ? "-translate-x-full" : "translate-x-0"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Launchpad Sheet */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-250 ${
          isMobileOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={`absolute inset-y-0 left-0 w-[316px] max-w-[88vw] border-r border-border shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isMobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebarContent}
        </aside>
      </div>
    </>
  );
}
