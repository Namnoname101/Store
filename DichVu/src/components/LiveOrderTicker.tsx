"use client";

import React from "react";

const PLATFORM_STATUS_NOTICES = [
  "Hệ thống VietQR 24/7 NAPAS hoạt động bình thường",
  "Bàn giao tự động tức thì dưới 30 giây",
  "Bảo hành 1 đổi 1 minh bạch theo từng gói",
  "Nạp số dư ví tự động cộng thêm tới +5%",
  "Hỗ trợ kỹ thuật trực tuyến 24/7 qua Telegram",
];

export default function LiveOrderTicker() {
  return (
    <div className="bg-background border-b border-border py-1.5 overflow-hidden text-[11px] font-mono text-muted-foreground print:hidden select-none transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-4">
        {/* Restrained Monochrome Status Marker */}
        <div className="flex items-center gap-2 shrink-0 text-foreground tracking-[0.08em] uppercase font-semibold">
          <span className="h-1.5 w-1.5 rounded-full bg-foreground animate-pulse shrink-0" />
          <span className="whitespace-nowrap">NAPAS 24/7</span>
        </div>

        <div className="h-3 w-[1px] bg-border shrink-0" aria-hidden="true" />

        {/* Quiet Continuous Architectural Ticker */}
        <div className="relative overflow-hidden w-full [mask-image:linear-gradient(to_right,transparent_0,black_28px,black_calc(100%-28px),transparent_100%)]">
          <div className="animate-marquee flex items-center gap-8 tracking-wide">
            {PLATFORM_STATUS_NOTICES.concat(PLATFORM_STATUS_NOTICES).map((text, idx) => (
              <span
                key={idx}
                className="flex items-center gap-8 whitespace-nowrap text-muted-foreground"
              >
                <span>{text}</span>
                <span className="text-border" aria-hidden="true">
                  /
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* Desktop Minimal SLA Readout */}
        <div className="hidden lg:flex items-center gap-2 shrink-0 pl-4 border-l border-border text-muted-foreground tracking-[0.08em] uppercase">
          <span className="whitespace-nowrap">AUTO &lt; 30S</span>
        </div>
      </div>
    </div>
  );
}
