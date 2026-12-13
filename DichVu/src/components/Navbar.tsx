"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Shield,
  Menu,
  X,
  ReceiptText,
  User,
  Sun,
  Moon,
  Terminal,
  BookOpen,
  ShoppingBag,
  Sparkles,
  ChevronDown,
  Activity,
  Wallet,
  Share2,
  Coins,
  Store,
  ArrowUpRight,
  PanelLeftOpen,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useCart } from "@/contexts/CartContext";
import { useSidebar } from "@/contexts/SidebarContext";
import BrandMark from "@/components/BrandMark";
import CommandPaletteModal from "@/components/CommandPaletteModal";
import { EASE_EXPO, SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";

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
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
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
  const { isCollapsed, toggleSidebar } = useSidebar();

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

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Global Cmd+K / Ctrl+K opens Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    const onOpenCmd = () => setIsCommandOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("open-command-palette", onOpenCmd);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("open-command-palette", onOpenCmd);
    };
  }, []);

  const handleGuidesEnter = () => {
    if (guidesTimeoutRef.current) clearTimeout(guidesTimeoutRef.current);
    setIsGuidesOpen(true);
  };

  const handleGuidesLeave = () => {
    guidesTimeoutRef.current = setTimeout(() => {
      setIsGuidesOpen(false);
    }, 180);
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

  const navItems = [
    { href: "/#catalog", label: "Kho Hàng", active: pathname === "/" },
    { href: "/buff", label: "Buff MXH", active: pathname === "/buff" },
    { href: "/codex", label: "Nạp Codex", active: pathname === "/codex" },
    { href: "/topup", label: "Nạp Ví", active: pathname === "/topup" },
    { href: "/lookup", label: "Tra Cứu", active: pathname === "/lookup" },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full border-b transition-colors duration-200 ${
          isScrolled
            ? "border-border bg-background/88 backdrop-blur-xl"
            : "border-border/70 bg-background/75 backdrop-blur-md"
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          {/* Left: Brand Identity (mobile/tablet or when desktop sidebar is collapsed) + Reopen Trigger */}
          <div className="flex items-center gap-3 shrink-0 min-w-0">
            <Link
              href="/"
              className={`items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg ${
                isCollapsed ? "flex" : "flex lg:hidden"
              }`}
            >
              <motion.div
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                className="shrink-0"
              >
                <BrandMark size={28} />
              </motion.div>
              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="font-display font-extrabold tracking-tight text-foreground text-[15px]">
                  Kho DEE
                </span>
              </div>
            </Link>

            {isCollapsed && (
              <>
                <span className="hidden lg:inline-block h-4 w-[1px] bg-border" aria-hidden="true" />
                <button
                  type="button"
                  onClick={toggleSidebar}
                  title="Mở kho danh mục (Ctrl+B)"
                  aria-label="Mở kho danh mục"
                  aria-expanded={!isCollapsed}
                  className="hidden lg:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-foreground/25 bg-secondary/80 hover:bg-foreground hover:text-background hover:border-foreground text-foreground text-xs font-semibold transition-colors cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>Danh mục</span>
                  <kbd className="hidden xl:inline px-1 py-0.5 rounded bg-background/80 border border-border text-[9.5px] font-mono text-muted-foreground">
                    ⌘B
                  </kbd>
                </button>
              </>
            )}
          </div>

          {/* Center: Clean Editorial Navigation (Zero Colored Pills) */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-1 text-[13px] font-medium text-muted-foreground"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`relative px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  item.active
                    ? "text-foreground font-semibold"
                    : "hover:text-foreground"
                }`}
              >
                <span>{item.label}</span>
                {item.active && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    transition={SPRING_SNAPPY}
                    className="absolute left-3 right-3 -bottom-[11px] h-[1.5px] bg-foreground"
                  />
                )}
              </Link>
            ))}

            {/* Utilities Dropdown */}
            <div
              className="relative"
              onMouseEnter={handleGuidesEnter}
              onMouseLeave={handleGuidesLeave}
            >
              <button
                type="button"
                onClick={() => setIsGuidesOpen((prev) => !prev)}
                aria-expanded={isGuidesOpen}
                className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isGuidesOpen ? "text-foreground" : "hover:text-foreground"
                }`}
              >
                <span>Tiện Ích</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isGuidesOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {isGuidesOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: EASE_EXPO }}
                    className="absolute top-full left-0 pt-3 w-72 z-50"
                  >
                    <div className="rounded-xl border border-border bg-popover/98 backdrop-blur-xl shadow-2xl p-1.5 flex flex-col gap-0.5 surface-specular">
                      {[
                        {
                          href: user?.isAffiliate ? "/dashboard/affiliate" : "/ctv",
                          icon: Coins,
                          title: user?.isAffiliate ? "Bảng Quản Lý CTV" : "Cộng Tác Viên (0đ Vốn)",
                          desc: "Hoa hồng tự động 8% – 20% mỗi đơn",
                        },
                        {
                          href: "/huong-dan/codex",
                          icon: Terminal,
                          title: "Kích Hoạt ChatGPT / Codex",
                          desc: "Tool Helper 1-Click cho Windows & IDE",
                        },
                        {
                          href: "/huong-dan/api-claude",
                          icon: BookOpen,
                          title: "Cấu Hình API Claude 5.5/5.6",
                          desc: "Cursor, Claude Code, Cline, Roo",
                        },
                        {
                          href: "/check-usage",
                          icon: Activity,
                          title: "Check Quota Claude / Cursor",
                          desc: "Kiểm tra số dư credit & trạng thái key",
                        },
                        {
                          href: "/codex",
                          icon: Terminal,
                          title: "Nạp Thêm Key API Codex",
                          desc: "Cộng $10–$500 Credit đồng giá từ 19k (1-Click)",
                        },
                        {
                          href: "/developer/usage",
                          icon: Activity,
                          title: "Check Quota Codex & Logs",
                          desc: "Tra cứu hạn mức Codex API & lịch sử request",
                        },
                        {
                          href: "/tools",
                          icon: Sparkles,
                          title: "Trạm Công Cụ Sinh Viên (Miễn Phí)",
                          desc: "AI→Word, Bìa ĐH, APA 7, PDF/HEIC & 60+ Prompt",
                        },
                        {
                          href: "/tools/cuu-deadline",
                          icon: Activity,
                          title: "Bộ AI Cứu Deadline & Humanize",
                          desc: "Chia nhỏ việc, Giả lập Phản biện & Khử mùi AI",
                        },
                        {
                          href: "/tools/prompt-master",
                          icon: Sparkles,
                          title: "Prompt AI Master",
                          desc: "Tạo System Prompt chuẩn kỹ thuật (Miễn phí)",
                        },
                      ].map((entry) => {
                        const EntryIcon = entry.icon;
                        return (
                          <Link
                            key={entry.href}
                            href={entry.href}
                            onClick={() => setIsGuidesOpen(false)}
                            className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg hover:bg-secondary text-foreground transition-colors"
                          >
                            <EntryIcon className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-xs truncate">{entry.title}</span>
                              <span className="text-[11px] text-muted-foreground font-normal truncate">
                                {entry.desc}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className="px-2.5 py-1 rounded-lg border border-border bg-secondary text-foreground hover:bg-foreground hover:text-background transition-colors flex items-center gap-1 text-xs font-mono whitespace-nowrap shrink-0"
              >
                <Shield className="h-3 w-3 shrink-0" />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          {/* Right Utility Cluster: Command Trigger / Wallet / Cart / Account / Theme */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Raycast/Linear-style Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              aria-label="Tìm nhanh sản phẩm (Ctrl+K)"
              className="hidden md:flex items-center justify-between gap-4 h-8 px-3 rounded-lg border border-border bg-secondary/45 hover:bg-secondary text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xl:inline">Tìm nhanh...</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded bg-background border border-border text-[10px] font-mono text-muted-foreground">
                ⌘K
              </kbd>
            </button>

            {/* User Wallet Balance */}
            {!isLoadingUser && user && (
              <Link
                href="/topup"
                title="Số dư ví"
                className="hidden sm:flex h-8 items-center gap-1.5 px-2.5 rounded-lg border border-border bg-secondary/50 hover:bg-secondary text-foreground text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                <span>{user.balance.toLocaleString("vi-VN")}đ</span>
              </Link>
            )}

            {/* Account */}
            {!isLoadingUser && (
              user ? (
                <Link
                  href="/profile"
                  className="hidden sm:flex h-8 items-center gap-1.5 px-2.5 rounded-lg border border-border bg-secondary/45 hover:bg-secondary text-xs font-medium text-foreground transition-colors whitespace-nowrap shrink-0"
                >
                  <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="hidden xl:inline max-w-[84px] truncate">{user.username}</span>
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="hidden sm:flex h-8 items-center gap-1.5 px-3 rounded-lg border border-border bg-transparent hover:bg-secondary text-xs font-medium text-foreground transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Đăng nhập</span>
                </Link>
              )
            )}

            {/* Pure Monochrome Inverted Cart Button */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={openCart}
              aria-label="Mở giỏ hàng"
              className="flex h-8 items-center gap-1.5 px-3 rounded-lg bg-foreground text-background hover:opacity-85 text-xs font-semibold transition-opacity shrink-0 whitespace-nowrap cursor-pointer focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Giỏ hàng</span>
              {itemCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-background text-foreground text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                  {itemCount > 99 ? "99+" : itemCount}
                </span>
              )}
            </motion.button>

            {/* Pure Monochrome Theme Toggle */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={toggleTheme}
              aria-label="Đổi giao diện sáng/tối"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-transparent hover:bg-secondary text-foreground transition-colors shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring"
            >
              <AnimatePresence mode="wait" initial={false}>
                {theme === "dark" ? (
                  <motion.span
                    key="sun"
                    initial={{ rotate: -40, opacity: 0, scale: 0.75 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    exit={{ rotate: 40, opacity: 0, scale: 0.75 }}
                    transition={{ duration: 0.16 }}
                  >
                    <Sun className="h-3.5 w-3.5" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="moon"
                    initial={{ rotate: 40, opacity: 0, scale: 0.75 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    exit={{ rotate: -40, opacity: 0, scale: 0.75 }}
                    transition={{ duration: 0.16 }}
                  >
                    <Moon className="h-3.5 w-3.5" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg border border-border bg-transparent text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring shrink-0 cursor-pointer"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Architectural Sheet */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_EXPO }}
              className="overflow-hidden border-t border-border bg-background lg:hidden"
            >
              <div className="px-4 py-4 space-y-4">
                <form onSubmit={handleSearch} className="relative">
                  <input
                    type="text"
                    placeholder="Tìm kiếm API Claude, GPT-6, CapCut, TikTok..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-border bg-secondary/50 px-4 py-2.5 pl-10 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground"
                  />
                  <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                </form>

                <div className="grid grid-cols-2 gap-2 text-xs font-medium">
                  {[
                    { href: "/#catalog", label: "Kho Hàng", icon: Store },
                    { href: "/codex", label: "Nạp API Codex", icon: Terminal },
                    { href: "/topup", label: "Nạp Ví (+5%)", icon: Wallet },
                    { href: "/buff", label: "Buff MXH 6 Kênh", icon: Share2 },
                    { href: "/lookup", label: "Tra Cứu Đơn", icon: ReceiptText },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl bg-secondary/50 border border-border flex items-center gap-2 text-foreground hover:bg-secondary transition-colors"
                      >
                        <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  {[
                    {
                      href: user?.isAffiliate ? "/dashboard/affiliate" : "/ctv",
                      label: user?.isAffiliate ? "Bảng Quản Lý CTV" : "Kiếm Tiền CTV (0đ Vốn)",
                      icon: Coins,
                    },
                    { href: "/check-usage", label: "Check Quota Claude / Cursor", icon: Activity },
                    { href: "/codex", label: "Nạp Credit Key API Codex (từ 19k)", icon: Terminal },
                    { href: "/huong-dan/codex", label: "Kích Hoạt ChatGPT / Codex (1-Click)", icon: Terminal },
                    { href: "/huong-dan/api-claude", label: "Hướng Dẫn Cấu Hình API Claude", icon: BookOpen },
                    { href: "/tools", label: "Trạm Công Cụ Sinh Viên (Miễn Phí)", icon: Sparkles },
                    { href: "/tools/tien-ich", label: "AI→Word • Bìa • APA 7 • PDF/HEIC", icon: BookOpen },
                    { href: "/tools/cuu-deadline", label: "Bộ AI Cứu Deadline & Humanize", icon: Activity },
                    { href: "/tools/prompt-master", label: "Prompt AI Master (Miễn Phí)", icon: Sparkles },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="col-span-2 min-h-[44px] px-3 py-2.5 rounded-xl bg-secondary/40 border border-border flex items-center justify-between text-foreground hover:bg-secondary transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span>{item.label}</span>
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      </Link>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between">
                  {user ? (
                    <Link
                      href="/profile"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="text-xs text-foreground font-semibold flex items-center gap-1.5"
                    >
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>
                        {user.username} ({user.balance.toLocaleString("vi-VN")}đ)
                      </span>
                    </Link>
                  ) : (
                    <Link
                      href="/login"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="text-xs text-foreground font-semibold underline underline-offset-4"
                    >
                      Đăng nhập tài khoản →
                    </Link>
                  )}
                  <span className="text-[10.5px] text-muted-foreground font-mono">KHO DEE</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Global Raycast-style Monochrome Command Palette */}
      <CommandPaletteModal isOpen={isCommandOpen} onClose={() => setIsCommandOpen(false)} />
    </>
  );
}
