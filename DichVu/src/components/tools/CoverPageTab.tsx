"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  FileDown,
  Plus,
  Trash2,
  Check,
  Loader2,
  GraduationCap,
} from "lucide-react";
import {
  VN_UNIVERSITIES,
  generateCoverPageDocxBlob,
  type CoverPageConfig,
} from "@/lib/tools/cover-page-docx";
import { EASE_EXPO } from "@/components/motion/MotionPrimitives";

const DEFAULT_CONFIG: CoverPageConfig = {
  ministry: "BỘ GIÁO DỤC VÀ ĐÀO TẠO",
  university: "TRƯỜNG ĐẠI HỌC KINH TẾ QUỐC DÂN",
  faculty: "VIỆN CÔNG NGHỆ THÔNG TIN VÀ KINH TẾ SỐ",
  docType: "TIỂU LUẬN KẾT THÚC HỌC PHẦN",
  topicTitle: "ỨNG DỤNG TRÍ TUỆ NHÂN TẠO TẠO SINH TRONG PHÂN TÍCH DỮ LIỆU KINH DOANH",
  courseName: "Phân tích dữ liệu ứng dụng",
  instructorName: "TS. Nguyễn Văn Minh",
  students: [{ name: "Trần Thị Lan Anh", studentId: "11234567" }],
  className: "KTPM65A",
  location: "Hà Nội",
  dateText: `Tháng ${new Date().getMonth() + 1} năm ${new Date().getFullYear()}`,
  borderStyle: "double",
};

