"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, GraduationCap, Quote, FileUp } from "lucide-react";
import ToolsShell from "@/components/tools/ToolsShell";
import ToolsUpsellStrip from "@/components/tools/ToolsUpsellStrip";
import ToolsAttributionFooter from "@/components/tools/ToolsAttributionFooter";
import AiToWordTab from "@/components/tools/AiToWordTab";
import CoverPageTab from "@/components/tools/CoverPageTab";
import CitationTab from "@/components/tools/CitationTab";
import PdfImageTab from "@/components/tools/PdfImageTab";
import { SPRING_SNAPPY, EASE_EXPO } from "@/components/motion/MotionPrimitives";

type UtilityTabId = "word" | "cover" | "citation" | "pdf";

const UTILITY_TABS: Array<{
  id: UtilityTabId;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "word",
    label: "ChatGPT / AI → Word (.docx)",
    shortLabel: "AI → Word",
    desc: "Giữ nguyên bảng biểu & chuyển công thức Toán LaTeX thành Word Equation thật",
    icon: FileText,
  },
  {
    id: "cover",
    label: "Tạo Bìa Tiểu Luận ĐH VN",
    shortLabel: "Bìa Tiểu Luận",
    desc: "10+ mẫu trường ĐH Việt Nam, xem trước khổ A4 và tải ngay .docx đóng khung",
    icon: GraduationCap,
  },
  {
    id: "citation",
    label: "Trích Dẫn APA 7 / IEEE / Bộ GD",
    shortLabel: "APA 7 / DOI",
    desc: "Auto lấy thông tin từ mã DOI / ISBN, chuẩn \"và ctv.\" tiếng Việt, xuất .docx",
    icon: Quote,
  },
  {
    id: "pdf",
    label: "Ghép / Tách PDF & Đổi HEIC",
    shortLabel: "PDF & HEIC",
    desc: "Gộp/tách PDF, ảnh sang PDF và đổi ảnh iPhone .HEIC / .WebP → .JPG cục bộ",
    icon: FileUp,
  },
];

function isValidTab(value: string | null): value is UtilityTabId {
  return value === "word" || value === "cover" || value === "citation" || value === "pdf";
}

function UtilitiesHubInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const paramTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<UtilityTabId>(
    isValidTab(paramTab) ? paramTab : "word"
  );

  useEffect(() => {
    if (isValidTab(paramTab) && paramTab !== activeTab) {
      setActiveTab(paramTab);
    }
  }, [paramTab, activeTab]);

  const handleSelectTab = (tab: UtilityTabId) => {
    setActiveTab(tab);
    router.replace(`/tools/tien-ich?tab=${tab}`, { scroll: false });
  };

  const activeMeta = UTILITY_TABS.find((t) => t.id === activeTab)!;

  return (
    <div className="space-y-6">
      {/* 4-Tab Selector with Animated Pill */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {UTILITY_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`relative min-h-[56px] rounded-2xl border p-3 text-left transition-colors ${
                isActive
                  ? "border-foreground text-background"
                  : "border-border bg-card text-foreground hover:border-foreground/35"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="utility-active-tab"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-2xl bg-foreground"
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-xs font-bold truncate">
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                  </span>
                  <span
                    className={`hidden md:block text-[10.5px] truncate mt-0.5 ${
                      isActive ? "text-background/75" : "text-muted-foreground"
                    }`}
                  >
                    {tab.desc}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Active description bar on mobile */}
      <p className="md:hidden text-xs text-muted-foreground px-1">
        {activeMeta.desc}
      </p>

      {/* Animated Tab Panel */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: EASE_EXPO }}
        >
          {activeTab === "word" && <AiToWordTab />}
          {activeTab === "cover" && <CoverPageTab />}
          {activeTab === "citation" && (
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <CitationTab />
            </div>
          )}
          {activeTab === "pdf" && (
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <PdfImageTab />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function UtilitiesHubClient() {
  return (
    <ToolsShell
      badge="100% Trình Duyệt • 0đ • Không Upload"
      title="Trạm Tiện Ích Học Tập 0đ (Word • Bìa • APA 7 • PDF)"
      subtitle="Chuyển bài ChatGPT/Gemini/Claude sang Word (.docx) chuẩn công thức Toán, tạo trang bìa tiểu luận đại học Việt Nam, định dạng trích dẫn APA 7 / IEEE tự động theo DOI và xử lý PDF / ảnh HEIC iPhone ngay trên máy bạn."
      activePath="/tools/tien-ich"
    >
      <Suspense
        fallback={
          <div className="rounded-2xl border border-border bg-card p-10 text-center text-xs text-muted-foreground">
            Đang tải bộ tiện ích...
          </div>
        }
      >
        <UtilitiesHubInner />
      </Suspense>

      <ToolsUpsellStrip context="word" />

      <ToolsAttributionFooter
        sources={[
          { name: "TinyWow", href: "https://tinywow.com" },
          { name: "10015.io", href: "https://10015.io" },
          { name: "Scribbr", href: "https://www.scribbr.com/citation-generator/" },
          { name: "Papero", href: "https://papero.ai" },
          { name: "Crossref API", href: "https://api.crossref.org" },
        ]}
      />
    </ToolsShell>
  );
}
