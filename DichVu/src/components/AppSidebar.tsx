"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useSidebar } from "@/contexts/SidebarContext";
import {
  Sparkles,
  ChevronDown,
  ChevronRight,
  Search,
  ShieldCheck,
  Send,
  PanelLeftClose,
  PanelLeftOpen,
  PanelLeft,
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
} from "lucide-react";

interface UserProfile {
  id: string;
  username: string;
  balance: number;
  role?: string;
  isAffiliate?: boolean;
}

export default function AppSidebar() {
  const { isCollapsed, isMobileOpen, toggleSidebar, setMobileOpen } = useSidebar();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [openTrees, setOpenTrees] = useState<{
    chatgpt: boolean;
    claude: boolean;
    quota: boolean;
    devGuides: boolean;
  }>({
    chatgpt: true,
    claude: true,
    quota: false,
    devGuides: false,
  });
  const pathname = usePathname();
  const router = useRouter();

  // Fetch live authentication session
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

  // Hide sidebar entirely on admin routes
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const toggleTree = (key: "chatgpt" | "claude" | "quota" | "devGuides") => {
    setOpenTrees((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleNavClick = (url: string) => {
    setMobileOpen(false);
    router.push(url);
  };

  // SVGs for Official Authentic Logos
  const svgOpenAI = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="#10A37F" className="shrink-0">
      <path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z" />
    </svg>
  );

  const svgClaude = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="#D97757" className="shrink-0">
      <path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z" />
    </svg>
  );

  const svgGemini = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="#3186FF" className="shrink-0">
      <path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" />
    </svg>
  );

  const svgCanva = (
    <svg width="20" height="20" viewBox="0 0 80 80" fill="none" className="shrink-0">
      <defs>
        <radialGradient id="sb_canva_g0" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(15.453 70.9057) rotate(-49.416) scale(61.8733)">
          <stop stopColor="#6420FF" />
          <stop offset="1" stopColor="#6420FF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sb_canva_g1" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(21.1788 9.09457) rotate(54.703) scale(69.7735)">
          <stop stopColor="#00C4CC" />
          <stop offset="1" stopColor="#00C4CC" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="40" r="40" fill="#7D2AE7" />
      <circle cx="40" cy="40" r="40" fill="url(#sb_canva_g0)" />
      <circle cx="40" cy="40" r="40" fill="url(#sb_canva_g1)" />
      <path d="M57.2691 48.2052C56.939 48.2052 56.6485 48.484 56.3462 49.0928C52.9323 56.0153 47.0358 60.9134 40.2125 60.9134C32.3228 60.9134 27.437 53.7913 27.437 43.9522C27.437 27.2855 36.7232 17.6491 44.8796 17.6491C48.691 17.6491 51.0186 20.0443 51.0186 23.8559C51.0186 28.3796 48.4485 30.7748 48.4485 32.3702C48.4485 33.0864 48.8939 33.5201 49.7773 33.5201C53.3264 33.5201 57.4918 29.4419 57.4918 23.6808C57.4918 18.0947 52.63 13.9888 44.4737 13.9888C30.994 13.9888 19.0142 26.4858 19.0142 43.777C19.0142 57.1614 26.6572 66.0061 38.45 66.0061C50.9668 66.0061 58.2043 53.5526 58.2043 49.5105C58.2043 48.6153 57.7466 48.2052 57.2691 48.2052Z" fill="white" />
    </svg>
  );

  const svgCapCut = (
    <svg width="20" height="20" viewBox="0 0 25 25" fill="currentColor" fillRule="evenodd" className="shrink-0 text-white">
      <path d="M24.189 6.442V2.671l-4.535 2.383V4.91c.002-1.505-1.078-2.411-2.638-2.411H2.64C.993 2.5 0 3.407 0 4.91V8.72L6.354 12 0 15.316v3.8C0 20.595 1 21.5 2.64 21.5h14.373c1.56 0 2.639-.907 2.639-2.382v-.197l4.536 2.409v-3.828L13.64 12 24.19 6.443zM9.982 13.873l7.797 4.083H2.157l7.825-4.083zm7.741-7.828l-7.742 4.057-7.825-4.057h15.567z" />
    </svg>
  );

  const svgDuolingo = (
    <img
      src="/images/raw_logos/duolingo.png?v=2"
      alt="Duolingo Super"
      width={20}
      height={20}
      className="w-5 h-5 rounded-[5px] object-cover shrink-0 shadow-xs"
    />
  );

  const svgNetflix = (
    <svg width="18" height="20" viewBox="0 0 111 200" fill="none" className="shrink-0">
      <path d="M0 0H36.2069V200H0V0Z" fill="#E50914" />
      <path d="M74.7931 0H111V200H74.7931V0Z" fill="#E50914" />
      <path d="M0 0H36.2069L111 200H74.7931L0 0Z" fill="#B1060F" />
      <path d="M0 0H36.2069L74.7931 100L36.2069 200H0L0 0Z" fill="#E50914" opacity="0.3" />
    </svg>
  );

  const svgMS = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
      <rect x="1" y="1" width="10" height="10" fill="#F25022" />
      <rect x="13" y="1" width="10" height="10" fill="#7FBA00" />
      <rect x="1" y="13" width="10" height="10" fill="#00A4EF" />
      <rect x="13" y="13" width="10" height="10" fill="#FFB900" />
    </svg>
  );

  const svgSpotify = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="#1ED760" className="shrink-0">
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.495 17.307a.754.754 0 01-1.037.25c-2.836-1.733-6.406-2.126-10.61-1.164a.755.755 0 01-.337-1.472c4.597-1.052 8.544-.61 11.734 1.349a.754.754 0 01.25 1.037zm1.467-3.262a.945.945 0 01-1.3.312c-3.246-1.996-8.196-2.574-12.036-1.408a.945.945 0 01-.555-1.808c4.385-1.332 9.851-.686 13.579 1.604a.945.945 0 01.312 1.3zm.127-3.398C15.2 8.35 8.784 8.136 5.118 9.25a1.134 1.134 0 01-.664-2.17c4.218-1.28 11.296-1.03 15.752 1.616a1.134 1.134 0 01-1.117 1.95z" />
    </svg>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#070b14] text-zinc-300 select-none border-r border-white/10">
      {/* 1. Header / Logo Brand */}
      <div className="h-16 border-b border-white/5 flex items-center justify-between px-4 shrink-0 bg-[#080d1a]">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 group"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 flex items-center justify-center font-black text-white text-xs tracking-wider shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
            DEE
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm tracking-tight text-white group-hover:text-blue-400 transition-colors">
                KHO DEE STORE
              </span>
              <span className="text-[9px] font-black tracking-widest px-1 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                PRO
              </span>
            </div>
            <span className="text-[10px] text-zinc-500 font-medium">
              Bản quyền & AI Key
            </span>
          </div>
        </Link>

        {/* Toggle Collapse Button (Desktop) & Close Button (Mobile) */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={toggleSidebar}
            title="Thu gọn thanh bên (Ctrl+B)"
            className="hidden lg:flex p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            title="Đóng danh mục"
            className="flex lg:hidden p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Mini User Wallet Card (Synced with auth session) */}
      <div className="p-3 border-b border-white/5 bg-[#0a1020]/50 shrink-0">
        <div className="bg-gradient-to-br from-white/[0.04] to-transparent border border-white/10 rounded-xl p-3">
          {user ? (
            <div>
              <div className="flex items-center justify-between mb-2">
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 group hover:opacity-85 transition-opacity"
                >
                  <div className="w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold border border-blue-500/30">
                    {user.username.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-zinc-200 truncate max-w-[100px] group-hover:text-white transition-colors">
                      {user.username}
                    </span>
                    <span className="text-[10px] text-zinc-500 font-medium">
                      {user.role === "admin" ? "Quản trị viên" : "Thành viên"}
                    </span>
                  </div>
                </Link>
                <Link
                  href="/topup"
                  onClick={() => setMobileOpen(false)}
                  className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold shadow-xs transition-colors"
                >
                  + Nạp
                </Link>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-white/5">
                <span className="text-zinc-500 text-[11px]">Số dư ví:</span>
                <span className="font-bold text-white font-mono text-[13px]">
                  {new Intl.NumberFormat("vi-VN").format(user.balance || 0)}đ
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-zinc-800 text-zinc-400 flex items-center justify-center text-xs font-bold border border-white/10">
                  <Wallet className="w-3.5 h-3.5" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-zinc-300">Khách vãng lai</span>
                  <span className="text-[9px] text-zinc-500">Đăng nhập để nhận ưu đãi</span>
                </div>
              </div>
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold transition-colors"
              >
                <LogIn className="w-3 h-3" />
                <span>Đăng nhập</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* 3. Scrollable Navigation Menu */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 text-xs scrollbar-thin scrollbar-thumb-white/10">
        {/* Section 1: Primary Storefront & Core Flows */}
        <div>
          <div className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Khám phá &amp; Mua sắm
          </div>
          <div className="space-y-0.5">
            {/* 1. Tất cả sản phẩm */}
            <Link
              href="/"
              onClick={() => handleNavClick("/")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                pathname === "/"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Compass className={`w-4 h-4 ${pathname === "/" ? "text-blue-400" : "text-zinc-400"}`} />
                <span>Tất cả sản phẩm</span>
              </div>
              <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-md font-medium">
                Kho Live
              </span>
            </Link>

            {/* 2. Trung tâm Buff MXH */}
            <Link
              href="/buff"
              onClick={() => handleNavClick("/buff")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                pathname === "/buff"
                  ? "bg-pink-600/20 text-pink-300 border border-pink-500/30"
                  : "text-zinc-200 bg-white/[0.03] hover:text-white hover:bg-white/[0.08]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Share2 className="w-4 h-4 text-pink-400 shrink-0" />
                <span>Trung tâm Buff MXH</span>
              </div>
              <span className="text-[10px] bg-pink-500/20 text-pink-300 border border-pink-500/30 px-1.5 py-0.5 rounded-md font-bold">
                6 Kênh
              </span>
            </Link>

            {/* 3. Kiếm tiền CTV (0đ Vốn) */}
            <Link
              href={user?.isAffiliate ? "/dashboard/affiliate" : "/ctv"}
              onClick={() => handleNavClick(user?.isAffiliate ? "/dashboard/affiliate" : "/ctv")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors ${
                pathname?.startsWith("/ctv") || pathname?.startsWith("/dashboard/affiliate")
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Coins className={`w-4 h-4 ${pathname?.startsWith("/ctv") || pathname?.startsWith("/dashboard/affiliate") ? "text-blue-400" : "text-zinc-400"}`} />
                <span>Kiếm Tiền CTV</span>
              </div>
              <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-md font-medium">
                0đ Vốn
              </span>
            </Link>
          </div>
        </div>

        {/* Section 2: Dedicated Free Tools */}
        <div>
          <div className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400/90">
            Công cụ miễn phí
          </div>
          <div className="space-y-0.5">
            <Link
              href="/tools/prompt-master"
              onClick={() => handleNavClick("/tools/prompt-master")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors ${
                pathname === "/tools/prompt-master"
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Sparkles className={`w-4 h-4 ${pathname === "/tools/prompt-master" ? "text-emerald-400" : "text-emerald-400/80"}`} />
                <span>Prompt AI Master</span>
              </div>
              <span className="text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded-md font-bold">
                Free
              </span>
            </Link>
          </div>
        </div>

        {/* Section: AI Models & Dev APIs */}
        <div>
          <div className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Mô hình AI & Dev API
          </div>
          <div className="space-y-1">
            {/* ChatGPT Tree */}
            <div>
              <button
                type="button"
                onClick={() => toggleTree("chatgpt")}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-zinc-300 font-medium hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  {svgOpenAI}
                  <span className="text-xs font-medium">ChatGPT / OpenAI</span>
                </div>
                {openTrees.chatgpt ? (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                )}
              </button>
              {openTrees.chatgpt && (
                <div className="ml-4 pl-3 border-l border-white/10 space-y-0.5 mt-1">
                  <Link
                    href="/brand/chatgpt?type=account"
                    onClick={() => handleNavClick("/brand/chatgpt?type=account")}
                    className={`block py-1 px-2 rounded-md text-[11.5px] transition-colors ${
                      pathname === "/brand/chatgpt"
                        ? "text-blue-400 bg-blue-600/15 border border-blue-500/20 font-medium"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                    }`}
                  >
                    Tài khoản ChatGPT
                  </Link>
                  <Link
                    href="/brand/codex"
                    onClick={() => handleNavClick("/brand/codex")}
                    className={`block py-1 px-2 rounded-md text-[11.5px] transition-colors ${
                      pathname === "/brand/codex"
                        ? "text-blue-400 bg-blue-600/15 border border-blue-500/20 font-medium"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                    }`}
                  >
                    API Codex
                  </Link>
                </div>
              )}
            </div>

            {/* Claude Direct Link (5 gói API Claude) */}
            <Link
              href="/brand/claude"
              onClick={() => handleNavClick("/brand/claude")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/claude"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2">
                {svgClaude}
                <span className="text-xs font-medium">API Claude 5.5 / 5.6</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>

            {/* Gemini Link */}
            <Link
              href="/brand/gemini"
              onClick={() => handleNavClick("/brand/gemini")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/gemini"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2">
                {svgGemini}
                <span className="text-xs font-medium">Google Gemini</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>

            {/* Grok & Cursor AI Link */}
            <Link
              href="/brand/grok"
              onClick={() => handleNavClick("/brand/grok")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/grok"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2">
                <img
                  src="/images/raw_logos/grok.png"
                  alt="Grok AI"
                  width={18}
                  height={18}
                  className="w-[18px] h-[18px] rounded-[4px] object-cover shrink-0"
                />
                <span className="text-xs font-medium">Grok &amp; Cursor AI</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>

            {/* MUSE AI Link */}
            <Link
              href="/brand/muse"
              onClick={() => handleNavClick("/brand/muse")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/muse"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2">
                <img
                  src="/images/raw_logos/muse.png"
                  alt="MUSE AI"
                  width={18}
                  height={18}
                  className="w-[18px] h-[18px] rounded-[4px] object-cover shrink-0"
                />
                <span className="text-xs font-medium">MUSE AI</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>

            {/* DeepSeek API Link */}
            <Link
              href="/brand/deepseek"
              onClick={() => handleNavClick("/brand/deepseek")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/deepseek"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
                  <path
                    d="M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z"
                    fill="#4D6BFE"
                  />
                </svg>
                <span className="text-xs font-medium">API DeepSeek V4</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>

            {/* ElevenLabs AI Link */}
            <Link
              href="/brand/elevenlabs"
              onClick={() => handleNavClick("/brand/elevenlabs")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/elevenlabs"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
                  <rect width="24" height="24" rx="5" fill="#18122B" />
                  <path
                    d="M4.6035 0v24h4.9317V0zm9.8613 0v24h4.9317V0z"
                    fill="#A78BFA"
                    transform="translate(4.5, 4.5) scale(0.625)"
                  />
                </svg>
                <span className="text-xs font-medium">ElevenLabs Voice AI</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>

            {/* MiniMax AI Link */}
            <Link
              href="/brand/minimax"
              onClick={() => handleNavClick("/brand/minimax")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/minimax"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
                  <path
                    d="M11.43 3.92a.86.86 0 1 0-1.718 0v14.236a1.999 1.999 0 0 1-3.997 0V9.022a.86.86 0 1 0-1.718 0v3.87a1.999 1.999 0 0 1-3.997 0V11.49a.57.57 0 0 1 1.139 0v1.404a.86.86 0 0 0 1.719 0V9.022a1.999 1.999 0 0 1 3.997 0v9.134a.86.86 0 0 0 1.719 0V3.92a1.998 1.998 0 1 1 3.996 0v11.788a.57.57 0 1 1-1.139 0zm10.572 3.105a2 2 0 0 0-1.999 1.997v7.63a.86.86 0 0 1-1.718 0V3.923a1.999 1.999 0 0 0-3.997 0v16.16a.86.86 0 0 1-1.719 0V18.08a.57.57 0 1 0-1.138 0v2a1.998 1.998 0 0 0 3.996 0V3.92a.86.86 0 0 1 1.719 0v12.73a1.999 1.999 0 0 0 3.996 0V9.023a.86.86 0 1 1 1.72 0v6.686a.57.57 0 0 0 1.138 0V9.022a2 2 0 0 0-1.998-1.997"
                    fill="#F43F5E"
                  />
                </svg>
                <span className="text-xs font-medium">MiniMax Speech AI</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>

            {/* Higgsfield AI Link */}
            <Link
              href="/brand/higgsfield"
              onClick={() => handleNavClick("/brand/higgsfield")}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/higgsfield"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" className="shrink-0">
                  <rect width="20" height="20" rx="4.5" fill="#141C04" />
                  <path
                    d="M18.3498 9.83713L18.3339 9.65759C18.1831 7.93447 17.0963 4.69261 14.0816 4.69261C11.8445 4.69261 10.1545 6.97097 8.66311 8.97967C7.47302 10.5883 6.4419 11.9683 5.3073 11.9683C5.00574 11.9357 4.61708 11.7805 4.3792 11.4294C4.16497 11.1108 4.10948 10.7026 4.22046 10.2126C4.39489 9.43684 5.39463 8.7182 6.44963 7.95063C7.02864 7.54238 7.6238 7.10955 8.03634 6.69311C9.22643 5.5091 9.82932 4.65164 9.82932 3.2717C9.82932 1.89176 9.09157 1.20565 8.47276 0.911636C7.23514 0.323844 5.41851 0.666781 4.26026 1.69583C4.08583 1.85922 3.91117 2.01418 3.75243 2.16119C2.58622 3.23097 1.80094 3.95781 0 3.40232V5.63972C2.38791 6.72588 4.39512 4.65164 5.15675 3.69633C5.74372 3.06758 6.36253 2.70006 6.82283 2.70006H6.84671C7.05298 2.70825 7.22741 2.78995 7.35454 2.93696C7.56081 3.18204 7.64018 3.46786 7.60038 3.78622C7.51305 4.45594 6.83875 5.23967 5.60113 6.09713C4.14928 7.10159 1.7218 8.78374 1.53122 10.8987C1.3884 12.4177 2.15003 13.9365 3.34012 14.5243C6.11669 15.8798 7.80665 13.5444 9.5994 11.0783C10.9719 9.1756 12.273 7.37103 14.0818 7.37103C15.7081 7.37103 16.311 8.75916 16.311 9.63301V9.80459L16.1523 9.83713C12.2095 10.5558 10.0595 14.3611 10.0595 16.1167C10.0595 17.8724 11.5034 19.375 13.2804 19.375C15.359 19.375 17.9293 17.5458 18.3419 12.4013L18.3578 12.2136H20V9.83737H18.3498V9.83713ZM16.1998 12.4746C15.8826 15.5531 14.3513 16.9904 13.4232 16.9904C13.0027 16.9904 12.4158 16.631 12.4158 15.9615C12.4158 15.2104 13.5026 12.932 15.946 12.2543L16.2316 12.1808L16.1998 12.4748V12.4746Z"
                    fill="#D2F801"
                    transform="translate(2.5, 2.5) scale(0.75)"
                  />
                </svg>
                <span className="text-xs font-medium">Higgsfield Video AI</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>
          </div>
        </div>

        {/* Section: Apps & Tools */}
        <div>
          <div className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Ứng dụng Bản quyền
          </div>
          <div className="space-y-0.5">
            <Link
              href="/brand/youtube"
              onClick={() => handleNavClick("/brand/youtube")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/youtube"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0">
                <rect x="1" y="4" width="22" height="16" rx="5" fill="#FF0000" />
                <polygon points="10,8.5 16,12 10,15.5" fill="#FFFFFF" />
              </svg>
              <span className="font-medium text-xs">YouTube Premium</span>
            </Link>
            <Link
              href="/brand/netflix"
              onClick={() => handleNavClick("/brand/netflix")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/netflix"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              {svgNetflix}
              <span className="font-medium text-xs">Netflix Premium 4K</span>
            </Link>
            <Link
              href="/brand/canva"
              onClick={() => handleNavClick("/brand/canva")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/canva"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              {svgCanva}
              <span className="font-medium text-xs">Canva Pro</span>
            </Link>
            <Link
              href="/brand/capcut"
              onClick={() => handleNavClick("/brand/capcut")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/capcut"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              {svgCapCut}
              <span className="font-medium text-xs">CapCut Pro</span>
            </Link>
            <Link
              href="/brand/wink"
              onClick={() => handleNavClick("/brand/wink")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/wink"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <img
                src="/images/raw_logos/wink.png"
                alt="Wink VIP+"
                width={20}
                height={20}
                className="w-5 h-5 rounded-[5px] object-cover shrink-0 shadow-xs"
              />
              <span className="font-medium text-xs">Wink VIP+</span>
            </Link>
            <Link
              href="/brand/meitu"
              onClick={() => handleNavClick("/brand/meitu")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/meitu"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <img
                src="/images/raw_logos/meitu.png"
                alt="Meitu VIP"
                width={20}
                height={20}
                className="w-5 h-5 rounded-[5px] object-cover shrink-0 shadow-xs"
              />
              <span className="font-medium text-xs">Meitu VIP</span>
            </Link>
            <Link
              href="/brand/adobe"
              onClick={() => handleNavClick("/brand/adobe")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/adobe"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 136 116" fill="none" className="shrink-0">
                <path
                  fill="#FA0F00"
                  d="M48.787 88.855h19.82c-.09.105 8.617 20.771 8.617 20.967h18.385c.025.055-28.025-63.931-28.151-64.057C67.736 45.55 48.967 88.908 48.787 88.855zM7.71 6.471C7.755 6.398 7.854 109.536 7.854 109.68 7.997 109.814 50.923 6.444 50.798 6.471H7.71zM83.599 6.471c0 0 44.55 103.595 44.522 103.263 0 .144.03-103.003.03-103.263H83.599z"
                />
              </svg>
              <span className="font-medium text-xs">Adobe Creative Cloud</span>
            </Link>
            <Link
              href="/brand/figma"
              onClick={() => handleNavClick("/brand/figma")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/figma"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0">
                <path d="M8 24C10.2091 24 12 22.2091 12 20V16H8C5.79086 16 4 17.7909 4 20C4 22.2091 5.79086 24 8 24Z" fill="#0ACF83" />
                <path d="M4 12C4 9.79086 5.79086 8 8 8H12V16H8C5.79086 16 4 14.2091 4 12Z" fill="#A259FF" />
                <path d="M4 4C4 1.79086 5.79086 0 8 0H12V8H8C5.79086 8 4 6.20914 4 4Z" fill="#F24E1E" />
                <path d="M12 0H16C18.2091 0 20 1.79086 20 4C20 6.20914 18.2091 8 16 8H12V0Z" fill="#FF7262" />
                <path d="M20 12C20 14.2091 18.2091 16 16 16C13.7909 16 12 14.2091 12 12C12 9.79086 13.7909 8 16 8C18.2091 8 20 9.79086 20 12Z" fill="#1ABCFE" />
              </svg>
              <span className="font-medium text-xs">Figma Pro Edu 2 Năm</span>
            </Link>
            <Link
              href="/brand/duolingo"
              onClick={() => handleNavClick("/brand/duolingo")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/duolingo"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              {svgDuolingo}
              <span className="font-medium text-xs">Duolingo Super</span>
            </Link>
            <Link
              href="/brand/office"
              onClick={() => handleNavClick("/brand/office")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/office"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              {svgMS}
              <span className="font-medium text-xs">Microsoft 365</span>
            </Link>
            <Link
              href="/brand/windows"
              onClick={() => handleNavClick("/brand/windows")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/windows"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="shrink-0">
                <path d="M2.5 4.5L10.5 3.4V11.2H2.5V4.5ZM2.5 12.8H10.5V20.6L2.5 19.5V12.8ZM11.8 3.2L21.5 1.8V11.2H11.8V3.2ZM11.8 12.8H21.5V22.2L11.8 20.8V12.8Z" fill="#0078D7" />
              </svg>
              <span className="font-medium text-xs">Key Windows 10/11 Pro</span>
            </Link>
            <Link
              href="/brand/locket"
              onClick={() => handleNavClick("/brand/locket")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/locket"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <img
                src="/images/raw_logos/locket.png?v=2"
                alt="Locket Gold"
                className="w-4 h-4 rounded-[4px] object-cover shrink-0"
              />
              <span className="font-medium text-xs">Locket Gold</span>
            </Link>
            <Link
              href="/brand/zoom"
              onClick={() => handleNavClick("/brand/zoom")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/zoom"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <img
                src="/images/raw_logos/zoom.png"
                alt="Zoom Pro"
                width={18}
                height={18}
                className="w-[18px] h-[18px] rounded-[4px] object-cover shrink-0"
              />
              <span className="font-medium text-xs">Zoom Pro (100 Mem)</span>
            </Link>
            <Link
              href="/brand/grammarly"
              onClick={() => handleNavClick("/brand/grammarly")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/grammarly"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
                <path
                  d="M12 24H.032V12c0-3.314 1.341-6.314 3.504-8.486C5.703 1.344 8.694 0 12 0c3.305 0 6.297 1.344 8.463 3.514 2.164 2.172 3.505 5.172 3.505 8.486s-1.338 6.314-3.505 8.486C18.297 22.656 15.305 24 12 24m2.889-13.137-1.271 2.205h4.418c-.505 2.882-3.018 5.078-6.036 5.078-3.38 0-6.132-2.757-6.132-6.146S8.618 5.854 12 5.854c1.821 0 3.458.801 4.584 2.069l1.143-1.988c-1.493-1.418-3.506-2.29-5.725-2.29-4.6 0-8.332 3.74-8.332 8.355s3.73 8.354 8.332 8.354c4.603 0 8.332-3.739 8.332-8.354 0-.387-.029-.765-.079-1.137z"
                  fill="#15C39A"
                />
              </svg>
              <span className="font-medium text-xs">Grammarly AI Pro</span>
            </Link>
            <Link
              href="/brand/ilovepdf"
              onClick={() => handleNavClick("/brand/ilovepdf")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/brand/ilovepdf"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
                <path
                  d="M15.374 2.094c-1.347.65-2.356 1.744-3.094 2.985C11.095 3.087 9.21 1.47 6.356 1.47 3.501 1.47 0 3.894 0 7.987c0 4.145 3.458 6.109 5.171 7.218 1.831 1.185 4.955 3.339 7.11 7.325 2.154-3.986 5.278-6.14 7.109-7.325 1.287-.834 3.56-2.151 4.61-4.514Zm-.104 8.832V3.138l7.788 7.788H15.27z"
                  fill="#E5322D"
                />
              </svg>
              <span className="font-medium text-xs">iLovePDF Premium</span>
            </Link>
          </div>
        </div>

        {/* Section: Help, Lookup & Collapsible Dev Utilities */}
        <div>
          <div className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Hỗ trợ &amp; Tra cứu
          </div>
          <div className="space-y-0.5">
            <Link
              href="/lookup"
              onClick={() => handleNavClick("/lookup")}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
                pathname === "/lookup"
                  ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Tra cứu đơn hàng</span>
            </Link>

            {/* Collapsible: Check Quota API Key */}
            <div>
              <button
                type="button"
                onClick={() => toggleTree("quota")}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                  pathname === "/check-usage" || pathname === "/developer/usage"
                    ? "text-blue-400 font-medium bg-blue-600/10"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Activity className="w-3.5 h-3.5" />
                  <span>Check Quota API Key</span>
                </div>
                {openTrees.quota ||
                pathname === "/check-usage" ||
                pathname === "/developer/usage" ? (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                )}
              </button>
              {(openTrees.quota ||
                pathname === "/check-usage" ||
                pathname === "/developer/usage") && (
                <div className="ml-4 pl-3 border-l border-white/10 space-y-0.5 mt-1">
                  <Link
                    href="/check-usage"
                    onClick={() => handleNavClick("/check-usage")}
                    className={`flex items-center gap-2 px-2 py-1 rounded-md text-[11.5px] transition-colors ${
                      pathname === "/check-usage"
                        ? "text-blue-400 bg-blue-500/10 font-medium"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                    }`}
                  >
                    <Activity className="w-3 h-3 shrink-0" />
                    <span>Claude / Cursor</span>
                  </Link>
                  <Link
                    href="/developer/usage"
                    onClick={() => handleNavClick("/developer/usage")}
                    className={`flex items-center gap-2 px-2 py-1 rounded-md text-[11.5px] transition-colors ${
                      pathname === "/developer/usage"
                        ? "text-blue-400 bg-blue-500/10 font-medium"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                    }`}
                  >
                    <Database className="w-3 h-3 shrink-0" />
                    <span>Codex &amp; Logs</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Collapsible: Hướng dẫn cài đặt AI */}
            <div>
              <button
                type="button"
                onClick={() => toggleTree("devGuides")}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                  pathname?.startsWith("/huong-dan/")
                    ? "text-blue-400 font-medium bg-blue-600/10"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Hướng dẫn cài đặt AI</span>
                </div>
                {openTrees.devGuides || pathname?.startsWith("/huong-dan/") ? (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                )}
              </button>
              {(openTrees.devGuides || pathname?.startsWith("/huong-dan/")) && (
                <div className="ml-4 pl-3 border-l border-white/10 space-y-0.5 mt-1">
                  <Link
                    href="/huong-dan/api-claude"
                    onClick={() => handleNavClick("/huong-dan/api-claude")}
                    className={`flex items-center gap-2 px-2 py-1 rounded-md text-[11.5px] transition-colors ${
                      pathname === "/huong-dan/api-claude"
                        ? "text-blue-400 bg-blue-500/10 font-medium"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                    }`}
                  >
                    <BookOpen className="w-3 h-3 shrink-0" />
                    <span>Cấu hình API Claude</span>
                  </Link>
                  <Link
                    href="/huong-dan/codex"
                    onClick={() => handleNavClick("/huong-dan/codex")}
                    className={`flex items-center gap-2 px-2 py-1 rounded-md text-[11.5px] transition-colors ${
                      pathname === "/huong-dan/codex"
                        ? "text-blue-400 bg-blue-500/10 font-medium"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                    }`}
                  >
                    <Terminal className="w-3 h-3 shrink-0" />
                    <span>Kích hoạt Codex (App &amp; IDE)</span>
                  </Link>
                </div>
              )}
            </div>

            <a
              href="https://t.me/daitruongkocode"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Hỗ trợ &amp; Bảo hành</span>
            </a>
          </div>
        </div>
      </div>

      {/* 4. Footer Telegram */}
      <div className="p-3 border-t border-white/5 bg-[#080d1a] shrink-0">
        <a
          href="https://t.me/daitruongkocode"
          target="_blank"
          rel="noreferrer"
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white/[0.05] hover:bg-white/10 text-zinc-200 font-medium text-xs border border-white/10 transition-all"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <Send className="w-3.5 h-3.5 text-zinc-400" />
          <span>Hỗ trợ Telegram 24/7</span>
        </a>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar: Fixed on left, width 268px, slide animation */}
      <aside
        aria-label="Thanh điều hướng danh mục chính"
        className={`hidden lg:block fixed inset-y-0 left-0 w-[268px] z-40 transition-transform duration-300 ease-in-out ${
          isCollapsed ? "-translate-x-full" : "translate-x-0"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Floating Re-open Button when desktop sidebar is collapsed */}
      {isCollapsed && (
        <button
          type="button"
          onClick={toggleSidebar}
          title="Mở thanh danh mục (Ctrl+B)"
          className="hidden lg:flex fixed top-3 left-3 z-40 items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/95 dark:bg-[#0b1222]/95 border border-slate-700/80 dark:border-white/10 text-white text-xs font-semibold shadow-xl backdrop-blur-md hover:bg-slate-800 dark:hover:bg-slate-800 transition-all hover:scale-105 active:scale-95 animate-in fade-in zoom-in-95 duration-200"
        >
          <PanelLeftOpen className="w-4 h-4 text-blue-400" />
          <span>Mở Danh Mục</span>
          <kbd className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded text-zinc-400 font-mono">Ctrl+B</kbd>
        </button>
      )}

      {/* Mobile Drawer (with Backdrop overlay) */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
          isMobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
        {/* Drawer Panel */}
        <aside
          className={`absolute inset-y-0 left-0 w-[280px] max-w-[85vw] shadow-2xl transition-transform duration-300 ease-out ${
            isMobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebarContent}
        </aside>
      </div>
    </>
  );
}