export default function CoverPageTab() {
  const [selectedUniId, setSelectedUniId] = useState("neu");
  const [config, setConfig] = useState<CoverPageConfig>(DEFAULT_CONFIG);
  const [exporting, setExporting] = useState(false);
  const [exportedOk, setExportedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectUni = (id: string) => {
    setSelectedUniId(id);
    const preset = VN_UNIVERSITIES.find((u) => u.id === id);
    if (!preset || preset.id === "custom") return;
    setConfig((prev) => ({
      ...prev,
      ministry: preset.ministry,
      university: preset.university,
      location: preset.defaultLocation || prev.location,
    }));
  };

  const updateStudent = (idx: number, field: "name" | "studentId", val: string) => {
    setConfig((prev) => ({
      ...prev,
      students: prev.students.map((s, i) => (i === idx ? { ...s, [field]: val } : s)),
    }));
  };

  const addStudent = () => {
    setConfig((prev) => ({
      ...prev,
      students: [...prev.students, { name: "", studentId: "" }],
    }));
  };

  const removeStudent = (idx: number) => {
    setConfig((prev) => ({
      ...prev,
      students: prev.students.filter((_, i) => i !== idx),
    }));
  };

  const handleDownload = async () => {
    if (!config.topicTitle.trim()) {
      setError("Vui lòng nhập Tên đề tài trước khi tải file.");
      return;
    }
    setError(null);
    setExporting(true);
    try {
      const blob = await generateCoverPageDocxBlob(config);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Bia-Tieu-Luan-${selectedUniId.toUpperCase()}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportedOk(true);
      setTimeout(() => setExportedOk(false), 2600);
      import("canvas-confetti")
        .then((mod) =>
          mod.default({ particleCount: 40, spread: 58, origin: { y: 0.72 } })
        )
        .catch(() => {});
    } catch {
      setError("Không thể tạo file bìa .docx. Vui lòng thử lại.");
    } finally {
      setExporting(false);
    }
  };

  const previewBorderClass =
    config.borderStyle === "single"
      ? "border-2 border-neutral-900"
      : config.borderStyle === "classic"
        ? "border-[4px] border-double border-neutral-900 outline outline-1 outline-neutral-900 -outline-offset-8"
        : "border-[4px] border-double border-neutral-900";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_EXPO }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5"
    >
      {/* Left: Form Inputs */}
      <div className="lg:col-span-7 rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-foreground" />
            <h2 className="text-sm font-bold text-foreground">Thông tin Trang Bìa (A4 Chuẩn)</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {VN_UNIVERSITIES.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => handleSelectUni(u.id)}
                className={`min-h-[30px] rounded-lg border px-2.5 text-[11px] font-mono font-semibold transition-colors ${
                  selectedUniId === u.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-secondary/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                {u.shortName}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Bộ / Cơ quan chủ quản
            </label>
            <input
              type="text"
              value={config.ministry}
              onChange={(e) => setConfig({ ...config, ministry: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Tên Trường Đại Học
            </label>
            <input
              type="text"
              value={config.university}
              onChange={(e) => setConfig({ ...config, university: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Khoa / Viện
            </label>
            <input
              type="text"
              value={config.faculty}
              onChange={(e) => setConfig({ ...config, faculty: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Loại tài liệu
            </label>
            <input
              type="text"
              value={config.docType}
              onChange={(e) => setConfig({ ...config, docType: e.target.value })}
              placeholder="TIỂU LUẬN / BÁO CÁO THỰC TẬP / ĐỒ ÁN"
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
            Tên Đề Tài *
          </label>
          <textarea
            rows={2}
            value={config.topicTitle}
            onChange={(e) => setConfig({ ...config, topicTitle: e.target.value })}
            className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Tên Học Phần / Môn Học
            </label>
            <input
              type="text"
              value={config.courseName}
              onChange={(e) => setConfig({ ...config, courseName: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Giảng Viên Hướng Dẫn
            </label>
            <input
              type="text"
              value={config.instructorName}
              onChange={(e) => setConfig({ ...config, instructorName: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
        </div>

        {/* Dynamic Students List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground">
              Sinh viên thực hiện (hỗ trợ làm nhóm)
            </span>
            <button
              type="button"
              onClick={addStudent}
              className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-2.5 text-[11px] font-semibold text-foreground hover:bg-secondary/80"
            >
              <Plus className="h-3 w-3" />
              <span>Thêm thành viên</span>
            </button>
          </div>
          {config.students.map((st, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={st.name}
                onChange={(e) => updateStudent(idx, "name", e.target.value)}
                placeholder="Họ và tên sinh viên"
                className="min-h-[40px] flex-1 rounded-xl border border-border bg-background px-3 text-xs text-foreground"
              />
              <input
                type="text"
                value={st.studentId}
                onChange={(e) => updateStudent(idx, "studentId", e.target.value)}
                placeholder="MSSV"
                className="min-h-[40px] w-32 rounded-xl border border-border bg-background px-3 text-xs font-mono text-foreground"
              />
              {config.students.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeStudent(idx)}
                  aria-label="Xóa thành viên"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-border text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Lớp
            </label>
            <input
              type="text"
              value={config.className}
              onChange={(e) => setConfig({ ...config, className: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Địa điểm
            </label>
            <input
              type="text"
              value={config.location}
              onChange={(e) => setConfig({ ...config, location: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Thời gian
            </label>
            <input
              type="text"
              value={config.dateText}
              onChange={(e) => setConfig({ ...config, dateText: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-foreground"
            />
          </div>
        </div>

        {/* Border style + Export */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground font-medium">Kiểu khung:</span>
            {(
              [
                { id: "double", label: "Khung đôi chuẩn" },
                { id: "single", label: "Khung đơn" },
                { id: "classic", label: "Cổ điển đậm" },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setConfig({ ...config, borderStyle: b.id })}
                className={`min-h-[36px] rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  config.borderStyle === b.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDownload}
            disabled={exporting}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-foreground px-5 py-2.5 text-xs font-bold text-background hover:opacity-90 disabled:opacity-50 transition-all active:scale-[0.98]"
          >
            {exporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang xuất bìa...</span>
              </>
            ) : exportedOk ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span>Đã tải file Bìa .docx!</span>
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                <span>Tải Bìa Word (.docx)</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}
      </div>

      {/* Right: Live Scaled A4 Academic Paper Mockup */}
      <div className="lg:col-span-5 flex flex-col items-center">
        <div className="w-full max-w-[420px] aspect-[210/297] rounded-xl bg-white text-neutral-950 shadow-xl border border-neutral-300 p-5 sm:p-6">
          <div
            className={`h-full w-full p-5 sm:p-6 flex flex-col justify-between text-center ${previewBorderClass}`}
            style={{ fontFamily: "'Times New Roman', Times, serif" }}
          >
            <div className="space-y-1">
              <div className="text-[10px] sm:text-[11px] tracking-wide uppercase">
                {config.ministry || "BỘ GIÁO DỤC VÀ ĐÀO TẠO"}
              </div>
              <div className="text-[11px] sm:text-xs font-bold uppercase">
                {config.university || "TÊN TRƯỜNG ĐẠI HỌC"}
              </div>
              {config.faculty && (
                <div className="text-[10px] sm:text-[11px] font-bold uppercase">
                  {config.faculty}
                </div>
              )}
              <div className="text-[10px] tracking-[0.25em] text-neutral-500 pt-1">
                ────────
              </div>
            </div>

            <div className="space-y-3 my-auto py-4">
              <div className="text-sm sm:text-base font-bold uppercase tracking-wide">
                {config.docType || "TIỂU LUẬN"}
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase text-neutral-600">
                  ĐỀ TÀI:
                </div>
                <div className="text-xs sm:text-sm font-bold uppercase leading-snug">
                  {config.topicTitle || "NHẬP TÊN ĐỀ TÀI CỦA BẠN"}
                </div>
              </div>
              {config.courseName && (
                <div className="text-[10px] sm:text-[11px] font-semibold uppercase pt-1">
                  Học phần: {config.courseName}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="text-left text-[10px] sm:text-[11px] space-y-1 px-2">
                {config.instructorName && (
                  <div>
                    <span className="font-bold">Giảng viên hướng dẫn: </span>
                    <span>{config.instructorName}</span>
                  </div>
                )}
                {config.students.filter((s) => s.name.trim()).length > 0 && (
                  <div>
                    <span className="font-bold">Sinh viên thực hiện:</span>
                    <ul className="pl-3 mt-0.5 space-y-0.5">
                      {config.students
                        .filter((s) => s.name.trim())
                        .map((s, idx) => (
                          <li key={idx}>
                            {s.name}
                            {s.studentId ? ` — ${s.studentId}` : ""}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
                {config.className && (
                  <div>
                    <span className="font-bold">Lớp: </span>
                    <span>{config.className}</span>
                  </div>
                )}
              </div>

              <div className="text-[10px] sm:text-[11px] font-medium pt-2">
                {[config.location, config.dateText].filter(Boolean).join(" — ")}
              </div>
            </div>
          </div>
        </div>
        <span className="mt-2.5 text-[11px] font-mono text-muted-foreground">
          Xem trước khổ A4 (210×297mm • Lề 3-2-2-2cm)
        </span>
      </div>
    </motion.div>
  );
}
