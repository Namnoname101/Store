"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Copy, Download, Eye, FileText, Printer, X } from "lucide-react";
import ToolsShell from "@/components/tools/ToolsShell";
import ToolsUpsellStrip from "@/components/tools/ToolsUpsellStrip";
import ToolsAttributionFooter from "@/components/tools/ToolsAttributionFooter";
import { SpotlightCard, SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";
import { buildCvMarkdown, CANVA_SLIDE_PACKS, DEFAULT_STUDENT_CV, NOTION_TEMPLATES, STUDENT_WORD_TEMPLATES, type StudentCvData, type TemplateCategory } from "@/lib/tools/student-templates";

const tabs: { id: TemplateCategory; label: string; short: string }[] = [
  { id: "word", label: "Mẫu Word", short: "01" }, { id: "cv", label: "Tạo CV ATS", short: "02" },
  { id: "notion", label: "Notion Student Hub", short: "03" }, { id: "canva", label: "Slide Canva", short: "04" },
];
const button = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold transition-colors hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const primary = `${button} border-foreground bg-foreground text-background hover:bg-foreground/85`;

function MarkdownPreview({ text }: { text: string }) {
  return <div className="space-y-2 text-sm leading-relaxed">{text.split("\n").map((line, index) => {
    if (!line.trim()) return <div key={index} className="h-1" />;
    if (line.startsWith("# ")) return <h3 key={index} className="mt-4 text-lg font-bold">{line.slice(2)}</h3>;
    if (line.startsWith("## ")) return <h4 key={index} className="mt-4 border-b border-border pb-1 font-bold">{line.slice(3)}</h4>;
    if (line.startsWith("### ")) return <h5 key={index} className="font-semibold">{line.slice(4)}</h5>;
    if (/^\|\s*[-:]+/.test(line)) return null;
    if (line.startsWith("|")) return <div key={index} className="rounded bg-secondary/60 px-2 py-1 text-xs">{line.split("|").filter(Boolean).join(" · ")}</div>;
    if (line.startsWith("> ")) return <blockquote key={index} className="border-l-2 border-foreground/40 pl-3 text-muted-foreground">{line.slice(2)}</blockquote>;
    return <p key={index}>{line.startsWith("- [ ] ") ? `☐ ${line.slice(6)}` : line}</p>;
  })}</div>;
}

function CvPreview({ cv }: { cv: StudentCvData }) {
  return <article id="student-cv-print" className="mx-auto min-h-[297mm] w-full max-w-[210mm] overflow-hidden bg-white p-7 text-black shadow-lg sm:p-12" style={{ fontFamily: "Arial, sans-serif" }}>
    <h2 className="break-words text-3xl font-bold tracking-wide">{cv.fullName}</h2>
    <p className="mt-2 text-sm font-semibold">{cv.education}</p>
    <p className="mt-2 text-xs">GPA: {cv.gpa}</p><p className="mt-2 break-words text-xs">{cv.contact}</p>
    {[["MỤC TIÊU NGHỀ NGHIỆP", cv.objective], ["DỰ ÁN VÀ HOẠT ĐỘNG", cv.experience], ["KỸ NĂNG", cv.skills]].map(([title, content]) => <section key={title} className="mt-7"><h3 className="border-b-2 border-black pb-1 text-xs font-bold tracking-widest">{title}</h3><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{content}</p></section>)}
  </article>;
}

export default function TemplatesHubClient() {
  const [tab, setTab] = useState<TemplateCategory>("word");
  const [cv, setCv] = useState<StudentCvData>(DEFAULT_STUDENT_CV);
  const [preview, setPreview] = useState<(typeof STUDENT_WORD_TEMPLATES)[number] | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => { if (preview && dialog.current && !dialog.current.open) dialog.current.showModal(); }, [preview]);

  async function download(markdown: string, filename: string) {
    setBusy(true); setStatus("");
    try {
      const { generateWordBlobFromMarkdown } = await import("@/lib/tools/markdown-to-docx");
      const blob = await generateWordBlobFromMarkdown(markdown);
      const url = URL.createObjectURL(blob); const link = document.createElement("a");
      link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Đã tạo file Word. Kiểm tra mục tải xuống của trình duyệt.");
      if (!reduced) void import("canvas-confetti").then(({ default: confetti }) => confetti({ particleCount: 35, spread: 55, origin: { y: 0.75 }, colors: ["#111111", "#999999", "#dddddd"] })).catch(() => {});
    } catch { setStatus("Không thể tạo file Word. Vui lòng thử lại."); } finally { setBusy(false); }
  }
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setStatus("Đã sao chép vào bộ nhớ tạm."); }
    catch { setStatus("Không thể sao chép tự động. Hãy thử lại hoặc kiểm tra quyền trình duyệt."); }
  }
  const fields: { key: keyof StudentCvData; label: string; multiline?: boolean }[] = [
    { key: "fullName", label: "Họ tên" }, { key: "education", label: "Ngành / Trường" }, { key: "gpa", label: "GPA" }, { key: "contact", label: "Email / SĐT / Link" },
    { key: "objective", label: "Mục tiêu", multiline: true }, { key: "experience", label: "Dự án / Hoạt động CLB", multiline: true }, { key: "skills", label: "Kỹ năng", multiline: true },
  ];

  return <ToolsShell badge="Kho Template Free • Tải Ngay" title="Kho Template Học Tập & CV Sinh Viên" subtitle="Tải mẫu Word, tạo CV, sắp xếp việc học trên Notion và tìm cảm hứng thuyết trình cùng Canva." activePath="/tools/templates">
    <style>{`@media print { @page { size: A4; margin: 0; } body * { visibility: hidden !important; } #student-cv-print, #student-cv-print * { visibility: visible !important; } #student-cv-print { position: absolute !important; left: 0; top: 0; width: 210mm !important; max-width: none !important; min-height: 297mm; box-shadow: none !important; padding: 18mm !important; } }`}</style>
    <div className="overflow-x-auto pb-2"><div role="tablist" aria-label="Danh mục template" className="inline-flex min-w-max gap-1 rounded-2xl border border-border bg-card p-1.5">{tabs.map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} aria-controls={`panel-${item.id}`} id={`tab-${item.id}`} onClick={() => { setTab(item.id); setStatus(""); }} className={`relative min-h-[44px] rounded-xl px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${tab === item.id ? "text-background" : "text-muted-foreground hover:text-foreground"}`}>
      {tab === item.id && <motion.span layoutId="tpl-cat-pill" transition={reduced ? { duration: 0 } : SPRING_SNAPPY} className="absolute inset-0 rounded-xl bg-foreground" />}<span className="relative"><span className="mr-2 font-mono text-xs opacity-60">{item.short}</span>{item.label}</span>
    </button>)}</div></div>
    <p role="status" aria-live="polite" className="min-h-6 pt-2 text-sm text-muted-foreground">{status}</p>
    <AnimatePresence mode="wait"><motion.div key={tab} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
      {tab === "word" && <section><div className="mb-5"><h2 className="text-xl font-bold">Mẫu Word (.docx) tải ngay</h2><p className="mt-1 text-sm text-muted-foreground">Chọn mẫu, xem trước và thay nội dung trong Word theo yêu cầu của trường.</p></div><div className="grid gap-4 md:grid-cols-2">{STUDENT_WORD_TEMPLATES.map((item, index) => <SpotlightCard key={item.id} className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="flex items-center justify-between"><span className="font-mono text-xs text-muted-foreground">WORD / 0{index + 1}</span><FileText className="h-5 w-5" aria-hidden="true" /></div><h3 className="mt-5 text-lg font-bold leading-snug">{item.title}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{item.summary}</p><div className="mt-6 flex flex-wrap gap-2"><button type="button" className={button} onClick={() => setPreview(item)}><Eye className="h-4 w-4" /> Xem trước</button><button type="button" disabled={busy} className={primary} onClick={() => void download(item.markdown, `${item.id}.docx`)}><Download className="h-4 w-4" /> Tải .docx</button></div></SpotlightCard>)}</div><p className="mt-4 text-xs text-muted-foreground">Mẫu tham khảo; đối chiếu biểu mẫu và quy định trình bày của cơ sở đào tạo trước khi nộp.</p></section>}
      {tab === "cv" && <section><div className="mb-5"><h2 className="text-xl font-bold">Tạo CV Sinh Viên Chuẩn ATS</h2><p className="mt-1 text-sm text-muted-foreground">Chỉnh nội dung bên trái để xem CV ngay. Dùng thông tin và kết quả thực tế của bạn.</p></div><div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"><div className="rounded-2xl border border-border bg-card p-5"><div className="space-y-4">{fields.map(field => <label key={field.key} className="block text-sm font-semibold">{field.label}{field.multiline ? <textarea rows={4} value={cv[field.key]} onChange={event => setCv({ ...cv, [field.key]: event.target.value })} className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 font-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground" /> : <input value={cv[field.key]} onChange={event => setCv({ ...cv, [field.key]: event.target.value })} className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border bg-background px-3 font-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground" />}</label>)}</div><div className="mt-6 flex flex-wrap gap-2"><button type="button" disabled={busy} className={primary} onClick={() => void download(buildCvMarkdown(cv), "cv-sinh-vien.docx")}><Download className="h-4 w-4" /> Tải file Word (.docx)</button><button type="button" className={button} onClick={() => window.print()}><Printer className="h-4 w-4" /> In / Lưu PDF</button></div></div><div className="min-w-0 rounded-2xl bg-secondary p-3 sm:p-5"><div className="mb-3 flex items-center justify-between text-xs font-semibold text-muted-foreground"><span>XEM TRƯỚC TRỰC TIẾP</span><span>A4</span></div><CvPreview cv={cv} /></div></div></section>}
      {tab === "notion" && <section><div className="mb-5"><h2 className="text-xl font-bold">Notion Student Hub</h2><p className="mt-1 text-sm text-muted-foreground">Sao chép nội dung Markdown và dán vào một trang Notion mới.</p></div><div className="grid gap-4 lg:grid-cols-3">{NOTION_TEMPLATES.map(item => <SpotlightCard key={item.id} className="flex flex-col rounded-2xl border border-border bg-card p-5"><span className="font-mono text-xs text-muted-foreground">WORKSPACE / NOTION</span><h3 className="mt-4 text-lg font-bold">{item.title}</h3><p className="mt-2 text-sm text-muted-foreground">{item.summary}</p><div className="my-5 max-h-72 flex-1 overflow-auto rounded-xl border border-border bg-background p-4"><MarkdownPreview text={item.markdown} /></div><div className="flex flex-wrap gap-2"><button type="button" className={primary} onClick={() => void copy(item.markdown)}><Copy className="h-4 w-4" /> Copy dán vào Notion</button><a className={button} href={item.url} target="_blank" rel="noopener noreferrer">Notion Templates <ArrowUpRight className="h-4 w-4" /></a></div></SpotlightCard>)}</div></section>}
      {tab === "canva" && <section><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold">Slide Canva Thuyết Trình</h2><p className="mt-1 text-sm text-muted-foreground">Chọn phong cách và tìm mẫu bằng từ khóa gợi ý.</p></div><a href="https://www.canva.com/education/" target="_blank" rel="noopener noreferrer" className={button}>Canva Education <ArrowUpRight className="h-4 w-4" /></a></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{CANVA_SLIDE_PACKS.map((item, index) => <SpotlightCard key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card"><div className="relative flex aspect-[16/9] flex-col justify-between overflow-hidden p-5" style={{ backgroundColor: item.palette[0], color: item.palette[1] }}><div className="flex justify-between font-mono text-[10px] font-bold uppercase tracking-widest"><span>STUDENT PRESENTATION</span><span>0{index + 1}</span></div><div className="relative z-10 max-w-[75%] text-2xl font-black uppercase leading-none tracking-tight">{item.title}</div><div className="absolute -bottom-10 -right-4 h-32 w-32 rotate-12 border-[18px]" style={{ borderColor: item.palette[2] }} aria-hidden="true" /></div><div className="p-5"><h3 className="font-bold">{item.title}</h3><p className="mt-2 break-words font-mono text-xs text-muted-foreground">{item.keyword}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" className={button} onClick={() => void copy(item.keyword)}><Copy className="h-4 w-4" /> Copy từ khóa</button><a className={primary} href={item.url} target="_blank" rel="noopener noreferrer">Mở mẫu trên Canva <ArrowUpRight className="h-4 w-4" /></a></div></div></SpotlightCard>)}</div></section>}
    </motion.div></AnimatePresence>
    <ToolsUpsellStrip context="template" /><ToolsAttributionFooter sources={[{ name: "Notion Templates", href: "https://www.notion.com/templates" }, { name: "Canva Education", href: "https://www.canva.com/education/" }, { name: "Papero", href: "https://papero.ai" }]} />
    {preview && <dialog ref={dialog} onClose={() => setPreview(null)} aria-labelledby="template-preview-title" className="max-h-[85vh] w-[min(92vw,720px)] rounded-2xl border border-border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/60"><div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-background p-5"><h2 id="template-preview-title" className="font-bold">{preview.title}</h2><button type="button" aria-label="Đóng xem trước" className={`${button} shrink-0 px-3`} onClick={() => dialog.current?.close()}><X className="h-5 w-5" /></button></div><div className="p-5 sm:p-7"><MarkdownPreview text={preview.markdown} /><button type="button" disabled={busy} className={`${primary} mt-6`} onClick={() => void download(preview.markdown, `${preview.id}.docx`)}><Download className="h-4 w-4" /> Tải file Word</button></div></dialog>}
  </ToolsShell>;
}
