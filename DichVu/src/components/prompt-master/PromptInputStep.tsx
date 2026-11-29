"use client";

import React, { useState } from "react";
import { ArrowRight, ChevronDown, Eraser, Loader2, SlidersHorizontal, Zap } from "lucide-react";
import {
  CategoryType,
  OutputFormatType,
  PROMPT_CATEGORIES,
  PromptDepthType,
  PromptLanguageType,
  TARGET_AI_OPTIONS,
  TargetAiType,
} from "@/lib/prompt-master-constants";

interface PromptInputStepProps {
  prompt: string;
  category: CategoryType;
  formatType?: OutputFormatType;
  targetAi?: TargetAiType;
  promptLanguage?: PromptLanguageType;
  depth?: PromptDepthType;
  onPromptChange: (value: string) => void;
  onCategoryChange: (value: CategoryType) => void;
  onFormatTypeChange?: (value: OutputFormatType) => void;
  onTargetAiChange?: (value: TargetAiType) => void;
  onPromptLanguageChange?: (value: PromptLanguageType) => void;
  onDepthChange?: (value: PromptDepthType) => void;
  onSubmit: () => void;
  onQuickGenerate?: () => void;
  isLoading: boolean;
}

const EXAMPLE_PROMPTS: Array<{
  category: CategoryType;
  label: string;
  text: string;
}> = [
  {
    category: "marketing",
    label: "Kịch bản TikTok bán hàng",
    text: "viết kịch bản video ngắn 60 giây bán khóa học tiếng anh ứng dụng cho người đi làm theo công thức AIDA",
  },
  {
    category: "content",
    label: "Bài viết SEO chuyên sâu",
    text: "viết bài chuẩn seo chuyên sâu phân tích xu hướng ai agent trong lập trình năm 2026",
  },
  {
    category: "coding",
    label: "API & Web Next.js 14",
    text: "xây dựng api xác thực đăng nhập jwt và refresh token cho nextjs 14 app router",
  },
  {
    category: "image",
    label: "Tạo ảnh Studio 8K",
    text: "chân dung cyberpunk chiến binh nữ samurai dưới mưa ánh sáng neon tokyo 8k lens 85mm f1.4",
  },
];

const SHORT_AI_LABELS: Record<TargetAiType, string> = {
  all: "Đa năng",
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  deepseek: "DeepSeek",
  cursor: "Cursor",
  codex: "Codex API",
};

const LANGUAGE_LABELS: Record<PromptLanguageType, string> = {
  bilingual: "Anh ➔ Việt",
  vi: "Thuần Việt",
  en: "English",
};

