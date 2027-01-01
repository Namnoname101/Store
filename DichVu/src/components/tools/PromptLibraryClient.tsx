"use client";
import { copyTextSafe } from "@/lib/clipboard";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Copy,
  Search,
  Star,
  X,
  SlidersHorizontal,
  Sparkles,
  RotateCcw,
  Wand2,
} from "lucide-react";
import {
  SpotlightCard,
  SPRING_SNAPPY,
  EASE_EXPO,
} from "@/components/motion/MotionPrimitives";
import ToolsShell from "@/components/tools/ToolsShell";
import ToolsUpsellStrip from "@/components/tools/ToolsUpsellStrip";
import ToolsAttributionFooter from "@/components/tools/ToolsAttributionFooter";
import {
  buildAiLaunchUrl,
  interpolatePrompt,
  PROMPT_CATEGORY_META,
  STUDENT_PROMPTS,
  type PromptCategoryId,
  type StudentPromptItem,
  type VisualPreset,
} from "@/lib/tools/student-prompts";

const STORAGE_KEY = "khodee-saved-prompts-v1";

const SOURCES = [
  { name: "Awesome ChatGPT Prompts", href: "https://prompts.chat" },
  { name: "PromptLibrary.education", href: "https://promptlibrary.education" },
  { name: "FlowGPT", href: "https://flowgpt.com" },
  { name: "PromptHero", href: "https://prompthero.com" },
  { name: "Onter", href: "https://onter.vn" },
  { name: "PromptLib", href: "https://promptlib.vn" },
];

const LEVEL_BADGE: Record<StudentPromptItem["level"], string> = {
  Master:
    "border-foreground/30 bg-foreground text-background font-bold",
  Pro:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold",
  "Thực chiến":
    "border-border bg-secondary text-foreground font-medium",
};

function VisualCardArt({ preset }: { preset: VisualPreset }) {
  const accent2 = preset.secondaryAccent || "#ffffff";
  return (
    <div
      className="relative h-40 overflow-hidden p-4 text-white select-none"
      style={{ background: preset.gradient }}
    >
      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full blur-2xl opacity-35"
        style={{ background: preset.accent }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 -bottom-10 h-32 w-32 rounded-full blur-2xl opacity-25"
        style={{ background: accent2 }}
      />

      {/* Distinct architectural pattern per style */}
      {preset.pattern === "grid" && (
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
      )}

      {preset.pattern === "studio" && (
        <div aria-hidden="true" className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center justify-center">
          <div className="h-24 w-24 rounded-full border border-white/25 flex items-center justify-center">
            <div
              className="h-14 w-14 rounded-full border-2 border-white/60 shadow-inner"
              style={{ background: `radial-gradient(circle at 30% 30%, ${preset.accent}, transparent 75%)` }}
            />
          </div>
        </div>
      )}

      {preset.pattern === "isometric" && (
        <div aria-hidden="true" className="absolute right-7 top-7 flex gap-2 rotate-[-18deg] skew-x-12">
          <div className="h-14 w-14 rounded-xl border border-white/40 backdrop-blur-xs" style={{ backgroundColor: `${preset.accent}33` }} />
          <div className="h-14 w-14 mt-5 rounded-xl border border-white/30 backdrop-blur-xs" style={{ backgroundColor: `${accent2}2b` }} />
        </div>
      )}

      {preset.pattern === "frames" && (
        <div aria-hidden="true" className="absolute right-5 top-8 grid grid-cols-2 gap-1.5 w-28 opacity-85">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-9 rounded-md border border-white/35 bg-white/10 flex items-end p-1 font-mono text-[8px] text-white/75"
            >
              0{n + 1}
            </div>
          ))}
        </div>
      )}

      {preset.pattern === "split" && (
        <div aria-hidden="true" className="absolute right-4 top-6 bottom-6 w-28 rounded-xl border border-white/30 bg-white/10 backdrop-blur-sm p-2.5 flex flex-col justify-between">
          <div className="h-1.5 w-10 rounded-full" style={{ backgroundColor: preset.accent }} />
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-white/35" />
            <div className="h-1.5 w-2/3 rounded-full bg-white/20" />
          </div>
        </div>
      )}

      {(preset.pattern === "orb" || !preset.pattern) && (
        <div
          aria-hidden="true"
          className="absolute right-8 top-6 h-24 w-24 rounded-full border border-white/30 shadow-lg"
          style={{
            background: `radial-gradient(circle at 32% 28%, ${accent2}dd, ${preset.accent}88 55%, transparent 80%)`,
          }}
        />
      )}

      {/* Top technical specs */}
      <div className="relative z-10 flex items-center justify-between font-mono text-[10px] tracking-widest text-white/90">
        <span className="rounded-md bg-black/35 border border-white/15 px-2 py-0.5 backdrop-blur-sm">
          {preset.badge}
        </span>
        <span className="rounded-md bg-black/35 border border-white/15 px-2 py-0.5 backdrop-blur-sm">
          --ar {preset.ratio}
        </span>
      </div>

      {/* Bottom style tag & swatch dots */}
      <div className="absolute bottom-3.5 left-4 right-4 z-10 flex items-center justify-between">
        <span className="font-mono text-[10px] font-semibold tracking-widest text-white/85 uppercase">
          {preset.styleTag}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-white/60" style={{ backgroundColor: preset.accent }} />
          <span className="h-2.5 w-2.5 rounded-full border border-white/60" style={{ backgroundColor: accent2 }} />
        </span>
      </div>
    </div>
  );
}

