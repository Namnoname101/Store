"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ScrollReveal, SpotlightCard } from "@/components/motion/MotionPrimitives";

export default function ShowcaseBentoSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 w-full">
      {/* Seamless Edge-to-Edge 1px Swiss Hairline Grid (Zero Rainbow Boxes) */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
        {/* CELL 01 (Span 5): Touchless 3-Step Pipeline */}
        <ScrollReveal delay={0} className="lg:col-span-5">
          <SpotlightCard className="h-full p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                  01 // QUY TRÌNH KHÔNG CHẠM
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-foreground mt-1.5 text-balance">
                  Giao dịch tự động dưới 30 giây
                </h2>
              </div>
              <Link
                href="/preview/guide"
                className="text-xs font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors shrink-0"
              >
                <span>Demo</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-3 divide-x divide-border border border-border rounded-xl bg-background">
              {[
                { num: "01", title: "Chọn gói", sub: "Không cần chờ" },
                { num: "02", title: "VietQR", sub: "Đối soát 24/7" },
                { num: "03", title: "Nhận Key", sub: "Copy & .TXT" },
              ].map((step) => (
                <div key={step.num} className="p-3.5 flex flex-col justify-between gap-4">
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {step.num}
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-foreground">{step.title}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                      {step.sub}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SpotlightCard>
        </ScrollReveal>

        {/* CELL 02 (Span 4): Sculptural Monochrome Wallet +5% */}
        <ScrollReveal delay={0.06} className="lg:col-span-4">
          <SpotlightCard className="h-full p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                  02 // VÍ TỰ ĐỘNG
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-foreground mt-1.5 text-balance">
                  Thưởng cộng thêm nạp ví
                </h2>
              </div>
              <span className="font-display text-3xl sm:text-4xl font-extrabold tracking-tighter text-foreground leading-none shrink-0">
                +5%
              </span>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 divide-x divide-border border border-border rounded-xl bg-background">
                <div className="px-3.5 py-2.5">
                  <div className="text-[10.5px] font-mono text-muted-foreground">Từ 100.000đ</div>
                  <div className="font-mono font-bold text-foreground text-sm mt-0.5">+3% tự động</div>
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="text-[10.5px] font-mono text-muted-foreground">Từ 500.000đ</div>
                  <div className="font-mono font-bold text-foreground text-sm mt-0.5">+5% tự động</div>
                </div>
              </div>

              <Link
                href="/topup"
                className="min-h-[44px] w-full rounded-xl bg-foreground text-background hover:opacity-85 font-semibold text-xs flex items-center justify-center gap-1.5 transition-opacity active:scale-[0.98]"
              >
                <span>Nạp tiền vào ví ngay</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </SpotlightCard>
        </ScrollReveal>

        {/* CELL 03 (Span 3): Monochrome Utility Ledger */}
        <ScrollReveal delay={0.12} className="lg:col-span-3">
          <SpotlightCard className="h-full p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              03 // TIỆN ÍCH &amp; ĐỐI TÁC
            </div>

            <div className="divide-y divide-border border-y border-border">
              {[
                { href: "/tools", title: "Trạm Công Cụ Sinh Viên (Free)", sub: "AI→Word • Bìa • APA 7 • 60+ Prompt" },
                { href: "/tools/cuu-deadline", title: "AI Cứu Deadline & Humanize", sub: "Chia nhỏ việc • Phản biện • Khử mùi AI" },
                { href: "/check-usage", title: "Check Quota Key", sub: "Claude, Cursor, Codex" },
                { href: "/ctv", title: "Cộng Tác Viên 0đ", sub: "Hoa hồng 8% – 20%" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group min-h-[52px] flex items-center justify-between gap-2 py-2.5 transition-colors hover:text-foreground"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {item.sub}
                    </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                </Link>
              ))}
            </div>
          </SpotlightCard>
        </ScrollReveal>
      </div>
    </section>
  );
}
