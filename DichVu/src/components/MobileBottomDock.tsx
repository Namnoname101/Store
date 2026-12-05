"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebar } from "@/contexts/SidebarContext";
import { Home, LayoutGrid, Wallet, Search, User } from "lucide-react";

export default function MobileBottomDock() {
  const pathname = usePathname();
  const { toggleMobile, isMobileOpen } = useSidebar();
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const checkAuth = () => {
      fetch("/api/auth/me")
        .then((res) => res.json())
        .then((data) => {
          setIsLoggedIn(Boolean(data?.authenticated));
        })
        .catch(() => setIsLoggedIn(false));
    };
    checkAuth();
    window.addEventListener("auth-change", checkAuth);
    return () => window.removeEventListener("auth-change", checkAuth);
  }, []);

  if (pathname?.startsWith("/admin") || pathname?.startsWith("/checkout")) {
    return null;
  }

  const isHome = pathname === "/";
  const isTopup = pathname?.startsWith("/topup");
  const isLookup = pathname?.startsWith("/lookup");
  const isProfile = pathname?.startsWith("/profile") || pathname?.startsWith("/login");

  const itemBase =
    "relative flex flex-col items-center justify-center min-h-[44px] py-1.5 rounded-lg transition-colors active:scale-95";

  return (
    <nav
      aria-label="Thanh điều hướng di động"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 glass-surface border-t border-border px-2 py-1 safe-area-bottom select-none"
    >
      <div className="grid grid-cols-5 items-center justify-around max-w-md mx-auto text-[10.5px] font-medium gap-1">
        <Link
          href="/"
          className={`${itemBase} ${
            isHome && !isMobileOpen
              ? "text-foreground font-semibold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Home className="w-[18px] h-[18px] mb-0.5" />
          <span>Trang chủ</span>
        </Link>

        <button
          type="button"
          onClick={toggleMobile}
          className={`${itemBase} cursor-pointer ${
            isMobileOpen
              ? "text-foreground font-semibold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <LayoutGrid className="w-[18px] h-[18px] mb-0.5" />
          <span>Danh mục</span>
        </button>

        <Link
          href="/topup"
          className={`${itemBase} ${
            isTopup
              ? "text-foreground font-semibold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Wallet className="w-[18px] h-[18px] mb-0.5" />
          <span>Nạp ví</span>
        </Link>

        <Link
          href="/lookup"
          className={`${itemBase} ${
            isLookup
              ? "text-foreground font-semibold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Search className="w-[18px] h-[18px] mb-0.5" />
          <span>Tra cứu</span>
        </Link>

        <Link
          href={isLoggedIn ? "/profile" : "/login"}
          className={`${itemBase} ${
            isProfile
              ? "text-foreground font-semibold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <User className="w-[18px] h-[18px] mb-0.5" />
          <span>{isLoggedIn ? "Tài khoản" : "Đăng nhập"}</span>
        </Link>
      </div>
    </nav>
  );
}
