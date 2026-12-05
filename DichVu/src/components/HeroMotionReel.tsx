"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useScroll, useTransform } from "framer-motion";
import {
  Play,
  Pause,
  Check,
  Copy,
  Terminal,
  FileText,
  KeyRound,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { EASE_EXPO, SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";
import { AI_FRONTIER_MODELS } from "@/lib/constants/ai-models";

interface ReelChapter {
  id: string;
  code: string;
  label: string;
  title: string;
  summary: string;
}

const REEL_CHAPTERS: ReelChapter[] = [
  {
    id: "gateway",
    code: "01",
    label: "AI Router",
    title: "Cổng API Frontier",
    summary: "Một chuẩn kết nối OpenAI cho Cursor, Claude Code và Codex App.",
  },
  {
    id: "vietqr",
    code: "02",
    label: "VietQR 24/7",
    title: "Đối Soát Tự Động",
    summary: "Quét mã ngân hàng TPBank NAPAS, xác thực tức thì dưới 30 giây.",
  },
  {
    id: "handover",
    code: "03",
    label: "Bàn Giao",
    title: "Hồ Sơ Key & .TXT",
    summary: "Mã hóa mặc định, sao chép 1 chạm và tải biên bản lưu trữ vĩnh viễn.",
  },
  {
    id: "ecosystem",
    code: "04",
    label: "Hệ Sinh Thái",
    title: "39+ Thương Hiệu Số",
    summary: "Từ API AI, bản quyền sáng tạo đến Buff MXH trên một ví duy nhất.",
  },
];

const SCENE_DURATION_MS = 5200;

export default function HeroMotionReel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [copiedDemo, setCopiedDemo] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "center center"],
  });

  const stageScale = useTransform(scrollYProgress, [0, 1], [0.965, 1]);
  const stageY = useTransform(scrollYProgress, [0, 1], [24, 0]);

  const shouldAdvance = isPlaying && !isHovered;

  useEffect(() => {
    if (!shouldAdvance) return;
    const timer = setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % REEL_CHAPTERS.length);
    }, SCENE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [activeIndex, shouldAdvance]);

  const activeChapter = REEL_CHAPTERS[activeIndex];

  const handleDemoCopy = () => {
    setCopiedDemo(true);
    setTimeout(() => setCopiedDemo(false), 1800);
  };

  return (
    <motion.div
      ref={stageRef}
      style={{ scale: stageScale, y: stageY }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative rounded-2xl border border-border bg-card surface-specular overflow-hidden select-none"
      aria-label="Trình diễn quy trình hoạt động Kho DEE V2"
    >
      {/* Top Minimal Architectural Frame Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-border bg-secondary/35">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-[10.5px] sm:text-[11px] font-mono">
          <span className="text-foreground font-semibold tracking-[0.1em] uppercase whitespace-nowrap shrink-0">
            <span className="hidden sm:inline">SYSTEM </span>WALKTHROUGH
          </span>
          <span className="text-border shrink-0">/</span>
          <span className="text-muted-foreground truncate">
            {activeChapter.code} — {activeChapter.title}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
            {activeChapter.code} / 0{REEL_CHAPTERS.length}
          </span>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? "Tạm dừng trình diễn" : "Tiếp tục trình diễn"}
            className="h-7 w-7 rounded-md border border-border bg-background hover:bg-secondary text-foreground flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 ml-0.5" />}
          </button>
        </div>
      </div>

      {/* Widescreen 12-Col Architectural Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
        {/* Left Chapter Rail (4 Cols) */}
        <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 divide-x lg:divide-x-0 lg:divide-y divide-border bg-background/50">
          {REEL_CHAPTERS.map((chapter, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`relative text-left px-4 sm:px-5 py-3.5 sm:py-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                  isActive
                    ? "bg-secondary/65 text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/25"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-mono tracking-[0.12em] uppercase">
                    {chapter.code} // {chapter.label}
                  </span>
                </div>
                <div className="mt-1 font-display text-sm font-bold text-foreground">
                  {chapter.title}
                </div>
                <p className="hidden lg:block mt-1 text-xs text-muted-foreground leading-relaxed">
                  {chapter.summary}
                </p>

                {/* Thin Monochrome Progress Hairline */}
                <div className="mt-3 h-[1.5px] w-full bg-border overflow-hidden">
                  {isActive ? (
                    <motion.div
                      key={`reel-prog-${activeIndex}-${shouldAdvance ? "run" : "hold"}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: shouldAdvance ? 1 : 0.35 }}
                      transition={
                        shouldAdvance
                          ? { duration: SCENE_DURATION_MS / 1000, ease: "linear" }
                          : SPRING_SNAPPY
                      }
                      className="h-full w-full origin-left bg-foreground"
                    />
                  ) : (
                    <div
                      className={`h-full w-full ${
                        idx < activeIndex ? "bg-foreground/30" : "bg-transparent"
                      }`}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Expansive Visual Cinema Viewport (8 Cols) */}
        <div className="lg:col-span-8 min-h-[320px] sm:min-h-[360px] p-5 sm:p-8 flex flex-col justify-center atelier-dots relative overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            {activeChapter.id === "gateway" && (
              <motion.div
                key="scene-gateway"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: EASE_EXPO }}
                className="space-y-5 max-w-2xl mx-auto w-full"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-background border border-border text-xs font-mono text-foreground">
                    <Terminal className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>https://daitruongstore.fly.dev/v1</span>
                  </div>
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-muted-foreground">
                    OPENAI-COMPATIBLE ENDPOINT
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-11 items-center gap-3">
                  {/* IDE Clients */}
                  <div className="sm:col-span-4 rounded-xl border border-border bg-background p-4 space-y-3">
                    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                      CLIENT IDE
                    </div>
                    {[
                      { brand: "cursor", label: "Cursor IDE" },
                      { brand: "claude", label: "Claude Code" },
                      { brand: "openai", label: "Codex App" },
                    ].map((ide) => (
                      <div
                        key={ide.label}
                        className="flex items-center gap-2.5 text-xs font-semibold text-foreground"
                      >
                        <BrandLogo brandName={ide.brand} size={16} className="w-4 h-4 shrink-0" />
                        <span>{ide.label}</span>
                      </div>
                    ))}
                  </div>

                  {/* Monochrome Routing Signal */}
                  <div className="hidden sm:flex sm:col-span-2 items-center justify-center">
                    <svg viewBox="0 0 80 120" className="w-full h-28" fill="none" aria-hidden="true">
                      <path
                        d="M 0 60 C 28 60, 44 20, 80 20"
                        stroke="currentColor"
                        className="text-foreground/35 animate-signal-dash"
                        strokeWidth="1.25"
                      />
                      <path
                        d="M 0 60 L 80 60"
                        stroke="currentColor"
                        className="text-foreground/65 animate-signal-dash"
                        strokeWidth="1.5"
                      />
                      <path
                        d="M 0 60 C 28 60, 44 100, 80 100"
                        stroke="currentColor"
                        className="text-foreground/35 animate-signal-dash"
                        strokeWidth="1.25"
                      />
                      <circle cx="40" cy="60" r="3.5" fill="currentColor" className="text-foreground" />
                    </svg>
                  </div>

                  {/* Frontier Model Endpoints */}
                  <div className="sm:col-span-5 space-y-2.5">
                    {[
                      {
                        brand: "claude",
                        name: AI_FRONTIER_MODELS.claude.latestGeneration,
                        model: AI_FRONTIER_MODELS.claude.defaultModelId,
                      },
                      {
                        brand: "openai",
                        name: "OpenAI GPT-6 / o3",
                        model: AI_FRONTIER_MODELS.openai.defaultModelId,
                      },
                      {
                        brand: "gemini",
                        name: AI_FRONTIER_MODELS.gemini.latestGeneration,
                        model: AI_FRONTIER_MODELS.gemini.defaultModelId,
                      },
                    ].map((item, idx) => (
                      <motion.div
                        key={item.model}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.06 * idx, ease: EASE_EXPO }}
                        className="rounded-xl border border-border bg-background px-3.5 py-2.5 flex items-center gap-3"
                      >
                        <BrandLogo brandName={item.brand} size={18} className="w-[18px] h-[18px] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground truncate">
                            {item.name}
                          </div>
                          <div className="text-[10.5px] font-mono text-muted-foreground truncate">
                            {item.model}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>

                {/* Monochrome Terminal Strip */}
                <div className="rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-[11px] flex items-center justify-between gap-2 text-muted-foreground">
                  <span className="truncate">
                    <span className="text-foreground mr-2">$</span>
                    POST /v1/chat/completions — sk-dee-••••••••
                  </span>
                  <span className="text-foreground font-semibold shrink-0">200 OK</span>
                </div>
              </motion.div>
            )}

            {activeChapter.id === "vietqr" && (
              <motion.div
                key="scene-vietqr"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: EASE_EXPO }}
                className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center max-w-2xl mx-auto w-full"
              >
                {/* Monochrome Laser-Scanned QR Matrix */}
                <div className="sm:col-span-5 flex flex-col items-center">
                  <div className="relative w-40 h-40 rounded-xl bg-white p-3.5 border border-border overflow-hidden">
                    <svg viewBox="0 0 100 100" className="w-full h-full text-zinc-950" aria-hidden="true">
                      <rect x="4" y="4" width="26" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="5" />
                      <rect x="11" y="11" width="12" height="12" rx="1" fill="currentColor" />
                      <rect x="70" y="4" width="26" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="5" />
                      <rect x="77" y="11" width="12" height="12" rx="1" fill="currentColor" />
                      <rect x="4" y="70" width="26" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="5" />
                      <rect x="11" y="77" width="12" height="12" rx="1" fill="currentColor" />
                      <rect x="38" y="8" width="8" height="8" rx="1" fill="currentColor" />
                      <rect x="52" y="8" width="8" height="16" rx="1" fill="currentColor" />
                      <rect x="38" y="24" width="10" height="10" rx="1" fill="currentColor" />
                      <rect x="8" y="40" width="18" height="8" rx="1" fill="currentColor" />
                      <rect x="34" y="40" width="14" height="14" rx="1.5" fill="currentColor" />
                      <rect x="54" y="38" width="10" height="10" rx="1" fill="currentColor" />
                      <rect x="72" y="38" width="22" height="8" rx="1" fill="currentColor" />
                      <rect x="54" y="54" width="18" height="10" rx="1" fill="currentColor" />
                      <rect x="80" y="54" width="12" height="20" rx="1" fill="currentColor" />
                      <rect x="38" y="64" width="10" height="28" rx="1" fill="currentColor" />
                      <rect x="54" y="74" width="18" height="18" rx="1.5" fill="currentColor" />
                      <rect x="78" y="80" width="14" height="12" rx="1" fill="currentColor" />
                    </svg>
                    <div
                      aria-hidden="true"
                      className="absolute left-1 right-1 h-[2px] bg-zinc-950/80 shadow-[0_0_10px_rgba(0,0,0,0.45)] animate-laser-sweep"
                    />
                  </div>
                  <span className="mt-2.5 text-[10.5px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
                    TPBANK // NAPAS 24/7
                  </span>
                </div>

                <div className="sm:col-span-7 space-y-2.5">
                  {[
                    {
                      step: "01",
                      label: "Sinh mã VietQR động theo đơn hàng",
                      meta: "Khớp chính xác số tiền & nội dung",
                    },
                    {
                      step: "02",
                      label: "Webhook ngân hàng đối soát 200 OK",
                      meta: "Atomic Lock • Khóa chống trùng key",
                    },
                    {
                      step: "03",
                      label: "Mở khóa & xuất biên bản tự động",
                      meta: "Hoàn tất trong vòng 30 giây",
                    },
                  ].map((row, idx) => (
                    <motion.div
                      key={row.step}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.08 * idx, ease: EASE_EXPO }}
                      className="rounded-xl border border-border bg-background p-3.5 flex items-center gap-3.5"
                    >
                      <span className="h-7 w-7 rounded-lg border border-border bg-secondary text-foreground font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                        {row.step}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground">{row.label}</div>
                        <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                          {row.meta}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {activeChapter.id === "handover" && (
              <motion.div
                key="scene-handover"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: EASE_EXPO }}
                className="space-y-4 max-w-xl mx-auto w-full"
              >
                <div className="rounded-xl border border-border bg-background px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-8 w-8 rounded-lg bg-foreground text-background flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground">
                        Bàn giao chính thức — Đã mở khóa
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground">
                        Bảo hành 1 đổi 1 minh bạch theo gói
                      </div>
                    </div>
                  </div>
                  <span className="text-[10.5px] font-mono uppercase tracking-wider text-muted-foreground shrink-0">
                    VERIFIED
                  </span>
                </div>

                <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>MÃ BÀN GIAO ĐƯỢC MÃ HÓA</span>
                    </span>
                    <span>MASKED DEFAULT</span>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5">
                    <code className="text-xs font-mono font-semibold text-foreground truncate">
                      sk-ant-api03-••••••••••••••••9812
                    </code>
                    <button
                      type="button"
                      onClick={handleDemoCopy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-foreground text-background text-[11px] font-semibold shrink-0 hover:opacity-85 transition-opacity cursor-pointer"
                    >
                      {copiedDemo ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Hỗ trợ xuất biên bản .TXT &amp; Tool Helper 1-Click</span>
                    </span>
                    <Link
                      href="/preview/guide"
                      className="inline-flex items-center gap-1 text-foreground font-semibold hover:underline"
                    >
                      <span>Xem demo đầy đủ</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}

            {activeChapter.id === "ecosystem" && (
              <motion.div
                key="scene-ecosystem"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: EASE_EXPO }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto w-full"
              >
                {[
                  {
                    code: "01",
                    title: "AI & Dev API",
                    desc: "Claude 5.5, OpenAI GPT-6, Gemini 4 Argon",
                    brands: ["claude", "openai", "gemini", "cursor"],
                  },
                  {
                    code: "02",
                    title: "App Bản Quyền",
                    desc: "Locket Gold, CapCut Pro, Canva, Adobe",
                    brands: ["locket", "capcut", "canva", "adobe"],
                  },
                  {
                    code: "03",
                    title: "Giải Trí & Học Tập",
                    desc: "YouTube Premium, Netflix 4K, Figma, Duolingo",
                    brands: ["youtube", "netflix", "figma", "duolingo"],
                  },
                  {
                    code: "04",
                    title: "Buff MXH 6 Kênh",
                    desc: "TikTok, Facebook, Instagram, Telegram, Shopee",
                    brands: ["tiktok", "facebook", "instagram", "telegram"],
                  },
                ].map((pillar, idx) => (
                  <motion.div
                    key={pillar.code}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 * idx, ease: EASE_EXPO }}
                    className="rounded-xl border border-border bg-background p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-mono text-muted-foreground">
                        {pillar.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {pillar.brands.map((b) => (
                          <span
                            key={b}
                            className="h-6 w-6 rounded-md bg-secondary/70 border border-border flex items-center justify-center"
                          >
                            <BrandLogo brandName={b} size={13} className="w-3.5 h-3.5" />
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground">{pillar.title}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                        {pillar.desc}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
