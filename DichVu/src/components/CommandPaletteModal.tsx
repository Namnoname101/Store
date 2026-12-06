"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  X,
  ArrowRight,
  CornerDownLeft,
  Wallet,
  Share2,
  ReceiptText,
  Activity,
  Sparkles,
  Coins,
  Terminal,
  BookOpen,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { EASE_EXPO } from "@/components/motion/MotionPrimitives";

interface CommandItem {
  id: string;
  group: "brand" | "action";
  label: string;
  sublabel: string;
  href: string;
  brandIcon?: string;
  icon?: React.ComponentType<{ className?: string }>;
  keywords: string;
}

const COMMAND_ITEMS: CommandItem[] = [
  // Frontier AI & Software Brands
  { id: "b-claude", group: "brand", label: "Anthropic Claude 5.5 / 5.6", sublabel: "API Key • Sonnet 5.5 & Opus 5.5", href: "/brand/claude", brandIcon: "claude", keywords: "claude anthropic api opus sonnet code cursor" },
  { id: "b-codex", group: "brand", label: "OpenAI Codex (GPT-6 / o3)", sublabel: "API Key & Nạp thêm Credit", href: "/brand/codex", brandIcon: "openai", keywords: "openai codex gpt6 gpt-6 o3 api credit" },
  { id: "b-chatgpt", group: "brand", label: "Tài khoản ChatGPT Plus / Pro", sublabel: "Nâng cấp chính chủ & cấp sẵn", href: "/brand/chatgpt?type=account", brandIcon: "openai", keywords: "chatgpt plus pro tai khoan openai" },
  { id: "b-gemini", group: "brand", label: "Google Gemini 4 Argon", sublabel: "Gemini Pro 5TB & API Key", href: "/brand/gemini", brandIcon: "gemini", keywords: "gemini google argon pro 5tb 3.8 flash" },
  { id: "b-grok", group: "brand", label: "Grok & Cursor AI", sublabel: "xAI Grok & Cursor Pro IDE", href: "/brand/grok", brandIcon: "grok", keywords: "grok xai cursor ide code" },
  { id: "b-deepseek", group: "brand", label: "API DeepSeek V4", sublabel: "Gateway tốc độ cao", href: "/brand/deepseek", brandIcon: "deepseek", keywords: "deepseek v4 api r1" },
  { id: "b-elevenlabs", group: "brand", label: "ElevenLabs Voice AI", sublabel: "Credit giọng đọc AI", href: "/brand/elevenlabs", brandIcon: "elevenlabs", keywords: "elevenlabs voice tts giong doc" },
  { id: "b-locket", group: "brand", label: "Locket Gold (iOS)", sublabel: "Kích hoạt DNS tự động", href: "/brand/locket", brandIcon: "locket", keywords: "locket gold ios dns" },
  { id: "b-capcut", group: "brand", label: "CapCut Pro", sublabel: "Tài khoản dựng video VIP", href: "/brand/capcut", brandIcon: "capcut", keywords: "capcut pro edit video" },
  { id: "b-canva", group: "brand", label: "Canva Pro", sublabel: "Thiết kế chính chủ", href: "/brand/canva", brandIcon: "canva", keywords: "canva pro thiet ke" },
  { id: "b-youtube", group: "brand", label: "YouTube Premium", sublabel: "Không quảng cáo • Gia hạn 24/7", href: "/brand/youtube", brandIcon: "youtube", keywords: "youtube premium family khong quang cao" },
  { id: "b-netflix", group: "brand", label: "Netflix Premium 4K", sublabel: "Xem phim 4K HDR", href: "/brand/netflix", brandIcon: "netflix", keywords: "netflix 4k phim" },
  { id: "b-adobe", group: "brand", label: "Adobe Creative Cloud", sublabel: "Full App bản quyền", href: "/brand/adobe", brandIcon: "adobe", keywords: "adobe photoshop premiere creative cloud" },
  { id: "b-figma", group: "brand", label: "Figma Pro Edu", sublabel: "Hạn 2 năm chính chủ", href: "/brand/figma", brandIcon: "figma", keywords: "figma pro ui ux" },
  { id: "b-office", group: "brand", label: "Microsoft 365 & Windows", sublabel: "Bản quyền Office / Win 11 Pro", href: "/brand/office", brandIcon: "microsoft", keywords: "microsoft 365 office windows key" },

  // Core Actions & Utilities
  { id: "a-buff", group: "action", label: "Trung tâm Buff MXH (6 Kênh)", sublabel: "TikTok, Facebook, Instagram, Telegram, YouTube, Shopee", href: "/buff", icon: Share2, keywords: "buff mxh tiktok facebook instagram telegram youtube shopee follow tim view" },
  { id: "a-topup", group: "action", label: "Nạp Số Dư Ví Tự Động", sublabel: "VietQR NAPAS • Thưởng thêm tới +5%", href: "/topup", icon: Wallet, keywords: "nap vi tien bonus vietqr +5%" },
  { id: "a-lookup", group: "action", label: "Tra Cứu Đơn Hàng & Lấy Lại Key", sublabel: "Nhập mã đơn xem biên bản .TXT", href: "/lookup", icon: ReceiptText, keywords: "tra cuu don hang key mat ma" },
  { id: "a-quota", group: "action", label: "Check Quota Claude / Cursor", sublabel: "Kiểm tra số dư credit API Key", href: "/check-usage", icon: Activity, keywords: "check quota usage credit claude cursor" },
  { id: "a-tools-hub", group: "action", label: "Trạm Công Cụ Sinh Viên Miễn Phí (Hub)", sublabel: "AI→Word • Bìa Tiểu Luận • APA 7 • PDF • HEIC • Prompt", href: "/tools", icon: Sparkles, keywords: "tools cong cu sinh vien free mien phi word apa bia pdf heic" },
  { id: "a-kho-prompt", group: "action", label: "Kho 60+ Prompt Thực Chiến Sinh Viên", sublabel: "Điền biến trực tiếp • Mở nhanh ChatGPT / Gemini / Claude", href: "/tools/kho-prompt", icon: BookOpen, keywords: "kho prompt tieu luan slide ielts code cv tao anh" },
  { id: "a-deadline", group: "action", label: "Bộ AI Cứu Deadline (ToDo • Phản Biện • Humanize)", sublabel: "Chia nhỏ deadline, giả lập hội đồng & khử mùi AI", href: "/tools/cuu-deadline", icon: Sparkles, keywords: "cuu deadline humanize turnitin phan bien goblin todo" },
  { id: "a-tien-ich", group: "action", label: "ChatGPT → Word, Bìa ĐH VN, APA 7 & PDF/HEIC", sublabel: "Chạy 100% trình duyệt • Công thức Toán Word Equation", href: "/tools/tien-ich", icon: ReceiptText, keywords: "chatgpt sang word latex docx bia tieu luan apa 7 ghep pdf heic" },
  { id: "a-templates", group: "action", label: "Kho Template Free (Word • CV ATS • Notion • Canva)", sublabel: "Tải đề cương .docx, tạo CV sinh viên & mẫu slide", href: "/tools/templates", icon: BookOpen, keywords: "template word cv notion canva slide sinh vien" },
  { id: "a-prompt", group: "action", label: "Prompt AI Master Studio", sublabel: "Công cụ tạo System Prompt miễn phí", href: "/tools/prompt-master", icon: Sparkles, keywords: "prompt master free mien phi cong cu" },
  { id: "a-ctv", group: "action", label: "Chương Trình Cộng Tác Viên", sublabel: "0đ vốn • Hoa hồng 8% – 20%", href: "/ctv", icon: Coins, keywords: "ctv cong tac vien affiliate kiem tien" },
  { id: "a-codex-guide", group: "action", label: "Kích Hoạt Codex / ChatGPT (1-Click)", sublabel: "Hướng dẫn cài Tool Helper tự động", href: "/huong-dan/codex", icon: Terminal, keywords: "huong dan codex kich hoat helper" },
  { id: "a-claude-guide", group: "action", label: "Hướng Dẫn Cấu Hình API Claude", sublabel: "Cursor, Claude Code, Cline, Roo", href: "/huong-dan/api-claude", icon: BookOpen, keywords: "huong dan api claude cau hinh ide" },
];

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CommandPaletteModal({ isOpen, onClose }: CommandPaletteModalProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_ITEMS.slice(0, 10);
    return COMMAND_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.sublabel.toLowerCase().includes(q) ||
        item.keywords.includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const navigateTo = (href: string) => {
    onClose();
    router.push(href);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (filteredItems[activeIndex]) {
      navigateTo(filteredItems[activeIndex].href);
    } else if (query.trim()) {
      navigateTo(`/?search=${encodeURIComponent(query.trim())}#catalog`);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0
            ? (prev - 1 + filteredItems.length) % filteredItems.length
            : 0
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, filteredItems, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] flex items-start justify-center bg-black/70 backdrop-blur-md px-4 pt-[10vh] sm:pt-[14vh]"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Tìm kiếm nhanh Kho DEE V2"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE_EXPO }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl surface-specular"
          >
            {/* Search Input Header */}
            <form onSubmit={handleSubmit} className="relative flex items-center border-b border-border px-4">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm thương hiệu, API Claude, Codex, Locket, hoặc gõ lệnh..."
                className="w-full h-14 bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Xóa từ khóa"
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng"
                  className="px-2 py-1 rounded-md border border-border bg-secondary text-[10px] font-mono text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  ESC
                </button>
              )}
            </form>

            {/* Results List */}
            <div className="max-h-[52vh] overflow-y-auto p-2 space-y-0.5">
              {filteredItems.length > 0 ? (
                filteredItems.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateTo(item.href)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        isActive
                          ? "bg-foreground text-background"
                          : "text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${
                            isActive
                              ? "border-background/20 bg-background/10"
                              : "border-border bg-secondary/60"
                          }`}
                        >
                          {item.brandIcon ? (
                            <BrandLogo brandName={item.brandIcon} size={16} className="w-4 h-4" />
                          ) : Icon ? (
                            <Icon className="w-4 h-4" />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{item.label}</div>
                          <div
                            className={`text-[11px] truncate ${
                              isActive ? "text-background/70" : "text-muted-foreground"
                            }`}
                          >
                            {item.sublabel}
                          </div>
                        </div>
                      </div>
                      <CornerDownLeft
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? "opacity-90" : "opacity-0"
                        }`}
                      />
                    </button>
                  );
                })
              ) : (
                <button
                  type="button"
                  onClick={() => navigateTo(`/?search=${encodeURIComponent(query.trim())}#catalog`)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-xl bg-secondary/70 hover:bg-secondary text-foreground text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span className="truncate">
                    Tìm trong toàn bộ kho hàng: &ldquo;{query.trim()}&rdquo;
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              )}
            </div>

            {/* Footer Keyboard Legend */}
            <div className="flex items-center justify-between border-t border-border bg-secondary/40 px-4 py-2 text-[10.5px] font-mono text-muted-foreground">
              <div className="flex items-center gap-3">
                <span>↑↓ Di chuyển</span>
                <span>↵ Mở ngay</span>
                <span>ESC Đóng</span>
              </div>
              <span>KHO DEE // COMMAND</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
