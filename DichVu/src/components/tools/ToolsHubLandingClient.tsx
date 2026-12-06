"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  ArrowUpRight,
  BookMarked,
  Flame,
  FileText,
  GraduationCap,
  Quote,
  FileUp,
  Image as ImageIcon,
  FileStack,
  Sparkles,
  ShieldCheck,
  Zap,
  CheckCircle2,
  UserCheck,
  Wand2,
  ListChecks,
} from "lucide-react";
import ToolsShell from "@/components/tools/ToolsShell";
import ToolsUpsellStrip from "@/components/tools/ToolsUpsellStrip";
import ToolsAttributionFooter from "@/components/tools/ToolsAttributionFooter";
import {
  SpotlightCard,
  ScrollReveal,
  EASE_EXPO,
  SPRING_SNAPPY,
} from "@/components/motion/MotionPrimitives";

interface HubToolCard {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  group: "prompt" | "ai" | "utility" | "template";
  badge: string;
  zeroServer?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
  featured?: boolean;
}

const HUB_TOOLS: HubToolCard[] = [
  {
    id: "ai-to-word",
    title: "ChatGPT / Gemini → Word (.docx)",
    subtitle:
      "Dán bài AI có bảng biểu & công thức Toán LaTeX — tự chuyển thành Word Equation thật, Times New Roman 13pt chuẩn lề nộp bài.",
    href: "/tools/tien-ich?tab=word",
    group: "utility",
    badge: "HOT • 0đ",
    zeroServer: true,
    icon: FileText,
    keywords: "chatgpt gemini claude markdown latex word docx cong thuc toan bang bieu",
    featured: true,
  },
  {
    id: "kho-prompt",
    title: "Kho 60+ Prompt Thực Chiến Sinh Viên",
    subtitle:
      "Điền nhanh [Môn học], [Đề tài] rồi bấm 1 nút mở thẳng ChatGPT (GPT-6), Claude 5.5 hoặc Gemini 4 Argon. Có ảnh mẫu tạo ảnh AI.",
    href: "/tools/kho-prompt",
    group: "prompt",
    badge: "60+ Mẫu",
    zeroServer: true,
    icon: BookMarked,
    keywords: "prompt tieu luan nckh ielts toeic code do an cv tao anh prompthero flowgpt",
    featured: true,
  },
  {
    id: "magic-todo",
    title: "Chia Nhỏ Deadline (Magic ToDo)",
    subtitle:
      "Gõ bài tập lớn hoặc tiểu luận + hạn nộp → AI băm thành từng bước nhỏ 15–30 phút có tích hoàn thành & tiến độ trực quan.",
    href: "/tools/cuu-deadline?tab=breakdown",
    group: "ai",
    badge: "AI Free",
    icon: ListChecks,
    keywords: "goblin tools chia nho deadline ke hoach hoc tap tri hoan todo",
  },
  {
    id: "defense-sim",
    title: "Giả Lập Giảng Viên Phản Biện",
    subtitle:
      "Dán dàn ý hoặc nội dung slide → Hội đồng AI tung 5 câu hỏi xoáy + chỉ ra bẫy giảng viên & khung trả lời 30 giây ăn điểm.",
    href: "/tools/cuu-deadline?tab=defense",
    group: "ai",
    badge: "AI Free",
    icon: UserCheck,
    keywords: "phan bien thuyet trinh khoa luan do an slide hoi dap giang vien",
  },
  {
    id: "humanize-ai",
    title: "Khử \"Mùi AI\" & Humanize Học Thuật",
    subtitle:
      "Quét bôi màu tức thì các cụm từ rập khuôn của AI và viết lại tự nhiên theo văn phong SV đại học trước khi nộp Turnitin.",
    href: "/tools/cuu-deadline?tab=humanize",
    group: "ai",
    badge: "Né văn máy",
    icon: Wand2,
    keywords: "humanize ai turnitin paraphrase van phong hoc thuat khử mùi ai",
  },
  {
    id: "cover-page",
    title: "Tạo Bìa Tiểu Luận ĐH VN → Word",
    subtitle:
      "Chọn nhanh 10+ trường ĐH lớn (HUST, NEU, UEH, FTU, UIT, ĐHQG, FPT, TDTU...) → xem trước khổ A4 và tải ngay file .docx đóng khung chuẩn.",
    href: "/tools/tien-ich?tab=cover",
    group: "utility",
    badge: "Chuẩn A4",
    zeroServer: true,
    icon: GraduationCap,
    keywords: "bia tieu luan bao cao thuc tap word docx khung vien dai hoc",
  },
  {
    id: "citation-apa",
    title: "Trích Dẫn APA 7 • IEEE • Chuẩn Bộ GD&ĐT",
    subtitle:
      "Dán mã DOI / ISBN tự động lấy thông tin bài báo, xuất trích dẫn đúng chuẩn \"và ctv.\" tiếng Việt, sắp xếp A–Z và tải Word.",
    href: "/tools/tien-ich?tab=citation",
    group: "utility",
    badge: "Auto DOI",
    zeroServer: true,
    icon: Quote,
    keywords: "trich dan tai lieu tham khao apa 7 ieee harvard doi isbn tieu luan",
  },
  {
    id: "pdf-heic",
    title: "Ghép / Tách PDF & Đổi Ảnh HEIC iPhone",
    subtitle:
      "Ghép nhiều PDF, tách trang, chuyển ảnh sang PDF và đổi ảnh .HEIC / .WebP → .JPG nén dung lượng chạy 100% trên máy bạn.",
    href: "/tools/tien-ich?tab=pdf",
    group: "utility",
    badge: "100% Local",
    zeroServer: true,
    icon: FileUp,
    keywords: "ghep pdf tach pdf anh sang pdf heic iphone webp jpg nen anh",
  },
  {
    id: "templates-hub",
    title: "Kho Template Free (Word • CV • Notion • Canva)",
    subtitle:
      "Tải ngay Đề cương Tiểu luận / Biên bản họp nhóm .docx, tạo CV sinh viên chuẩn ATS, copy Notion Student Hub & bộ từ khóa Slide Canva.",
    href: "/tools/templates",
    group: "template",
    badge: "Tải ngay",
    zeroServer: true,
    icon: FileStack,
    keywords: "template notion student hub slide canva cv sinh vien de cuong word",
  },
  {
    id: "prompt-master",
    title: "Prompt Master Studio (Tạo System Prompt)",
    subtitle:
      "Nâng cấp ý tưởng ngắn thành Master Prompt kiến trúc chuyên sâu cho lập trình Cursor, Claude Code, nghiên cứu & marketing.",
    href: "/tools/prompt-master",
    group: "prompt",
    badge: "Studio",
    icon: Sparkles,
    keywords: "prompt master studio system prompt cursor claude code",
  },
];

