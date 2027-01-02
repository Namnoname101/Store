"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Settings2,
  ArrowLeft,
  Shield,
  Menu,
  X,
  LogOut,
  Users,
  ExternalLink,
} from "lucide-react";

interface AdminLayoutProps {
  children: React.ReactNode;
}

interface SidebarCounts {
  actionOrdersCount: number;
  pendingReconciliationCount: number;
  pendingWithdrawalsCount: number;
  lowStockCount: number;
}

const BREADCRUMB_LABELS: Array<[string, string]> = [
  ["/admin/reconciliation", "Đơn hàng & Đối soát"],
  ["/admin/orders", "Đơn hàng & Đối soát"],
  ["/admin/inventory", "Sản phẩm & Kho"],
  ["/admin/coupons", "Sản phẩm & Kho"],
  ["/admin/products", "Sản phẩm & Kho"],
  ["/admin/affiliates", "Khách hàng & CTV"],
  ["/admin/users", "Khách hàng & CTV"],
  ["/admin/codex", "NCC & Tự động hóa"],
  ["/admin/locket-auto", "NCC & Tự động hóa"],
  ["/admin/suppliers", "NCC & Tự động hóa"],
];

function getBreadcrumbLabel(pathname: string): string {
  if (pathname === "/admin") return "Tổng quan";
  for (const [prefix, label] of BREADCRUMB_LABELS) {
    if (pathname.startsWith(prefix)) return label;
  }
  return pathname.replace("/admin/", "").replace(/-/g, " ");
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [counts, setCounts] = useState<SidebarCounts>({
    actionOrdersCount: 0,
    pendingReconciliationCount: 0,
    pendingWithdrawalsCount: 0,
    lowStockCount: 0,
  });

  useEffect(() => {
    if (pathname === "/admin/login") return;
    const controller = new AbortController();
    fetch("/api/admin/summary", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.counts) {
          setCounts({
            actionOrdersCount: Number(data.counts.actionOrdersCount) || 0,
            pendingReconciliationCount: Number(data.counts.pendingReconciliationCount) || 0,
            pendingWithdrawalsCount: Number(data.counts.pendingWithdrawalsCount) || 0,
            lowStockCount: Number(data.counts.lowStockCount) || 0,
          });
        }
      })
      .catch(() => {
        // Non-fatal badge fetch
      });
    return () => controller.abort();
  }, [pathname]);

  // If on admin login page, render children cleanly without sidebar
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      router.push("/admin/login");
      router.refresh();
    } catch {
      router.push("/admin/login");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const ordersAlertCount = counts.actionOrdersCount + counts.pendingReconciliationCount;

  const navGroups = [
    {
      group: "VẬN HÀNH HÀNG NGÀY",
      items: [
        {
          name: "Tổng quan",
          href: "/admin",
          icon: LayoutDashboard,
          current: pathname === "/admin",
          badge: 0,
          badgeTone: "neutral" as const,
        },
        {
          name: "Đơn hàng",
          href: "/admin/orders",
          icon: ShoppingCart,
          current:
            pathname.startsWith("/admin/orders") ||
            pathname.startsWith("/admin/reconciliation"),
          badge: ordersAlertCount,
          badgeTone: "danger" as const,
        },
        {
          name: "Sản phẩm & Kho",
          href: "/admin/products",
          icon: Package,
          current:
            pathname.startsWith("/admin/products") ||
            pathname.startsWith("/admin/inventory") ||
            pathname.startsWith("/admin/coupons"),
          badge: counts.lowStockCount,
          badgeTone: "warning" as const,
        },
        {
          name: "Khách hàng & CTV",
          href: "/admin/users",
          icon: Users,
          current:
            pathname.startsWith("/admin/users") ||
            pathname.startsWith("/admin/affiliates"),
          badge: counts.pendingWithdrawalsCount,
          badgeTone: "warning" as const,
        },
      ],
    },
    {
      group: "HỆ THỐNG",
      items: [
        {
          name: "NCC & Tự động hóa",
          href: "/admin/suppliers",
          icon: Settings2,
          current:
            pathname.startsWith("/admin/suppliers") ||
            pathname.startsWith("/admin/codex") ||
            pathname.startsWith("/admin/locket-auto"),
          badge: 0,
          badgeTone: "neutral" as const,
        },
      ],
    },
  ];

  return (
    <div className="dark min-h-screen bg-[#070b14] text-white flex flex-col md:flex-row antialiased selection:bg-blue-600 selection:text-white">
      {/* Mobile Top Header */}
      <div className="md:hidden flex items-center justify-between border-b border-white/10 bg-slate-950/90 backdrop-blur-xl px-4 py-3 sticky top-0 z-50">
        <Link href="/admin" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-sm shadow-blue-500/25">
            <Shield className="h-4 w-4 text-white" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-white text-sm tracking-tight">KhoDEE</span>
            <span className="text-[10px] font-bold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
              ADMIN
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setIsMobileNavOpen(!isMobileNavOpen)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          aria-label="Toggle navigation"
        >
          {isMobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer Backdrop */}
      {isMobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30 md:hidden"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`${
          isMobileNavOpen ? "fixed inset-y-0 left-0 w-64 block" : "hidden"
        } md:block md:w-64 shrink-0 border-r border-white/5 bg-slate-950/95 backdrop-blur-2xl z-40 md:sticky md:top-0 md:h-screen md:overflow-y-auto no-scrollbar`}
      >
        <div className="flex min-h-full flex-col justify-between p-4">
          <div className="space-y-6">
            {/* Header Branding */}
            <Link
              href="/admin"
              className="hidden md:flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-gradient-to-br from-blue-950/40 via-indigo-950/20 to-slate-900/60 border border-white/10 shadow-inner"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-md shadow-blue-500/30">
                <Shield className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-extrabold text-white truncate">KhoDEE</h2>
                  <span className="text-[9px] font-bold tracking-wider text-blue-400 bg-blue-500/20 px-1.5 py-0.5 rounded border border-blue-400/30">
                    ADMIN
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">Quản trị tinh gọn</p>
              </div>
            </Link>

            {/* Nav Groups */}
            <nav className="space-y-6" aria-label="Menu quản trị">
              {navGroups.map((group) => (
                <div key={group.group} className="space-y-1.5">
                  <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    {group.group}
                  </p>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const badgeClass = item.current
                        ? "bg-white/20 text-white"
                        : item.badgeTone === "danger"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        : "bg-amber-500/20 text-amber-300 border border-amber-500/30";

                      return (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={() => setIsMobileNavOpen(false)}
                          className={`group min-h-[44px] flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-all ${
                            item.current
                              ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25 ring-1 ring-blue-400/40"
                              : "text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent hover:border-white/5"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                item.current
                                  ? "text-white"
                                  : "text-slate-400 group-hover:text-blue-400"
                              }`}
                            />
                            <span className="truncate">{item.name}</span>
                          </span>
                          {item.badge > 0 && (
                            <span
                              className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${badgeClass}`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </div>

          {/* Footer Back & Logout Links */}
          <div className="pt-4 border-t border-white/5 mt-6 space-y-1">
            <Link
              href="/"
              className="min-h-[44px] flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-400 hover:bg-slate-900 hover:text-white transition-all border border-transparent hover:border-white/5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại cửa hàng</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="w-full min-h-[44px] flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-400/90 hover:bg-rose-500/10 hover:text-rose-300 transition-all text-left disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{isLoggingOut ? "Đang đăng xuất..." : "Đăng xuất"}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area with Topbar */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="hidden md:flex h-14 items-center justify-between border-b border-white/5 bg-slate-950/40 backdrop-blur-md px-6 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="text-slate-300 font-medium">KhoDEE Admin</span>
            <span>/</span>
            <span className="text-white font-semibold">{getBreadcrumbLabel(pathname)}</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-all hover:border-blue-500/40"
            >
              <span>Xem Storefront</span>
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </Link>
          </div>
        </header>

        {/* Dynamic Route Content */}
        <main className="flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
