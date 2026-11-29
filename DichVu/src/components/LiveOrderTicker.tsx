"use client";

import React from "react";

export default function LiveOrderTicker() {
  return (
    <div className="bg-[#080d1a] border-b border-white/[0.06] py-1.5 px-4 text-[11px] text-zinc-400 select-none print:hidden transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Left: Understated Live Indicator */}
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="font-medium text-zinc-300">
            Hệ thống thanh toán tự động VietQR NAPAS hoạt động 24/7
          </span>
        </div>

        {/* Right: Studio Value Commitments (Subtle, Clean Typography) */}
        <div className="hidden md:flex items-center gap-4 text-zinc-400 font-medium">
          <span>Bàn giao tức thì &lt; 30s</span>
          <span className="text-zinc-600">·</span>
          <span>Bảo hành chuẩn chính sách từng gói</span>
          <span className="text-zinc-600">·</span>
          <span className="text-sky-400 font-semibold">Nạp ví thưởng +5%</span>
        </div>
      </div>
    </div>
  );
}