function getPromptPreviewSnippet(item: StudentPromptItem): string {
  const lines = item.template
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.slice(0, 4).join("\n");
}

function renderFormattedPrompt(
  template: string,
  values: Record<string, string>,
  variables: StudentPromptItem["variables"]
) {
  const lines = template.split("\n");
  return lines.map((line, lineIdx) => {
    const isSectionHeader = /^#\s+/.test(line.trim());
    const chunks = line.split(/(\{\{[^{}]+\}\})/g);
    return (
      <div
        key={lineIdx}
        className={
          isSectionHeader
            ? "mt-3 first:mt-0 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400"
            : "min-h-[1.2em]"
        }
      >
        {chunks.map((chunk, ci) => {
          const match = /^\{\{([^{}]+)\}\}$/.exec(chunk);
          if (!match) return <React.Fragment key={ci}>{chunk}</React.Fragment>;
          const variable = variables.find((v) => v.key === match[1]);
          if (!variable) return <React.Fragment key={ci}>{chunk}</React.Fragment>;
          const isFilled = Boolean(values[variable.key]?.trim());
          return (
            <span
              key={ci}
              className={
                isFilled
                  ? "rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1 py-0.5 font-semibold text-foreground"
                  : "rounded-md bg-amber-500/15 border border-amber-500/30 px-1 py-0.5 font-medium text-amber-800 dark:text-amber-300"
              }
            >
              {interpolatePrompt(chunk, values, variables)}
            </span>
          );
        })}
      </div>
    );
  });
}

