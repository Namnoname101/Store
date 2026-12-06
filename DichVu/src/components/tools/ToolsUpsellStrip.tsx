"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { SpotlightCard } from "@/components/motion/MotionPrimitives";

export type ToolsUpsellContext = "prompt" | "deadline" | "word" | "template";

interface UpsellProduct {
  label: string;
  sub: string;
  href: string;
}

const UPSELL_CONFIG: Record<
  ToolsUpsellContext,
  { heading: string; desc: string; items: UpsellProduct[] }
> = {
  prompt: {
    heading: "Chạy mượt trọn bộ Prompt này với AI thế hệ mới",
    desc: "Nâng cấp bản quyền chính chủ giá sinh viên tại KhoDEE — không giới hạn lượt, giữ lịch sử riêng tư.",
    items: [
      { label: "ChatGPT Plus (GPT-6 / o3)", sub: "Suy luận sâu & Code", href: "/#catalog" },
      { label: "Gemini 4 Argon + 5TB", sub: "Đọc PDF dài 2M tokens", href: "/products/gemini-pro-5tb-1-nam-slot-chinh-chu" },
      { label: "Claude 5.5 / 5.6 API", sub: "Viết luận & Coding chuẩn", href: "/#catalog" },
    ],
  },
  deadline: {
    heading: "Cần chạy AI sâu hơn & không giới hạn lượt mỗi giờ?",
    desc: "Mở khóa Gemini 4 Argon, ChatGPT GPT-6 / o3 hoặc Quizlet Plus để cày deadline xuyên đêm.",
    items: [
      { label: "Gemini 4 Argon • 5TB Cloud", sub: "Tóm tắt giáo trình siêu nhanh", href: "/products/gemini-pro-5tb-1-nam-slot-chinh-chu" },
      { label: "ChatGPT Plus (GPT-6 / o3)", sub: "Phản biện & Paraphrase sâu", href: "/#catalog" },
      { label: "Quizlet Plus 1 Tháng", sub: "Ôn thi không giới hạn", href: "/products/quizlet-plus-1-thang" },
    ],
  },
  word: {
    heading: "Tối ưu trọn quy trình Tiểu luận & Báo cáo đại học",
    desc: "Mở file .docx mượt trên Office 365 bản quyền và thiết kế slide đẹp chuẩn Pro trên Canva.",
    items: [
      { label: "Microsoft Office 365", sub: "Word / PowerPoint / Excel bản quyền", href: "/products/office-365-1-nam" },
      { label: "Canva Pro Full Mail", sub: "Slide thuyết trình & Magic AI", href: "/products/canva-pro-1-thang" },
      { label: "Gemini 4 Argon + 5TB", sub: "Lưu trữ & Nghiên cứu NCKH", href: "/products/gemini-pro-5tb-1-nam-slot-chinh-chu" },
    ],
  },
  template: {
    heading: "Mở khóa toàn bộ tính năng Pro cho Slide & Tài liệu của bạn",
    desc: "Dùng Canva Pro không dính watermark và Office 365 chính chủ cho mọi bài tập nhóm.",
    items: [
      { label: "Canva Pro 1 Tháng / 12 Tháng", sub: "Mở 100% mẫu slide & thành phần Pro", href: "/products/canva-pro-1-thang" },
      { label: "Office 365 Bản Quyền", sub: "Chỉnh sửa Word / CV mượt mà", href: "/products/office-365-1-nam" },
      { label: "CapCut Pro 30 Ngày", sub: "Dựng video bài tập nhóm siêu nhanh", href: "/products/capcut-pro-30-ngay" },
    ],
  },
};

export default function ToolsUpsellStrip({ context }: { context: ToolsUpsellContext }) {
  const cfg = UPSELL_CONFIG[context];

  return (
    <SpotlightCard className="mt-10 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-foreground" />
            <span>Gợi ý học tập tại KhoDEE</span>
          </div>
          <h3 className="text-sm sm:text-base font-bold text-foreground">
            {cfg.heading}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {cfg.desc}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 lg:min-w-[460px]">
          {cfg.items.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="group min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 hover:bg-secondary hover:border-foreground/30 px-3 py-2.5 transition-all"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-foreground truncate">
                  {item.label}
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  {item.sub}
                </div>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </Link>
          ))}
        </div>
      </div>
    </SpotlightCard>
  );
}
