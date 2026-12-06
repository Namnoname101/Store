"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Copy, Search, Star, X } from "lucide-react";
import { SpotlightCard, SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";
import ToolsShell from "@/components/tools/ToolsShell";
import ToolsUpsellStrip from "@/components/tools/ToolsUpsellStrip";
import ToolsAttributionFooter from "@/components/tools/ToolsAttributionFooter";
import { buildAiLaunchUrl, interpolatePrompt, PROMPT_CATEGORY_META, STUDENT_PROMPTS, type PromptCategoryId, type StudentPromptItem } from "@/lib/tools/student-prompts";

const STORAGE_KEY = "khodee-saved-prompts-v1";
const sources = [
 { name: "Awesome ChatGPT Prompts", href: "https://prompts.chat" }, { name: "PromptLibrary.education", href: "https://promptlibrary.education" },
 { name: "FlowGPT", href: "https://flowgpt.com" }, { name: "PromptHero", href: "https://prompthero.com" },
 { name: "Onter", href: "https://onter.vn" }, { name: "PromptLib", href: "https://promptlib.vn" },
];
const control = "min-h-[44px] rounded-xl border border-border bg-background px-4 text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground";

function Workbench({ item, onClose }: { item: StudentPromptItem; onClose: () => void }) {
 const [values, setValues] = useState<Record<string, string>>({});
 const [copied, setCopied] = useState(false);
 const [notice, setNotice] = useState("");
 const dialog = useRef<HTMLDivElement>(null);
 const reduceMotion = useReducedMotion();
 const prompt = interpolatePrompt(item.template, values, item.variables);
 useEffect(() => {
  const previous = document.activeElement as HTMLElement | null;
  const oldOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  dialog.current?.focus();
  const onKey = (event: KeyboardEvent) => {
   if (event.key === "Escape") onClose();
   if (event.key !== "Tab" || !dialog.current) return;
   const focusable = Array.from(dialog.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]'));
   if (!focusable.length) return;
   const first = focusable[0], last = focusable[focusable.length - 1];
   if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
   else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  document.addEventListener("keydown", onKey);
  return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = oldOverflow; previous?.focus(); };
 }, [onClose]);
 const copy = async () => {
  try { await navigator.clipboard.writeText(prompt); setCopied(true); setNotice("Đã sao chép prompt."); window.setTimeout(() => setCopied(false), 2000); return true; }
  catch { setNotice("Không thể sao chép tự động. Hãy chọn và sao chép phần xem trước."); return false; }
 };
 const openGemini = async () => {
  // Open synchronously so browsers do not block a tab after the clipboard promise.
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  if (await copy()) { if (tab) tab.location.href = buildAiLaunchUrl("gemini", prompt); else setNotice("Đã sao chép. Trình duyệt chặn tab mới; hãy mở Gemini thủ công."); }
  else tab?.close();
 };
 const chunks = item.template.split(/(\{\{[^{}]+\}\})/g);
 return <motion.div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
  <motion.div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="workbench-title" initial={reduceMotion ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? {} : { opacity: 0, y: 16 }} transition={SPRING_SNAPPY} className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-border bg-background p-5 shadow-2xl outline-none sm:rounded-3xl sm:p-7">
   <div className="flex items-start justify-between gap-4 border-b border-border pb-5"><div><p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Prompt workbench / {PROMPT_CATEGORY_META[item.category].label}</p><h2 id="workbench-title" className="mt-2 text-2xl font-bold tracking-tight">{item.title}</h2><p className="mt-1 text-sm text-muted-foreground">{item.summary}</p></div><button className={`${control} !px-3`} onClick={onClose} aria-label="Đóng"><X className="h-5 w-5" /></button></div>
   <div className="mt-6 grid gap-6 md:grid-cols-2"><div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Điền thông tin</h3><div className="flex gap-2"><button className={`${control} !px-3 text-xs`} onClick={() => setValues(Object.fromEntries(item.variables.map(v => [v.key, v.defaultValue || v.placeholder.replace(/^Ví dụ: /, "")])))}>Điền mẫu</button><button className={`${control} !px-3 text-xs`} onClick={() => setValues({})}>Đặt lại</button></div></div>{item.variables.map(variable => <label key={variable.key} className="block text-sm font-medium">{variable.label}<textarea rows={3} value={values[variable.key] || ""} onChange={event => setValues(old => ({ ...old, [variable.key]: event.target.value }))} placeholder={variable.placeholder} className="mt-2 w-full resize-y rounded-xl border border-border bg-secondary/40 p-3 text-sm font-normal text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground" /></label>)}</div>
    <div><h3 className="font-semibold">Prompt của bạn</h3><p className="mt-1 text-xs text-muted-foreground">Nội dung cập nhật khi bạn điền thông tin.</p><div className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-secondary/40 p-4 text-sm leading-relaxed">{chunks.map((chunk, i) => { const match = /^\{\{([^{}]+)\}\}$/.exec(chunk); if (!match) return <React.Fragment key={i}>{chunk}</React.Fragment>; const v = item.variables.find(variable => variable.key === match[1]); if (!v) return <React.Fragment key={i}>{chunk}</React.Fragment>; const filled = !!values[v.key]?.trim(); return <span key={i} className={filled ? "rounded bg-foreground/10 px-0.5 font-semibold" : "text-muted-foreground"}>{interpolatePrompt(chunk, values, item.variables)}</span>; })}</div></div>
   </div>
   <div className="mt-6 flex flex-wrap gap-2"><button onClick={copy} className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-sm font-semibold text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-foreground"><motion.span key={copied ? "check" : "copy"} initial={reduceMotion ? false : { scale: 0.7 }} animate={{ scale: 1 }} transition={SPRING_SNAPPY}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</motion.span>{copied ? "Đã sao chép" : "Copy Prompt"}</button><a className={`${control} inline-flex items-center gap-1`} href={buildAiLaunchUrl("chatgpt", prompt)} target="_blank" rel="noopener noreferrer">Mở ChatGPT (GPT-6) <ArrowUpRight className="h-4 w-4" /></a><a className={`${control} inline-flex items-center gap-1`} href={buildAiLaunchUrl("claude", prompt)} target="_blank" rel="noopener noreferrer">Mở Claude 5.5 <ArrowUpRight className="h-4 w-4" /></a><button className={control} onClick={openGemini}>Copy &amp; Mở Gemini 4 Argon</button></div><p role="status" className="mt-3 min-h-5 text-xs text-muted-foreground">{notice}</p>
  </motion.div>
 </motion.div>;
}

export default function PromptLibraryClient() {
 const [category, setCategory] = useState<PromptCategoryId | "all">("all");
 const [query, setQuery] = useState("");
 const [onlySaved, setOnlySaved] = useState(false);
 const [saved, setSaved] = useState<string[]>([]);
 const [active, setActive] = useState<StudentPromptItem | null>(null);
 const reduceMotion = useReducedMotion();
 useEffect(() => { try { const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); if (Array.isArray(stored)) setSaved(stored.filter(x => typeof x === "string")); } catch { /* unavailable storage */ } }, []);
 const toggleSaved = (id: string) => setSaved(old => { const next = old.includes(id) ? old.filter(x => x !== id) : [...old, id]; try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* favorites still work for this session */ } return next; });
 const filtered = useMemo(() => { const term = query.trim().toLocaleLowerCase("vi"); return STUDENT_PROMPTS.filter(item => (category === "all" || item.category === category) && (!onlySaved || saved.includes(item.id)) && (!term || [item.title, item.summary, ...item.tags].join(" ").toLocaleLowerCase("vi").includes(term))); }, [category, query, onlySaved, saved]);
 return <ToolsShell badge="Kho Prompt Free • 60+ Mẫu" title="Kho Prompt Thực Chiến Sinh Viên" subtitle="Chọn một mẫu, thêm bối cảnh của bạn và bắt đầu học tập, sáng tạo hiệu quả hơn." activePath="/tools/kho-prompt">
  <section aria-label="Tìm và lọc prompt"><div className="flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><span className="sr-only">Tìm prompt</span><Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm theo chủ đề, kỹ năng..." className="min-h-[48px] w-full rounded-xl border border-border bg-card pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-foreground" /></label><button aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)} className={`${control} inline-flex items-center justify-center gap-2 ${onlySaved ? "bg-foreground text-background hover:bg-foreground/90" : ""}`}><Star className={`h-4 w-4 ${onlySaved ? "fill-current" : ""}`} /> Đã lưu <span className="font-mono text-xs">{saved.length}</span></button></div>
   <div className="mt-4 flex flex-wrap gap-2" aria-label="Danh mục">{([{ id: "all" as const, label: "Tất cả" }, ...Object.entries(PROMPT_CATEGORY_META).map(([id, meta]) => ({ id: id as PromptCategoryId, label: meta.label }))]).map(cat => <button key={cat.id} aria-pressed={category === cat.id} onClick={() => setCategory(cat.id)} className={`relative min-h-[44px] rounded-full px-4 text-xs font-semibold ${category === cat.id ? "text-background" : "border border-border text-muted-foreground hover:text-foreground"}`}>{category === cat.id && <motion.span layoutId={reduceMotion ? undefined : "prompt-cat-pill"} transition={SPRING_SNAPPY} className="absolute inset-0 rounded-full bg-foreground" />}<span className="relative">{cat.label}</span></button>)}</div>
   <div className="mb-4 mt-8 flex items-end justify-between gap-3"><div><p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Thư viện / {String(filtered.length).padStart(2, "0")}</p><h2 className="mt-1 text-xl font-bold tracking-tight">{category === "all" ? "Khám phá prompt" : PROMPT_CATEGORY_META[category].label}</h2><p className="mt-1 text-sm text-muted-foreground">{category === "all" ? "Chọn điểm bắt đầu phù hợp với mục tiêu của bạn." : PROMPT_CATEGORY_META[category].description}</p></div></div>
   {filtered.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Chưa tìm thấy prompt phù hợp. Hãy thử từ khóa hoặc bộ lọc khác.</div> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(item => <SpotlightCard key={item.id} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition duration-200 hover:-translate-y-1 hover:shadow-lg motion-reduce:transform-none">{item.visualPreset && <div className="relative h-36 overflow-hidden p-4 text-white" style={{ background: item.visualPreset.gradient }}><div className="absolute right-9 top-4 h-28 w-28 rotate-12 rounded-full border-[18px] border-white/10" /><div className="absolute right-16 top-9 h-16 w-16 rotate-45 border border-white/50" style={{ backgroundColor: item.visualPreset.accent }} /><div className="relative flex justify-between font-mono text-[10px] tracking-widest"><span>{item.visualPreset.badge}</span><span>{item.visualPreset.ratio}</span></div><span className="absolute bottom-4 left-4 font-mono text-[10px] tracking-widest">{item.visualPreset.styleTag} / STUDENT STUDIO</span></div>}<div className="flex flex-1 flex-col p-5"><div className="flex items-start justify-between gap-2"><span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{PROMPT_CATEGORY_META[item.category].label}</span><button aria-label={`${saved.includes(item.id) ? "Bỏ lưu" : "Lưu"} ${item.title}`} aria-pressed={saved.includes(item.id)} onClick={() => toggleSaved(item.id)} className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"><Star className={`h-5 w-5 ${saved.includes(item.id) ? "fill-current" : ""}`} /></button></div><h3 className="mt-2 text-lg font-bold tracking-tight">{item.title}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{item.summary}</p><div className="mt-4 flex flex-wrap gap-1.5">{item.targetModels.map(model => <span key={model} className="rounded-md bg-secondary px-2 py-1 text-[10px] font-medium text-muted-foreground">{model}</span>)}</div><button onClick={() => setActive(item)} className="mt-5 flex min-h-[44px] items-center justify-between border-t border-border pt-3 text-sm font-semibold hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground">Dùng prompt <ArrowUpRight className="h-4 w-4" /></button></div></SpotlightCard>)}</div>}
  </section><ToolsUpsellStrip context="prompt" /><ToolsAttributionFooter sources={sources} /><AnimatePresence>{active && <Workbench key={active.id} item={active} onClose={() => setActive(null)} />}</AnimatePresence>
 </ToolsShell>;
}
