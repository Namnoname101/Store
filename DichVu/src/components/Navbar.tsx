"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search,
  Shield,
  Menu,
  X,
  ReceiptText,
  User,
  Sun,
  Moon,
  ShoppingBag,
  ChevronDown,
  BookOpen,
} from "lucide-react";
import {
  CustomIconAffiliate,
  CustomIconPromptMaster,
  CustomIconClaudeApi,
  CustomIconChatGptHelper,
  CustomIconUsageGauge,
  CustomIconCodexUsage,
} from "@/components/icons/CustomNavIcons";
import { useTheme } from "@/components/ThemeProvider";
import { useCart } from "@/contexts/CartContext";

export const STORE_CATEGORIES = [
  { name: "Tất cả", slug: "all" },
  { name: "AI & API", slug: "ai-api", query: "ai" },
  { name: "Cloud", slug: "cloud-vps", query: "cloud" },
  { name: "TikTok", slug: "tiktok", query: "tiktok" },
  { name: "Facebook", slug: "facebook", query: "facebook" },
  { name: "Instagram", slug: "instagram", query: "instagram" },
  { name: "YouTube", slug: "youtube", query: "youtube" },
  { name: "Khác", slug: "khac", query: "khac" },
];

export const getCategoryHref = (cat: { slug: string; name: string; query?: string }) => {
  if (cat.slug === "all") return "/#catalog";
  if (cat.slug === "ai-api") return "/?category=ai-api#catalog";
  if (cat.slug === "cloud-vps") return "/?category=cloud-vps#catalog";
  if (cat.slug === "tiktok") return "/?category=mxh&search=tiktok#catalog";
  if (cat.slug === "facebook") return "/?category=mxh&search=facebook#catalog";
  if (cat.slug === "instagram") return "/?category=mxh&search=instagram#catalog";
  if (cat.slug === "youtube") return "/?category=mxh&search=youtube#catalog";
  return `/?category=${encodeURIComponent(cat.slug)}#catalog`;
};

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isGuidesOpen, setIsGuidesOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [user, setUser] = useState<{
    id: string;
    username: string;
    balance: number;
    role?: string;
    isAffiliate?: boolean;
    affiliateCode?: string | null;
  } | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const guidesTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { openCart, itemCount } = useCart();

  useEffect(() => {
    const checkAuth = () => {
      fetch("/api/auth/me")
        .then((res) => res.json())
        .then((data) => {
          if (data?.authenticated && data?.user) {
            setUser(data.user);
          } else {
            setUser(null);
          }
        })
        .catch(() => setUser(null))
        .finally(() => setIsLoadingUser(false));
    };

    checkAuth();

    if (typeof window !== "undefined") {
      window.addEventListener("auth-change", checkAuth);
    }

    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("auth-change", checkAuth);
      }
      if (guidesTimeoutRef.current) clearTimeout(guidesTimeoutRef.current);
    };
  }, [pathname]);

  const handleGuidesEnter = () => {
    if (guidesTimeoutRef.current) clearTimeout(guidesTimeoutRef.current);
    setIsGuidesOpen(true);
  };

  const handleGuidesLeave = () => {
    guidesTimeoutRef.current = setTimeout(() => {
      setIsGuidesOpen(false);
    }, 200); // 200ms grace period prevents accidental closing
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/?search=${encodeURIComponent(searchQuery.trim())}#catalog`);
      setIsMobileMenuOpen(false);
    } else {
      router.push("/#catalog");
    }
  };

  return (
    <header className="sticky top-2 z-40 w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 pt-2">
      <div className="rounded-2xl border border-slate-200/90 dark:border-zinc-800/80 bg-white/90 dark:bg-[#0b0f19]/90 backdrop-blur-xl px-3 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between shadow-lg shadow-slate-900/5 dark:shadow-none transition-all">
        {/* Brand Logo */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center font-extrabold text-white shadow-lg shadow-blue-500/30 text-sm sm:text-base group-hover:scale-105 transition-all shrink-0">
              K
            </div>
            <div className="font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5 text-sm sm:text-base leading-tight">
              <span>Kho</span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400">DEE</span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 dark:border-blue-500/30">V2</span>
            </div>
          </Link>
        </div>

        {/* Center Navigation Links - Desktop Tiered System */}
        <nav className="hidden lg:flex items-center gap-1 xl:gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
          <Link
            href="/#catalog"
            className={`px-2.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              pathname === "/"
                ? "bg-blue-50 dark:bg-[#131926] text-blue-600 dark:text-blue-400 font-bold border border-blue-200/80 dark:border-zinc-800 shadow-2xs"
                : "hover:bg-slate-100 dark:hover:bg-[#131926] hover:text-blue-600 dark:hover:text-white"
            }`}
          >
            <span>Kho Hàng</span>
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
              <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          </Link>
          <Link
            href="/topup"
            className={`px-2.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              pathname === "/topup"
                ? "bg-emerald-50 dark:bg-[#131926] text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-200/80 dark:border-zinc-800 shadow-2xs"
                : "hover:bg-slate-100 dark:hover:bg-[#131926] hover:text-emerald-600 dark:hover:text-emerald-400"
            }`}
          >
            <span>Nạp Ví</span>
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 text-[10px] text-emerald-600 dark:text-emerald-300 font-mono font-bold">+5%</span>
          </Link>
          <Link
            href="/lookup"
            className={`px-2.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              pathname === "/lookup"
                ? "bg-indigo-50 dark:bg-[#131926] text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-200/80 dark:border-zinc-800 shadow-2xs"
                : "hover:bg-slate-100 dark:hover:bg-[#131926] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ReceiptText className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
            <span>Tra Cứu</span>
          </Link>

          {/* Grouped Guides & Tools Dropdown with Hover Bridge Protection */}
          <div
            className="relative"
            onMouseEnter={handleGuidesEnter}
            onMouseLeave={handleGuidesLeave}
          >
            <button
              type="button"
              onClick={() => setIsGuidesOpen((prev) => !prev)}
              aria-expanded={isGuidesOpen}
              className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 whitespace-nowrap shrink-0 text-slate-700 dark:text-slate-300 ${
                isGuidesOpen
                  ? "bg-slate-100 dark:bg-white/10 text-indigo-600 dark:text-indigo-400"
                  : "hover:bg-slate-100 dark:hover:bg-white/5 hover:text-indigo-600 dark:hover:text-indigo-400"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
              <span>Hướng Dẫn</span>
              <ChevronDown className={`h-3 w-3 text-slate-400 transition-transform duration-200 ${isGuidesOpen ? "rotate-180" : ""}`} />
            </button>

            {isGuidesOpen && (
              <div className="absolute top-full left-0 pt-1.5 w-60 sm:w-68 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="rounded-xl border border-slate-200/90 dark:border-zinc-800/80 bg-white/95 dark:bg-[#0b0f19]/95 backdrop-blur-xl shadow-2xl p-1.5 flex flex-col gap-0.5">
                  <Link
                    href={user?.isAffiliate ? "/dashboard/affiliate" : "/ctv"}
                    onClick={() => setIsGuidesOpen(false)}
                    className="group flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded flex items-center justify-center bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                        <CustomIconAffiliate size={12} />
                      </div>
                      <span>Kiếm Tiền CTV</span>
                    </div>
                    <span className="text-[9px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">0đ vốn</span>
                  </Link>

                  <Link
                    href="/huong-dan/codex"
                    onClick={() => setIsGuidesOpen(false)}
                    className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition-colors"
                  >
                    <div className="w-5 h-5 rounded flex items-center justify-center bg-white/[0.04] text-zinc-400 border border-white/[0.08] group-hover:text-emerald-400 group-hover:border-emerald-500/20">
                      <CustomIconChatGptHelper size={12} />
                    </div>
                    <span>Kích Hoạt App ChatGPT</span>
                  </Link>

                  <Link
                    href="/huong-dan/api-claude"
                    onClick={() => setIsGuidesOpen(false)}
                    className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition-colors"
                  >
                    <div className="w-5 h-5 rounded flex items-center justify-center bg-white/[0.04] text-zinc-400 border border-white/[0.08] group-hover:text-indigo-400 group-hover:border-indigo-500/20">
                      <CustomIconClaudeApi size={12} />
                    </div>
                    <span>Cấu Hình API Claude</span>
                  </Link>

                  <Link
                    href="/check-usage"
                    onClick={() => setIsGuidesOpen(false)}
                    className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition-colors"
                  >
                    <div className="w-5 h-5 rounded flex items-center justify-center bg-white/[0.04] text-zinc-400 border border-white/[0.08] group-hover:text-blue-400 group-hover:border-blue-500/20">
                      <CustomIconUsageGauge size={12} />
                    </div>
                    <span>Check Quota Claude / Cursor</span>
                  </Link>

                  <Link
                    href="/developer/usage"
                    onClick={() => setIsGuidesOpen(false)}
                    className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition-colors"
                  >
                    <div className="w-5 h-5 rounded flex items-center justify-center bg-white/[0.04] text-zinc-400 border border-white/[0.08] group-hover:text-cyan-400 group-hover:border-cyan-500/20">
                      <CustomIconCodexUsage size={12} />
                    </div>
                    <span>Check Quota Codex</span>
                  </Link>

                  <Link
                    href="/tools/prompt-master"
                    onClick={() => setIsGuidesOpen(false)}
                    className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition-colors"
                  >
                    <div className="w-5 h-5 rounded flex items-center justify-center bg-white/[0.04] text-zinc-400 border border-white/[0.08] group-hover:text-purple-400 group-hover:border-purple-500/20">
                      <CustomIconPromptMaster size={12} />
                    </div>
                    <span>Prompt AI Master</span>
                  </Link>
                </div>
              </div>
            )}
          </div>

          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className="px-2.5 py-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 transition-all flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span>Admin</span>
            </Link>
          )}
        </nav>

        {/* Right Actions: Search / Wallet / Cart / Login */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Search form (Desktop XL+) */}
          <form onSubmit={handleSearch} className="hidden xl:flex relative items-center">
            <input
              type="text"
              placeholder="Tìm kiếm..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-28 xl:w-36 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-slate-800/60 py-1.5 pl-7 pr-2.5 text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:w-44 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none transition-all shadow-xs"
            />
            <Search className="absolute left-2 h-3.5 w-3.5 text-slate-400" />
          </form>

          {/* User Wallet Pill */}
          {!isLoadingUser && user && (
            <Link
              href="/topup"
              title="Số dư ví"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold shadow-xs hover:bg-emerald-500/20 transition-all font-mono whitespace-nowrap shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse shrink-0" />
              <span>Ví: {user.balance.toLocaleString("vi-VN")}đ</span>
            </Link>
          )}

          {/* Cart Button */}
          <button
            onClick={openCart}
            aria-label="Mở giỏ hàng"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/30 transition-all active:scale-95 shrink-0 whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden 2xl:inline">Giỏ hàng</span>
            {itemCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-white text-blue-700 text-[10px] font-extrabold flex items-center justify-center shrink-0">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </button>

          {/* User login / profile */}
          {!isLoadingUser && (
            user ? (
              <Link
                href="/profile"
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600 transition-all whitespace-nowrap shrink-0"
              >
                <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="hidden xl:inline max-w-[70px] xl:max-w-[90px] truncate">{user.username}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-all whitespace-nowrap shrink-0"
              >
                <User className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="hidden xl:inline whitespace-nowrap">Đăng nhập</span>
              </Link>
            )
          )}

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Đổi giao diện sáng/tối"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-600" />}
          </button>

          {/* Mobile menu hamburger */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="flex lg:hidden items-center justify-center p-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:outline-none shrink-0"
            aria-label="Toggle menu"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className="mt-2 rounded-2xl border border-slate-200/90 dark:border-zinc-800/80 bg-white/95 dark:bg-[#0b0f19]/95 p-4 backdrop-blur-xl shadow-2xl space-y-4 animate-in slide-in-from-top-2 duration-200 lg:hidden">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="text"
              placeholder="Tìm kiếm AI, CapCut, TikTok, FB..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200/90 dark:border-zinc-800/90 bg-slate-50 dark:bg-[#131926] px-4 py-2.5 pl-10 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          </form>

          <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Link href="/#catalog" onClick={() => setIsMobileMenuOpen(false)} className="p-3 rounded-xl bg-slate-50 dark:bg-[#131926] border border-slate-200/80 dark:border-zinc-800/80 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-[#1c2538] text-slate-800 dark:text-zinc-100 transition-colors">
              <span>🛍️ Kho Hàng</span>
            </Link>
            <Link href="/topup" onClick={() => setIsMobileMenuOpen(false)} className="p-3 rounded-xl bg-slate-50 dark:bg-[#131926] border border-slate-200/80 dark:border-zinc-800/80 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-[#1c2538] transition-colors">
              <span>🎁 Nạp Ví (+5%)</span>
            </Link>
            {user?.isAffiliate ? (
              <Link
                href="/dashboard/affiliate"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors col-span-2 font-bold"
              >
                <span>💼 Bảng Quản Lý CTV</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[10px] uppercase font-bold">CTV</span>
              </Link>
            ) : (
              <Link
                href="/ctv"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors col-span-2 font-bold"
              >
                <span>💸 Kiếm Tiền CTV Sinh Viên (0đ Vốn)</span>
              </Link>
            )}
            <Link href="/lookup" onClick={() => setIsMobileMenuOpen(false)} className="p-3 rounded-xl bg-slate-50 dark:bg-[#131926] border border-slate-200/80 dark:border-zinc-800/80 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-[#1c2538] text-slate-800 dark:text-zinc-100 transition-colors">
              <span>🔍 Tra Cứu Đơn</span>
            </Link>
            <Link href="/codex" onClick={() => setIsMobileMenuOpen(false)} className="p-3 rounded-xl bg-slate-50 dark:bg-[#131926] border border-slate-200/80 dark:border-zinc-800/80 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-[#1c2538] text-slate-800 dark:text-zinc-100 transition-colors">
              <span>⚡ API Quota</span>
            </Link>
            <Link href="/check-usage" onClick={() => setIsMobileMenuOpen(false)} className="p-3 rounded-xl bg-slate-50 dark:bg-[#131926] border border-slate-200/80 dark:border-zinc-800/80 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-[#1c2538] transition-colors col-span-2 text-blue-600 dark:text-blue-400">
              <span>📊 Check Quota Claude / Cursor</span>
            </Link>
            <Link href="/huong-dan/codex" onClick={() => setIsMobileMenuOpen(false)} className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2 text-emerald-500 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors col-span-2 font-bold">
              <span>🚀 Kích Hoạt Ứng Dụng ChatGPT (1-Click KhoDEE)</span>
            </Link>
            <Link href="/huong-dan/api-claude" onClick={() => setIsMobileMenuOpen(false)} className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center gap-2 text-indigo-500 dark:text-indigo-400 hover:bg-indigo-500/20 transition-colors col-span-2 font-bold">
              <span>📖 Hướng Dẫn Cấu Hình API Claude</span>
            </Link>
            <Link href="/tools/prompt-master" onClick={() => setIsMobileMenuOpen(false)} className="p-3 rounded-xl bg-slate-50 dark:bg-[#131926] border border-slate-200/80 dark:border-zinc-800/80 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-[#1c2538] transition-colors col-span-2 text-purple-600 dark:text-purple-400">
              <span>✨ Prompt AI Master</span>
            </Link>
          </div>

          <div className="pt-2 border-t border-slate-200/80 dark:border-zinc-800/80 flex items-center justify-between">
            {user ? (
              <Link href="/profile" onClick={() => setIsMobileMenuOpen(false)} className="text-xs text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>{user.username} ({user.balance.toLocaleString("vi-VN")}đ)</span>
              </Link>
            ) : (
              <Link href="/login" onClick={() => setIsMobileMenuOpen(false)} className="text-xs text-blue-600 dark:text-blue-400 font-bold">
                Đăng nhập tài khoản →
              </Link>
            )}
            <span className="text-[10px] text-slate-400 font-mono">KhoDEE V2</span>
          </div>
        </div>
      )}
    </header>
  );
}
