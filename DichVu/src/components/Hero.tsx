"use client";

import React from "react";

interface HeroProps {
  initialSearch?: string;
  totalProductsCount?: number;
}

export default function Hero({ initialSearch }: HeroProps = {}) {
  return (
    <section className="relative overflow-hidden py-10 sm:py-14 md:py-16 border-b border-white/[0.06] bg-[#060a12]">
      {/* Subtle Ambient Radial Lighting */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center -z-10">
        <div className="w-[600px] h-[300px] rounded-full bg-gradient-to-b from-blue-600/10 via-indigo-600/5 to-transparent blur-3xl opacity-70" />
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative text-center">
        <div className="flex flex-col items-center max-w-3xl mx-auto space-y-3.5">
          {/* Studio Category Tag */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-semibold text-zinc-400 tracking-wider uppercase">
            <span>Thương Mại Số &amp; Bản Quyền Chính Chủ</span>
          </div>

          {/* Display Headline */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
            Tài Nguyên MMO{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-sky-300 to-indigo-400">
              Giá Cả Siêu Rẻ
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm md:text-base text-zinc-400 max-w-2xl mx-auto leading-relaxed font-normal">
            Cung cấp API thế hệ mới (Claude 5.5/5.6, OpenAI GPT-6, Gemini 4 Argon) và tài khoản bản quyền chính chủ. Giao hàng tự động 24/7.
          </p>

          {/* 3 Core Pillars (Clean Typography, Micro-dots, Zero Emoji Noise) */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-3">
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.08] text-xs font-medium text-zinc-300 shadow-sm backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span>Kích hoạt tức thì (&lt;30s)</span>
            </div>
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.08] text-xs font-medium text-zinc-300 shadow-sm backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
              <span>Bảo hành chuẩn theo từng gói</span>
            </div>
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.08] text-xs font-medium text-zinc-300 shadow-sm backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
              <span>Tự động nạp ví &amp; thanh toán VietQR</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