const GROUP_FILTERS: Array<{ id: "all" | HubToolCard["group"]; label: string }> = [
  { id: "all", label: "Tất cả (10)" },
  { id: "utility", label: "Word • APA • PDF" },
  { id: "ai", label: "AI Cứu Deadline" },
  { id: "prompt", label: "Kho Prompt" },
  { id: "template", label: "Template & CV" },
];

export default function ToolsHubLandingClient() {
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<"all" | HubToolCard["group"]>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HUB_TOOLS.filter((tool) => {
      const matchGroup = activeGroup === "all" || tool.group === activeGroup;
      if (!matchGroup) return false;
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.subtitle.toLowerCase().includes(q) ||
        tool.keywords.toLowerCase().includes(q)
      );
    });
  }, [query, activeGroup]);

  return (
    <ToolsShell
      badge="Miễn Phí 100% • Không Cần Đăng Nhập"
      title="Trạm Công Cụ Sinh Viên & AI Miễn Phí"
      subtitle="Trọn bộ 10 tiện ích cứu deadline cho HSSV đại học Việt Nam: chuyển bài ChatGPT/Gemini sang Word chuẩn công thức Toán, tạo bìa tiểu luận, trích dẫn APA 7, kho 60+ prompt điền biến, AI chia nhỏ deadline, xử lý PDF/HEIC & kho template tải ngay."
      activePath="/tools"
      rightSlot={
        <div className="hidden md:flex items-center gap-3 text-[11px] font-mono text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Xử lý cục bộ trên trình duyệt
          </span>
          <span className="inline-flex items-center gap-1">
            <Zap className="h-3.5 w-3.5 text-foreground" />
            Không watermark
          </span>
        </div>
      }
    >
      {/* Search & Animated Group Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-7">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh: ChatGPT sang Word, APA 7, Bìa, HEIC, Phản biện..."
            className="min-h-[44px] w-full rounded-xl border border-border bg-card pl-10 pr-4 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/40 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1">
          {GROUP_FILTERS.map((f) => {
            const isActive = activeGroup === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveGroup(f.id)}
                className={`relative min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isActive
                    ? "text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="hub-group-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg bg-foreground"
                  />
                )}
                <span className="relative z-10">{f.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bento Grid of Tools */}
      <AnimatePresence mode="popLayout">
        {filtered.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-dashed border-border bg-card/50 p-10 text-center space-y-2"
          >
            <p className="text-sm font-semibold text-foreground">
              Không tìm thấy công cụ khớp với &ldquo;{query}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveGroup("all");
              }}
              className="min-h-[44px] inline-flex items-center rounded-xl border border-border bg-secondary px-4 text-xs font-semibold hover:bg-secondary/80 transition-colors"
            >
              Xem lại toàn bộ 10 công cụ
            </button>
          </motion.div>
        ) : (
          <motion.div
            layout
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {filtered.map((tool, index) => {
              const Icon = tool.icon;
              return (
                <motion.div
                  key={tool.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{
                    duration: 0.36,
                    delay: Math.min(index * 0.04, 0.24),
                    ease: EASE_EXPO,
                  }}
                  className={
                    tool.featured && activeGroup === "all" && !query
                      ? "md:col-span-2 lg:col-span-1"
                      : ""
                  }
                >
                  <Link href={tool.href} className="block h-full group">
                    <SpotlightCard className="h-full rounded-2xl border border-border bg-card p-5 flex flex-col justify-between gap-4 hover:border-foreground/35 transition-all duration-200 hover:-translate-y-0.5">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-secondary text-foreground group-hover:bg-foreground group-hover:text-primary-foreground transition-colors">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[10px] font-mono font-semibold text-foreground">
                              {tool.badge}
                            </span>
                            <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <h2 className="text-base font-bold tracking-tight text-foreground">
                            {tool.title}
                          </h2>
                          <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                            {tool.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-border/60 text-[11px] font-mono text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          {tool.zeroServer ? "Chạy trên máy • 0đ" : "AI Streaming Free"}
                        </span>
                        <span className="font-sans font-semibold text-foreground group-hover:underline">
                          Mở công cụ →
                        </span>
                      </div>
                    </SpotlightCard>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Highlights strip */}
      <ScrollReveal delay={0.1} className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            icon: ShieldCheck,
            title: "Riêng tư tuyệt đối",
            desc: "File Word, PDF, ảnh HEIC xử lý 100% tại trình duyệt — không tải bài luận hay ảnh thẻ lên máy chủ.",
          },
          {
            icon: Flame,
            title: "Chuẩn đại học Việt Nam",
            desc: "Đóng khung bìa A4 chuẩn, Times New Roman 13pt, lề 3-2-2-2cm và trích dẫn APA 7 tiếng Việt (\"và ctv.\").",
          },
          {
            icon: ImageIcon,
            title: "Không giới hạn khó chịu",
            desc: "Không bắt đăng nhập, không chèn logo mờ vào file tải xuống, tối ưu mượt cả điện thoại và laptop.",
          },
        ].map((item) => {
          const Ico = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border border-border/80 bg-card/60 p-4 flex items-start gap-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary border border-border">
                <Ico className="h-4 w-4 text-foreground" />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground">{item.title}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            </div>
          );
        })}
      </ScrollReveal>

      <ToolsUpsellStrip context="prompt" />

      <ToolsAttributionFooter
        sources={[
          { name: "Awesome ChatGPT Prompts", href: "https://prompts.chat" },
          { name: "PromptLibrary.education", href: "https://promptlibrary.education" },
          { name: "FlowGPT", href: "https://flowgpt.com" },
          { name: "PromptHero", href: "https://prompthero.com" },
          { name: "Goblin.tools", href: "https://goblin.tools" },
          { name: "TinyWow", href: "https://tinywow.com" },
          { name: "10015.io", href: "https://10015.io" },
          { name: "Scribbr", href: "https://www.scribbr.com" },
        ]}
      />
    </ToolsShell>
  );
}
