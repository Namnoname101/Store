"use client";

import React, { useState, useEffect } from "react";
import { copyTextSafe } from "@/lib/clipboard";
import {
  Copy,
  Check,
  Download,
  RotateCcw,
  ExternalLink,
  Pencil,
  Eye,
} from "lucide-react";
import {
  CategoryType,
  TARGET_AI_OPTIONS,
  TargetAiType,
} from "@/lib/prompt-master-constants";

interface ResultStepProps {
  prompt: string;
  category?: CategoryType;
  targetAi?: TargetAiType;
  masterPrompt: string;
  isStreaming: boolean;
  hasError?: boolean;
  onRetry?: () => void;
  onReset: () => void;
  onUpdateMasterPrompt?: (value: string) => void;
}

const CHATBOT_SHORTCUTS = [
  { name: "ChatGPT", url: "https://chatgpt.com" },
  { name: "Claude", url: "https://claude.ai" },
  { name: "DeepSeek", url: "https://chat.deepseek.com" },
  { name: "Gemini", url: "https://gemini.google.com" },
];

export default function ResultStep({
  category,
  targetAi = "all",
  masterPrompt,
  isStreaming,
  hasError = false,
  onRetry,
  onReset,
  onUpdateMasterPrompt,
}: ResultStepProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [localPrompt, setLocalPrompt] = useState(masterPrompt);

  useEffect(() => {
    setLocalPrompt(masterPrompt);
    if (isStreaming) {
      setIsEditing(false);
    }
  }, [masterPrompt, isStreaming]);

  const activeText = onUpdateMasterPrompt ? masterPrompt : localPrompt;

  const handleEditChange = (nextVal: string) => {
    setLocalPrompt(nextVal);
    if (onUpdateMasterPrompt) {
      onUpdateMasterPrompt(nextVal);
    }
  };

  const handleCopy = async () => {
    try {
      await copyTextSafe(activeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const isCoding = category === "coding";
  const targetAiObj = TARGET_AI_OPTIONS.find((a) => a.id === targetAi);

  const handleDownload = () => {
    const blob = new Blob([activeText], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = isCoding ? ".cursorrules" : `master-prompt-${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const charCount = activeText.length;
  const approxTokens = Math.max(0, Math.round(charCount / 3.8));

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3.5 border-b border-border">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-foreground">
            {hasError
              ? "Master Prompt chưa hoàn tất"
              : isStreaming
              ? "Đang tạo Master Prompt"
              : "Master Prompt Hoàn Chỉnh"}
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5 tabular-nums">
            {hasError
              ? "Bấm thử lại để tạo lại từ yêu cầu hiện tại"
              : isStreaming
              ? "Đang viết theo thời gian thực..."
              : `sẵn sàng copy & dán vào AI · ~${approxTokens} tokens (${charCount} ký tự)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {hasError && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              Thử lại
            </button>
          )}

          {!isStreaming && !hasError && Boolean(activeText) && (
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className="min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/50 hover:bg-secondary px-3 py-2 text-xs font-medium text-foreground whitespace-nowrap transition-colors cursor-pointer"
            >
              {isEditing ? (
                <>
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                  <span>Xem chuẩn</span>
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5 shrink-0" />
                  <span>Sửa tay</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            disabled={!activeText || isStreaming || hasError}
            className={`min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              copied
                ? "bg-emerald-600 text-white"
                : "bg-blue-600 hover:bg-blue-500 text-white"
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 stroke-[3] shrink-0" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span>Sao chép 1-Click</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!activeText || isStreaming || hasError}
            className="min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card hover:bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>{isCoding ? "Tải .cursorrules" : "Tải .md"}</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={isStreaming}
            className="min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card hover:bg-secondary px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40"
            title="Làm câu mới"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Mới</span>
          </button>
        </div>
      </div>

      {/* Quick Chatbot Launch Strip */}
      {!hasError && (
        <div className="rounded-xl border border-border bg-secondary/35 p-3 text-xs space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-muted-foreground font-medium">
              {copied ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Đã chép vào bộ nhớ tạm — mở AI bạn muốn dùng rồi dán ngay:
                </span>
              ) : (
                <span>
                  Bấm <strong className="text-foreground">Sao chép 1-Click</strong> rồi dán thẳng vào khung chat của AI:
                </span>
              )}
            </p>

            <div className="flex items-center gap-1.5 flex-wrap">
              {CHATBOT_SHORTCUTS.map((bot) => (
                <a
                  key={bot.name}
                  href={bot.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:border-blue-500/40 hover:bg-secondary transition-colors"
                >
                  <span>{bot.name}</span>
                  <ExternalLink className="h-3 w-3 text-muted-foreground" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Target Info Tag */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>
          Tối ưu cho: <strong className="text-foreground">{targetAiObj?.name || "Đa năng"}</strong>
        </span>
        {targetAiObj?.badge && (
          <span className="font-mono text-xs text-muted-foreground">
            {targetAiObj.badge}
          </span>
        )}
      </div>

      {/* Result Display or Direct Edit Mode */}
      {isEditing ? (
        <textarea
          value={activeText}
          onChange={(e) => handleEditChange(e.target.value)}
          rows={16}
          className="w-full rounded-xl border border-blue-500/40 bg-slate-950 p-4 sm:p-5 font-mono text-xs sm:text-sm text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-y"
        />
      ) : (
        <div className="relative rounded-xl border border-slate-800 bg-slate-950 p-4 sm:p-5 font-mono text-xs sm:text-sm text-slate-100 leading-relaxed overflow-x-auto whitespace-pre-wrap selection:bg-blue-500/30 max-h-[560px] overflow-y-auto">
          {activeText}
          {isStreaming && (
            <span className="inline-block h-4 w-1.5 bg-blue-400 animate-pulse ml-0.5 align-middle" />
          )}
        </div>
      )}
    </div>
  );
}
