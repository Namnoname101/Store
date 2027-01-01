"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  FileDown,
  Sparkles,
  Trash2,
  Check,
  Loader2,
  FileText,
  Sigma,
  Table as TableIcon,
} from "lucide-react";
import {
  parseMarkdownAst,
  generateWordBlobFromMarkdown,
  type DocxBlock,
  type InlineSegment,
} from "@/lib/tools/markdown-to-docx";
import { EASE_EXPO } from "@/components/motion/MotionPrimitives";

const SAMPLE_AI_MARKDOWN = `# Phân Tích Hiệu Quả Ứng Dụng AI Trong Học Tập Đại Học

## 1. Đặt vấn đề & Mô hình toán học
Khi sao chép câu trả lời từ **ChatGPT (GPT-6)**, **Gemini 4 Argon** hoặc **Claude 5.5** sang Word, các công thức toán học như $E = mc^2$ hay độ lệch chuẩn mẫu $s = \\sqrt{\\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2}$ thường bị biến thành chuỗi ký tự rác.

Công thức hồi quy tuyến tính tổng quát trong Kinh tế lượng:

$$Y_i = \\beta_0 + \\beta_1 X_i + \\varepsilon_i, \\quad \\hat{\\beta}_1 = \\frac{\\sum_{i=1}^{n}(X_i - \\bar{X})(Y_i - \\bar{Y})}{\\sum_{i=1}^{n}(X_i - \\bar{X})^2}$$

Và xác suất phân phối chuẩn tích lũy:

$$P(a \\leq X \\leq b) = \\int_{a}^{b} \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}} dx$$

## 2. So sánh thời gian xử lý tài liệu
| Nhóm công việc | Làm thủ công | Có công cụ chuẩn hóa | Mức tiết kiệm |
| --- | --- | --- | --- |
| Gõ lại công thức Toán | 45 phút | 10 giây | 99% |
| Kẻ lại bảng Markdown | 20 phút | Tự động giữ khung | 100% |
| Căn lề chuẩn 3-2-2-2cm | 10 phút | Tự động Times New Roman 13pt | 100% |

## 3. Lưu ý học thuật quan trọng
- Giá gói sinh viên chỉ khoảng $5 – $10 mỗi tháng (giá tiền có ký hiệu \`$\` vẫn giữ nguyên, không bị nhận nhầm thành công thức Toán).
- Kiểm tra lại nguồn trích dẫn trước khi nộp bài qua hệ thống *Turnitin*.
- Luôn xuất định dạng **Times New Roman, cỡ 13pt, giãn dòng 1.3** theo chuẩn Bộ GD&ĐT.
`;

function renderSegments(segments: InlineSegment[]) {
  return segments.map((seg, i) => {
    switch (seg.type) {
      case "bold":
        return (
          <strong key={i} className="font-bold text-foreground">
            {seg.content}
          </strong>
        );
      case "italic":
        return (
          <em key={i} className="italic">
            {seg.content}
          </em>
        );
      case "boldItalic":
        return (
          <strong key={i} className="font-bold italic text-foreground">
            {seg.content}
          </strong>
        );
      case "code":
        return (
          <code
            key={i}
            className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground"
          >
            {seg.content}
          </code>
        );
      case "inlineMath":
        return (
          <span
            key={i}
            className="inline-flex items-center rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-300"
            title="Sẽ xuất thành Word Equation (OMML) thật"
          >
            {seg.content}
          </span>
        );
      default:
        return <React.Fragment key={i}>{seg.content}</React.Fragment>;
    }
  });
}