export default function PromptInputStep({
  prompt,
  category = "auto",
  formatType = "standard",
  targetAi = "all",
  promptLanguage = "bilingual",
  depth = "balanced",
  onPromptChange,
  onCategoryChange,
  onFormatTypeChange,
  onTargetAiChange,
  onPromptLanguageChange,
  onDepthChange,
  onSubmit,
  onQuickGenerate,
  isLoading,
}: PromptInputStepProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const isTooShort = prompt.trim().length > 0 && prompt.trim().length < 3;
  const isTooLong = prompt.length > 1000;
  const canSubmit = prompt.trim().length >= 3 && !isTooLong && !isLoading;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canSubmit) {
      e.preventDefault();
      onSubmit();
    }
  };

  const handleSelectExample = (ex: (typeof EXAMPLE_PROMPTS)[0]) => {
    onCategoryChange(ex.category);
    onPromptChange(ex.text);
    if (onFormatTypeChange) {
      onFormatTypeChange(ex.category === "coding" ? "system_rule" : "standard");
    }
  };

  const activeCategoryName =
    PROMPT_CATEGORIES.find((c) => c.id === category)?.name || "Tự động nhận diện";
  const activeAiName = SHORT_AI_LABELS[targetAi] || "Đa năng";

  return (
    <div className="space-y-4">
      {/* Main Minimal 1-Box Composer */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label htmlFor="prompt-input" className="font-semibold text-foreground">
            Nhập ý tưởng hoặc yêu cầu của bạn
          </label>
          <div className="flex items-center gap-3">
            {prompt.length > 0 && (
              <button
                type="button"
                onClick={() => onPromptChange("")}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <Eraser className="h-3 w-3" />
                <span>Xóa</span>
              </button>
            )}
            <span
              className={`font-mono text-xs tabular-nums ${
                isTooLong ? "text-rose-500 font-semibold" : "text-muted-foreground"
              }`}
            >
              {prompt.length} / 1000
            </span>
          </div>
        </div>

        <textarea
          id="prompt-input"
          rows={4}
          maxLength={1000}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Chỉ cần ghi 1 câu ngắn ý bạn muốn làm (vd: viết kịch bản TikTok bán mỹ phẩm, làm web bán hàng Next.js...)"
          className="w-full min-h-[120px] max-h-[300px] rounded-xl border border-border bg-background/70 p-3.5 sm:p-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-blue-500 focus:bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-y leading-relaxed"
        />

        {isTooShort && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Vui lòng nhập tối thiểu 3 ký tự để bắt đầu.
          </p>
        )}
        {isTooLong && (
          <p className="text-xs text-rose-500">
            Câu prompt vượt quá 1000 ký tự. Vui lòng rút gọn nội dung.
          </p>
        )}

        {/* Primary Action Row + Collapsible Advanced Trigger */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            aria-expanded={showAdvanced}
            className="min-h-[44px] sm:min-h-[40px] w-full sm:w-auto max-w-full min-w-0 inline-flex items-center justify-between sm:justify-start gap-2 rounded-xl border border-border bg-secondary/40 hover:bg-secondary/80 px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer self-start"
          >
            <span className="inline-flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
              <SlidersHorizontal className="h-3.5 w-3.5 text-blue-500 shrink-0" />
              <span className="min-w-0 truncate text-left">
                Tùy chỉnh: <strong className="text-foreground">{activeCategoryName}</strong> ·{" "}
                <strong className="text-foreground">{activeAiName}</strong> ·{" "}
                <strong className="text-foreground">{LANGUAGE_LABELS[promptLanguage]}</strong>
              </span>
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                showAdvanced ? "rotate-180" : ""
              }`}
            />
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {onQuickGenerate && (
              <button
                type="button"
                onClick={onQuickGenerate}
                disabled={!canSubmit}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/50 hover:bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title="Bỏ qua bước hỏi dữ kiện và xuất prompt ngay lập tức"
              >
                <Zap className="h-3.5 w-3.5 text-amber-500" />
                <span>Xuất ngay</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSubmit}
              disabled={!canSubmit}
              className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 text-xs sm:text-sm font-semibold active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang phân tích...</span>
                </>
              ) : (
                <>
                  <span>Nâng cấp Prompt</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Progressive Advanced Settings (Hidden by default so beginners only see 1 input + 1 click) */}
        <div
          className={
            showAdvanced
              ? "pt-4 border-t border-border/80 space-y-4 animate-in fade-in duration-150"
              : "hidden"
          }
        >
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-foreground">
              Lĩnh vực
            </span>
            <div role="group" aria-label="Chọn lĩnh vực" className="flex flex-wrap gap-1.5">
              {PROMPT_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onCategoryChange(cat.id)}
                    className={`min-h-[38px] inline-flex items-center px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "border-blue-500/60 bg-blue-600/12 text-blue-600 dark:text-blue-400 font-semibold"
                        : "border-border bg-secondary/35 text-muted-foreground hover:text-foreground hover:bg-secondary/75"
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          {onTargetAiChange && (
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-foreground">
                AI đích
              </span>
              <div role="group" aria-label="Chọn AI đích" className="flex flex-wrap gap-1.5">
                {TARGET_AI_OPTIONS.map((ai) => {
                  const active = targetAi === ai.id;
                  return (
                    <button
                      key={ai.id}
                      type="button"
                      onClick={() => onTargetAiChange(ai.id)}
                      className={`min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-blue-500/60 bg-blue-600/12 text-blue-600 dark:text-blue-400 font-semibold"
                          : "border-border bg-secondary/35 text-muted-foreground hover:text-foreground hover:bg-secondary/75"
                      }`}
                    >
                      {SHORT_AI_LABELS[ai.id] || ai.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {onPromptLanguageChange && (
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-foreground">
                  Ngôn ngữ đầu ra
                </span>
                <div className="inline-flex flex-wrap items-center rounded-xl border border-border bg-secondary/35 p-0.5 max-w-full">
                  {(
                    [
                      { id: "bilingual", label: "Anh ➔ Việt" },
                      { id: "vi", label: "Thuần Việt" },
                      { id: "en", label: "English" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onPromptLanguageChange(item.id)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        promptLanguage === item.id
                          ? "bg-card text-foreground shadow-xs font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {onDepthChange && (
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-foreground">
                  Độ chi tiết
                </span>
                <div className="inline-flex flex-wrap items-center rounded-xl border border-border bg-secondary/35 p-0.5 max-w-full">
                  {(
                    [
                      { id: "quick", label: "Nhanh gọn" },
                      { id: "balanced", label: "Cân bằng" },
                      { id: "deep", label: "Chuyên sâu" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onDepthChange(item.id)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        depth === item.id
                          ? "bg-card text-foreground shadow-xs font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(category === "coding" || targetAi === "cursor" || targetAi === "codex") &&
              onFormatTypeChange && (
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={() =>
                      onFormatTypeChange(
                        formatType === "system_rule" ? "standard" : "system_rule"
                      )
                    }
                    className={`min-h-[38px] px-3 py-1 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                      formatType === "system_rule"
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold"
                        : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Định dạng: {formatType === "system_rule" ? ".cursorrules" : "Chatbot"}
                  </button>
                </div>
              )}
          </div>
        </div>
      </div>

      {/* Compact Starter Examples Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          Thử nhanh:
        </span>
        {EXAMPLE_PROMPTS.map((ex, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSelectExample(ex)}
            className="min-h-[40px] sm:min-h-[36px] rounded-xl border border-border bg-card hover:border-blue-500/40 hover:bg-secondary/60 px-3 py-1.5 text-xs font-medium text-foreground transition-colors cursor-pointer"
          >
            {ex.label}
          </button>
        ))}
      </div>
    </div>
  );
}