function Workbench({
  item,
  onClose,
}: {
  item: StudentPromptItem;
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  const prompt = useMemo(
    () => interpolatePrompt(item.template, values, item.variables),
    [item, values]
  );

  const filledCount = useMemo(
    () => item.variables.filter((v) => Boolean(values[v.key]?.trim())).length,
    [item.variables, values]
  );

  const wordCount = useMemo(
    () => prompt.trim().split(/\s+/).filter(Boolean).length,
    [prompt]
  );

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = oldOverflow;
      previous?.focus();
    };
  }, [onClose]);

  const fillExamples = () => {
    const next: Record<string, string> = {};
    for (const v of item.variables) {
      next[v.key] = v.defaultValue || v.placeholder.replace(/^Ví dụ:\s*/i, "");
    }
    setValues(next);
    setNotice("Đã điền nhanh dữ liệu mẫu thực tế — bạn có thể sửa lại theo đề bài của mình.");
  };

  const copyPrompt = async () => {
    try {
      await copyTextSafe(prompt);
      setCopied(true);
      setNotice("Đã sao chép trọn bộ Master Prompt vào bộ nhớ tạm!");
      window.setTimeout(() => setCopied(false), 2000);
      return true;
    } catch {
      setNotice("Không thể sao chép tự động. Hãy bôi đen phần xem trước để copy.");
      return false;
    }
  };

  const openGemini = async () => {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    if (await copyPrompt()) {
      if (tab) {
        tab.location.href = buildAiLaunchUrl("gemini", prompt);
      } else {
        setNotice("Đã copy prompt! Mở gemini.google.com rồi dán (Ctrl+V) nhé.");
      }
    } else {
      tab?.close();
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 backdrop-blur-xs p-0 sm:items-center sm:p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workbench-title"
        initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? {} : { opacity: 0, y: 16, scale: 0.98 }}
        transition={SPRING_SNAPPY}
        className="max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-t-3xl border border-border bg-background p-5 shadow-2xl outline-none sm:rounded-3xl sm:p-7"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {PROMPT_CATEGORY_META[item.category].label}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-mono ${LEVEL_BADGE[item.level]}`}
              >
                {item.level}
              </span>
              <span className="rounded-md border border-border bg-secondary px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
                {wordCount} từ • {filledCount}/{item.variables.length} ô đã điền
              </span>
            </div>
            <h2
              id="workbench-title"
              className="text-xl sm:text-2xl font-bold tracking-tight text-foreground"
            >
              {item.title}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {item.summary}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-h-[44px] min-w-[44px] shrink-0 inline-flex items-center justify-center rounded-xl border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body 2-column Workbench */}
        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Left: Variable Inputs */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground inline-flex items-center gap-1.5">
                <SlidersHorizontal className="h-4 w-4" />
                <span>Tùy chỉnh đầu vào ({item.variables.length})</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={fillExamples}
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-2.5 text-[11px] font-semibold text-foreground hover:bg-secondary/80 transition-colors"
                >
                  <Wand2 className="h-3 w-3" />
                  <span>Điền mẫu</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setValues({});
                    setNotice("");
                  }}
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {item.variables.map((variable) => (
                <label key={variable.key} className="block space-y-1.5">
                  <span className="flex items-center justify-between text-xs font-semibold text-foreground">
                    <span>{variable.label}</span>
                    {variable.defaultValue && !values[variable.key]?.trim() && (
                      <span className="font-mono text-[10px] font-normal text-muted-foreground">
                        Mặc định sẵn
                      </span>
                    )}
                  </span>
                  <textarea
                    rows={item.variables.length <= 2 ? 4 : 2}
                    value={values[variable.key] || ""}
                    onChange={(event) =>
                      setValues((old) => ({
                        ...old,
                        [variable.key]: event.target.value,
                      }))
                    }
                    placeholder={variable.placeholder}
                    className="w-full resize-y rounded-xl border border-border bg-card p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none transition-colors"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Right: Structured Live Prompt Preview */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-bold text-foreground inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-emerald-500" />
                <span>Master Prompt hoàn chỉnh</span>
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground">
                Tự cập nhật khi gõ
              </span>
            </div>

            <div className="flex-1 max-h-[380px] overflow-y-auto rounded-2xl border border-border bg-card p-4 sm:p-5 text-xs sm:text-[13px] leading-relaxed text-foreground/95 font-sans shadow-inner">
              {renderFormattedPrompt(item.template, values, item.variables)}
            </div>

            {/* Action Buttons */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyPrompt}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-xs sm:text-sm font-bold text-background hover:opacity-90 transition-all active:scale-[0.98]"
              >
                <motion.span
                  key={copied ? "check" : "copy"}
                  initial={reduceMotion ? false : { scale: 0.7 }}
                  animate={{ scale: 1 }}
                  transition={SPRING_SNAPPY}
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </motion.span>
                <span>{copied ? "Đã sao chép!" : "Copy Master Prompt"}</span>
              </button>

              <a
                href={buildAiLaunchUrl("chatgpt", prompt)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-border bg-card hover:bg-secondary px-3.5 text-xs font-semibold text-foreground transition-colors"
              >
                <span>Mở ChatGPT (GPT-6)</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>

              <a
                href={buildAiLaunchUrl("claude", prompt)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-border bg-card hover:bg-secondary px-3.5 text-xs font-semibold text-foreground transition-colors"
              >
                <span>Mở Claude 5.5</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>

              <button
                type="button"
                onClick={openGemini}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-border bg-card hover:bg-secondary px-3.5 text-xs font-semibold text-foreground transition-colors"
              >
                <span>Copy &amp; Mở Gemini 4 Argon</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {notice && (
              <p
                role="status"
                className="mt-2.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium"
              >
                {notice}
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function PromptLibraryClient() {
  const [category, setCategory] = useState<PromptCategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [active, setActive] = useState<StudentPromptItem | null>(null);
  const [quickCopiedId, setQuickCopiedId] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(stored)) {
        setSaved(stored.filter((x) => typeof x === "string"));
      }
    } catch {
      // ignore storage failure
    }
  }, []);

  const toggleSaved = (id: string) => {
    setSaved((old) => {
      const next = old.includes(id)
        ? old.filter((x) => x !== id)
        : [...old, id];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleQuickCopy = async (item: StudentPromptItem) => {
    const rendered = interpolatePrompt(item.template, {}, item.variables);
    try {
      await copyTextSafe(rendered);
      setQuickCopiedId(item.id);
      window.setTimeout(() => setQuickCopiedId(null), 1800);
    } catch {
      setActive(item);
    }
  };

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("vi");
    return STUDENT_PROMPTS.filter(
      (item) =>
        (category === "all" || item.category === category) &&
        (!onlySaved || saved.includes(item.id)) &&
        (!term ||
          [item.title, item.summary, item.template, ...item.tags]
            .join(" ")
            .toLocaleLowerCase("vi")
            .includes(term))
    );
  }, [category, query, onlySaved, saved]);

  return (
    <ToolsShell
      badge="Kho Master Prompt • 60 Mẫu Thực Chiến"
      title="Kho Prompt Thực Chiến Sinh Viên"
      subtitle="60 bộ Master Prompt chuẩn kỹ thuật (có Vai trò chuyên gia, quy trình từng bước & chống văn máy) cho Tiểu luận, Slide, IELTS/TOEIC, Đồ án IT, CV thực tập và Tạo ảnh Art Direction — điền biến trực tiếp và mở thẳng AI trong 1 click."
      activePath="/tools/kho-prompt"
    >
      <section aria-label="Tìm và lọc prompt">
        {/* Search + Saved filter */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Tìm prompt</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm nhanh: đề cương tiểu luận, SPSS, IELTS Task 2, Debug, CV ATS, Poster, 3D..."
              className="min-h-[48px] w-full rounded-xl border border-border bg-card pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-foreground/50 transition-colors"
            />
          </label>
          <button
            type="button"
            aria-pressed={onlySaved}
            onClick={() => setOnlySaved(!onlySaved)}
            className={`min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border px-4 text-xs sm:text-sm font-semibold transition-colors ${
              onlySaved
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-foreground hover:bg-secondary"
            }`}
          >
            <Star className={`h-4 w-4 ${onlySaved ? "fill-current" : ""}`} />
            <span>Đã lưu</span>
            <span className="rounded-md bg-background/15 px-1.5 py-0.5 font-mono text-[11px]">
              {saved.length}
            </span>
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Danh mục">
          {(
            [
              { id: "all" as const, label: `Tất cả (${STUDENT_PROMPTS.length})` },
              ...Object.entries(PROMPT_CATEGORY_META).map(([id, meta]) => ({
                id: id as PromptCategoryId,
                label: meta.label,
              })),
            ] as const
          ).map((cat) => {
            const isActive = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setCategory(cat.id)}
                className={`relative min-h-[42px] rounded-full px-4 text-xs font-semibold transition-colors ${
                  isActive
                    ? "text-background"
                    : "border border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={reduceMotion ? undefined : "prompt-cat-pill"}
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-foreground"
                  />
                )}
                <span className="relative z-10">{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Section Header */}
        <div className="mb-5 mt-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              Thư viện Master Prompt / {String(filtered.length).padStart(2, "0")} mẫu
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground">
              {category === "all"
                ? "Tất cả mẫu Prompt chuyên sâu"
                : PROMPT_CATEGORY_META[category].label}
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
              {category === "all"
                ? "Mỗi prompt có khung Vai trò – Quy trình – Ràng buộc chuẩn xác, điền trực tiếp đề bài của bạn rồi chạy."
                : PROMPT_CATEGORY_META[category].description}
            </p>
          </div>
        </div>

        {/* Prompt Cards Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 p-10 text-center space-y-3">
            <p className="text-sm font-medium text-muted-foreground">
              Chưa tìm thấy prompt phù hợp. Hãy thử từ khóa khác hoặc xem lại tất cả danh mục.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setOnlySaved(false);
              }}
              className="min-h-[42px] rounded-xl border border-border bg-secondary px-4 text-xs font-semibold text-foreground hover:bg-secondary/80"
            >
              Xem lại toàn bộ 60 prompt
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item, idx) => {
              const isSaved = saved.includes(item.id);
              const isCopied = quickCopiedId === item.id;
              return (
                <motion.div
                  key={item.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min(idx * 0.02, 0.2),
                    ease: EASE_EXPO,
                  }}
                >
                  <SpotlightCard className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card hover:border-foreground/35 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
                    {item.visualPreset && (
                      <VisualCardArt preset={item.visualPreset} />
                    )}

                    <div className="flex flex-1 flex-col p-5">
                      {/* Top row: Category + Level + Save */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground truncate">
                            {PROMPT_CATEGORY_META[item.category].label}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] leading-none ${LEVEL_BADGE[item.level]}`}
                          >
                            {item.level}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`${isSaved ? "Bỏ lưu" : "Lưu"} ${item.title}`}
                          aria-pressed={isSaved}
                          onClick={() => toggleSaved(item.id)}
                          className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                        >
                          <Star
                            className={`h-4 w-4 ${
                              isSaved ? "fill-amber-400 text-amber-400" : ""
                            }`}
                          />
                        </button>
                      </div>

                      {/* Title & Summary */}
                      <h3 className="mt-2 text-base font-bold leading-snug tracking-tight text-foreground">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                        {item.summary}
                      </p>

                      {/* Real Structured Prompt Code Preview */}
                      <div className="mt-3.5 flex-1 rounded-xl border border-border/80 bg-secondary/45 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground overflow-hidden">
                        <pre className="whitespace-pre-wrap line-clamp-4 font-mono text-[10.5px] text-foreground/80">
                          {getPromptPreviewSnippet(item)}
                        </pre>
                      </div>

                      {/* Variable count + Models */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                          {item.variables.length} ô tùy chỉnh
                        </span>
                        {item.targetModels.slice(0, 2).map((model) => (
                          <span
                            key={model}
                            className="rounded-md bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                          >
                            {model}
                          </span>
                        ))}
                      </div>

                      {/* Bottom Actions: Quick Copy + Open Workbench */}
                      <div className="mt-4 pt-3 border-t border-border/70 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleQuickCopy(item)}
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background hover:bg-secondary px-3 text-xs font-semibold text-foreground transition-colors"
                          title="Sao chép nhanh prompt mẫu"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Đã chép
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setActive(item)}
                          className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-foreground text-background hover:opacity-90 px-3 text-xs font-bold transition-all active:scale-[0.98]"
                        >
                          <span>Điền biến &amp; Chạy</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </SpotlightCard>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      <ToolsUpsellStrip context="prompt" />
      <ToolsAttributionFooter sources={SOURCES} />

      <AnimatePresence>
        {active && (
          <Workbench
            key={active.id}
            item={active}
            onClose={() => setActive(null)}
          />
        )}
      </AnimatePresence>
    </ToolsShell>
  );
}
