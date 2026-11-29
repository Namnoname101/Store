"use client";

import React from "react";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import {
  CATEGORY_WORKSPACE_META,
  ClarifyQuestion,
  CategoryType,
} from "@/lib/prompt-master-constants";

interface ClarifyStepProps {
  prompt: string;
  category: CategoryType;
  questions: ClarifyQuestion[];
  answers: Record<string, string>;
  onAnswerChange: (questionId: string, answer: string) => void;
  onSubmit: () => void;
  onSkip: () => void;
  onBack: () => void;
  isLoading: boolean;
}

/**
 * All-in-One Single-Screen Clarifier:
 * Renders all 2-3 follow-up data points simultaneously on a single sheet so the user
 * can tap chips or type custom context in seconds and hit "Tạo Master Prompt" in 1 click.
 */
export default function ClarifyStep({
  prompt,
  category = "general",
  questions,
  answers,
  onAnswerChange,
  onSubmit,
  onSkip,
  onBack,
  isLoading,
}: ClarifyStepProps) {
  const meta =
    CATEGORY_WORKSPACE_META[category] || CATEGORY_WORKSPACE_META.general;
  const total = questions.length;

  if (total === 0) {
    return (
      <div className="text-center py-8 space-y-4">
        <p className="text-sm text-muted-foreground">
          Ý tưởng đã đủ dữ liệu. Bấm nút bên dưới để tạo Master Prompt ngay!
        </p>
        <button
          type="button"
          onClick={onSubmit}
          disabled={isLoading}
          className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
        >
          {isLoading ? "Đang xử lý..." : "Tạo Master Prompt ngay"}
        </button>
      </div>
    );
  }

  const filledCount = questions.filter((q) => Boolean(answers[q.id]?.trim())).length;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleFormSubmit} className="space-y-5">
      {/* Header */}
      <div className="space-y-2 pb-4 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-foreground">
              {meta.clarifyTitle}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              Chọn nhanh gợi ý hoặc nhập thêm dữ kiện bên dưới (không bắt buộc điền hết), rồi bấm{" "}
              <strong className="text-foreground">Tạo Master Prompt</strong>.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-secondary border border-border text-xs font-mono text-muted-foreground tabular-nums shrink-0">
            Đã chọn {filledCount}/{total}
          </span>
        </div>

        <p className="text-xs text-muted-foreground italic truncate">
          Lệnh gốc: &ldquo;{prompt}&rdquo;
        </p>
      </div>

      {/* All Questions Rendered Together on One Sheet */}
      <div className="space-y-5">
        {questions.map((q, qIdx) => {
          const currentAnswer = answers[q.id] || "";
          const isCustomText =
            Boolean(currentAnswer) && !q.options.includes(currentAnswer);
          const optionCount = q.options.length;
          const optionGridClass =
            optionCount === 3
              ? "grid grid-cols-1 sm:grid-cols-3 gap-2"
              : "grid grid-cols-1 sm:grid-cols-2 gap-2";

          return (
            <div
              key={q.id || qIdx}
              className="rounded-xl border border-border/80 bg-secondary/20 p-3.5 sm:p-4 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 h-5 w-5 rounded-md bg-blue-600/15 text-blue-600 dark:text-blue-400 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                  {qIdx + 1}
                </span>
                <h4 className="text-sm font-semibold text-foreground leading-snug">
                  {q.question}
                </h4>
              </div>

              {/* Balanced Quick-Select Option Chips */}
              <div className={optionGridClass}>
                {q.options.map((opt, oIdx) => {
                  const isSelected = currentAnswer === opt;
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() =>
                        onAnswerChange(q.id, isSelected ? "" : opt)
                      }
                      className={`min-h-[44px] flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? "border-blue-500/60 bg-blue-600/12 text-foreground font-semibold"
                          : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-blue-500/35"
                      }`}
                    >
                      <span className="leading-snug">{opt}</span>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-muted-foreground/40"
                        }`}
                      >
                        {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Direct Custom Input Right Under Question */}
              <input
                type="text"
                placeholder={
                  q.placeholder ||
                  "Hoặc nhập dữ kiện riêng cho mục này (vd: ngân sách, đối tượng, yêu cầu thêm)..."
                }
                value={isCustomText ? currentAnswer : ""}
                onChange={(e) => onAnswerChange(q.id, e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-border bg-background/80 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-blue-500 focus:outline-none transition-colors"
              />
            </div>
          );
        })}
      </div>

      {/* Single Primary Submit Row */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border">
        <button
          type="button"
          onClick={onBack}
          disabled={isLoading}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Sửa lệnh gốc</span>
        </button>

        <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={onSkip}
            disabled={isLoading}
            className="min-h-[44px] text-xs font-medium text-muted-foreground hover:text-foreground transition-colors px-2 cursor-pointer"
          >
            Bỏ qua &amp; Tạo ngay
          </button>

          <button
            type="submit"
            disabled={isLoading}
            className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang tạo...</span>
              </>
            ) : (
              <>
                <span>Tạo Master Prompt</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
