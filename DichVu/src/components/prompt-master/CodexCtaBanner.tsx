"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, KeyRound } from "lucide-react";

export default function CodexCtaBanner() {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Sẵn sàng thực thi trực tiếp</span>
          </div>
          <h4 className="text-sm font-bold text-foreground">
            Thử nghiệm Master Prompt này trên Codex API
          </h4>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-lg">
            Nạp hạn mức API Credit cho Cursor &amp; Claude Code tự động qua VietQR chỉ từ{" "}
            <strong className="text-foreground">12.000đ</strong>. Không cần thẻ quốc tế, tương thích chuẩn OpenAI &amp; Anthropic.
          </p>
        </div>

        <Link
          href="/codex"
          className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors shrink-0"
        >
          <span>Nạp Codex API Credit</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