function PreviewBlock({ block }: { block: DocxBlock }) {
  switch (block.type) {
    case "heading":
      if (block.level === 1) {
        return (
          <h1 className="text-base font-bold text-foreground border-b border-border pb-1.5 mt-2">
            {renderSegments(block.segments)}
          </h1>
        );
      }
      if (block.level === 2) {
        return (
          <h2 className="text-sm font-bold text-foreground mt-3">
            {renderSegments(block.segments)}
          </h2>
        );
      }
      return (
        <h3 className="text-xs font-bold text-foreground mt-2.5">
          {renderSegments(block.segments)}
        </h3>
      );
    case "paragraph":
      return (
        <p className="text-xs leading-relaxed text-foreground/90">
          {renderSegments(block.segments)}
        </p>
      );
    case "mathBlock":
      return (
        <div className="my-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2.5 text-center">
          <div className="text-[10px] font-mono uppercase text-emerald-600 dark:text-emerald-400 mb-1">
            Word Equation (OMML)
          </div>
          <code className="font-mono text-xs text-foreground break-all">{block.latex}</code>
        </div>
      );
    case "table":
      return (
        <div className="my-2 overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-secondary/80 border-b border-border">
                {block.headers.map((h, i) => (
                  <th key={i} className="px-2.5 py-1.5 font-bold text-foreground border-r last:border-r-0 border-border">
                    {renderSegments(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, ri) => (
                <tr key={ri} className="border-b last:border-b-0 border-border">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-2.5 py-1.5 text-foreground/90 border-r last:border-r-0 border-border">
                      {renderSegments(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "bullet":
      return (
        <ul className="list-disc pl-5 space-y-1 text-xs text-foreground/90">
          {block.items.map((item, idx) => (
            <li key={idx}>{renderSegments(item)}</li>
          ))}
        </ul>
      );
    case "ordered":
      return (
        <ol className="list-decimal pl-5 space-y-1 text-xs text-foreground/90">
          {block.items.map((item, idx) => (
            <li key={idx}>{renderSegments(item)}</li>
          ))}
        </ol>
      );
    case "code":
      return (
        <pre className="my-2 rounded-xl border border-border bg-secondary/70 p-3 font-mono text-[11px] overflow-x-auto text-foreground">
          {block.content}
        </pre>
      );
    case "hr":
      return <hr className="my-3 border-border" />;
  }
}

export default function AiToWordTab() {
  const [markdown, setMarkdown] = useState(SAMPLE_AI_MARKDOWN);
  const [fileName, setFileName] = useState("bai-lam-chuan-word");
  const [fontSizePt, setFontSizePt] = useState(13);
  const [lineSpacing, setLineSpacing] = useState(1.3);
  const [justify, setJustify] = useState(true);
  const [standardVnMargins, setStandardVnMargins] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportedOk, setExportedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blocks = useMemo(() => parseMarkdownAst(markdown), [markdown]);

  const stats = useMemo(() => {
    let mathCount = 0;
    let tableCount = 0;
    for (const b of blocks) {
      if (b.type === "mathBlock") mathCount++;
      if (b.type === "table") tableCount++;
      if ("segments" in b) {
        mathCount += b.segments.filter((s) => s.type === "inlineMath").length;
      }
      if ("items" in b) {
        for (const item of b.items) {
          mathCount += item.filter((s) => s.type === "inlineMath").length;
        }
      }
    }
    return { blocks: blocks.length, mathCount, tableCount };
  }, [blocks]);

  const handleExport = async () => {
    if (!markdown.trim()) {
      setError("Vui lòng dán nội dung từ ChatGPT / Gemini / Claude trước khi xuất.");
      return;
    }
    setError(null);
    setExporting(true);
    try {
      const blob = await generateWordBlobFromMarkdown(markdown, {
        fontFamily: "Times New Roman",
        fontSizePt,
        lineSpacing,
        justify,
        standardVnMargins,
        title: fileName.trim() || "KhoDEE_Document",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeName = (fileName.trim() || "bai-lam-chuan-word").replace(/[^\w\-\u00C0-\u1EF9 ]+/g, "");
      a.download = `${safeName || "KhoDEE_Word"}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setExportedOk(true);
      setTimeout(() => setExportedOk(false), 2600);
      import("canvas-confetti")
        .then((mod) =>
          mod.default({ particleCount: 42, spread: 60, origin: { y: 0.72 } })
        )
        .catch(() => {});
    } catch {
      setError("Không thể xuất file .docx. Vui lòng kiểm tra lại nội dung và thử lại.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_EXPO }}
      className="space-y-5"
    >
      {/* Controls Bar */}
      <div className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5">
            <span className="text-muted-foreground font-medium">Cỡ chữ:</span>
            <select
              value={fontSizePt}
              onChange={(e) => setFontSizePt(Number(e.target.value))}
              className="min-h-[38px] rounded-lg border border-border bg-secondary px-2.5 text-xs font-semibold text-foreground"
            >
              <option value={12}>12pt</option>
              <option value={13}>13pt (Chuẩn ĐH)</option>
              <option value={14}>14pt</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5">
            <span className="text-muted-foreground font-medium">Giãn dòng:</span>
            <select
              value={lineSpacing}
              onChange={(e) => setLineSpacing(Number(e.target.value))}
              className="min-h-[38px] rounded-lg border border-border bg-secondary px-2.5 text-xs font-semibold text-foreground"
            >
              <option value={1.15}>1.15</option>
              <option value={1.3}>1.3 (Chuẩn)</option>
              <option value={1.5}>1.5</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={justify}
              onChange={(e) => setJustify(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-foreground"
            />
            <span className="font-medium text-foreground">Căn đều 2 bên</span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={standardVnMargins}
              onChange={(e) => setStandardVnMargins(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-foreground"
            />
            <span className="font-medium text-foreground">Lề chuẩn 3-2-2-2cm</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="Tên file xuất..."
            className="min-h-[42px] w-44 rounded-xl border border-border bg-background px-3 text-xs font-mono text-foreground"
          />
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-xs font-bold text-background hover:opacity-90 disabled:opacity-50 transition-all active:scale-[0.98]"
          >
            {exporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang tạo .docx...</span>
              </>
            ) : exportedOk ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span>Đã tải file Word!</span>
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                <span>Tải Word (.docx)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          {error}
        </div>
      )}

      {/* Split Editor & Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Markdown Input */}
        <div className="rounded-2xl border border-border bg-card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border bg-secondary/40">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <FileText className="h-4 w-4" />
              <span>Dán câu trả lời ChatGPT / Gemini / Claude</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMarkdown(SAMPLE_AI_MARKDOWN)}
                className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:bg-secondary transition-colors"
              >
                <Sparkles className="h-3 w-3" />
                <span>Bài mẫu</span>
              </button>
              <button
                type="button"
                onClick={() => setMarkdown("")}
                className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <Trash2 className="h-3 w-3" />
                <span>Xóa</span>
              </button>
            </div>
          </div>

          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            rows={18}
            placeholder="Bấm nút Copy trên ChatGPT / Gemini / Claude rồi dán (Ctrl+V) vào đây..."
            className="flex-1 w-full resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>

        {/* Right: Structured Live Preview */}
        <div className="rounded-2xl border border-border bg-card flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border bg-secondary/40">
            <span className="text-xs font-semibold text-foreground">
              Xem trước cấu trúc Word (Times New Roman {fontSizePt}pt)
            </span>
            <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                <Sigma className="h-3 w-3" />
                {stats.mathCount} công thức
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-secondary border border-border px-2 py-0.5 text-foreground">
                <TableIcon className="h-3 w-3" />
                {stats.tableCount} bảng
              </span>
            </div>
          </div>

          <div className="flex-1 max-h-[460px] overflow-y-auto p-5 space-y-2.5 bg-background/60">
            {blocks.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-12">
                Dán nội dung AI vào khung bên trái để xem trước cấu trúc Word...
              </p>
            ) : (
              blocks.map((block, idx) => <PreviewBlock key={idx} block={block} />)
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
