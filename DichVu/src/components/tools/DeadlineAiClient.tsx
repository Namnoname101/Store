"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { copyTextSafe } from "@/lib/clipboard";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";
import ToolsShell from "@/components/tools/ToolsShell";
import ToolsUpsellStrip from "@/components/tools/ToolsUpsellStrip";
import ToolsAttributionFooter from "@/components/tools/ToolsAttributionFooter";
import { scanAiCliches } from "@/lib/tools/humanize-scanner";

type Mode = "breakdown" | "defense" | "humanize";
type Todo = { id: string; title: string; tip: string; minutes: number; done: boolean };
const key = "khodee-deadline-todos-v1";
const tabs: { id: Mode; label: string }[] = [{ id: "breakdown", label: "Chia nhỏ Deadline" }, { id: "defense", label: "Giả lập Phản biện" }, { id: "humanize", label: "Humanize & Khử mùi AI" }];
const field = "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground/60";
const button = "min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 disabled:opacity-50";
const primary = `${button} bg-foreground text-background hover:bg-foreground/85`;
const levels = { low: "Thấp", medium: "Trung bình", high: "Cao" };

function Highlight({ text }: { text: string }) {
  const scan = scanAiCliches(text);
  let cursor = 0;
  return <>{scan.matches.map((m, i) => { const before = text.slice(cursor, m.start); cursor = m.end; return <span key={i}>{before}<mark title={m.suggestion} className="rounded bg-amber-200 text-black">{m.phrase}</mark></span>; })}{text.slice(cursor)}</>;
}

export default function DeadlineAiClient() {
  const [mode, setMode] = useState<Mode>("breakdown");
  const [inputs, setInputs] = useState<Record<Mode, string>>({ breakdown: "", defense: "", humanize: "" });
  const [timeframe, setTimeframe] = useState("");
  const [granularity, setGranularity] = useState(2);
  const [strictness, setStrictness] = useState("standard");
  const [tone, setTone] = useState("natural");
  const [language, setLanguage] = useState("vi");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [custom, setCustom] = useState("");
  const [outputs, setOutputs] = useState<Record<Mode, string>>({ breakdown: "", defense: "", humanize: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [limited, setLimited] = useState(false);
  const [copied, setCopied] = useState(false);
  const reducedMotion = useReducedMotion();
  const previousProgress = useRef(0);
  const scan = useMemo(() => scanAiCliches(inputs.humanize), [inputs.humanize]);
  const outputScan = useMemo(() => scanAiCliches(outputs.humanize), [outputs.humanize]);
  const complete = todos.filter(t => t.done).length;
  const progress = todos.length ? Math.round(complete / todos.length * 100) : 0;
  useEffect(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "breakdown" || tab === "defense" || tab === "humanize") setMode(tab);
    } catch {}
  }, []);
  useEffect(() => { try { const saved = JSON.parse(localStorage.getItem(key) || "[]"); if (Array.isArray(saved)) setTodos(saved.filter((t): t is Todo => t && typeof t.id === "string" && typeof t.title === "string" && typeof t.done === "boolean")); } catch {} setLoaded(true); }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(key, JSON.stringify(todos)); } catch {} }, [todos, loaded]);
  useEffect(() => { if (loaded && previousProgress.current < 100 && progress === 100 && !reducedMotion) void import("canvas-confetti").then(({ default: confetti }) => confetti({ particleCount: 90, spread: 65 })); previousProgress.current = progress; }, [progress, loaded, reducedMotion]);

  async function generate() {
    const input = inputs[mode].trim();
    if (!input || input.length > 6000) { setError("Vui lòng nhập nội dung từ 1 đến 6000 ký tự."); return; }
    const current = mode;
    setBusy(true); setError(""); setLimited(false); setOutputs(o => ({ ...o, [current]: "" }));
    let accumulated = "";
    let seenSteps = 0;
    try {
      const response = await fetch("/api/tools/deadline-ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: current, input, options: { timeframe, granularity, strictness, tone, language } }) });
      if (!response.ok) { const data = await response.json().catch(() => ({})); if (response.status === 429) setLimited(true); throw new Error(data.error || "Không thể tạo nội dung. Vui lòng thử lại."); }
      if (!response.body) throw new Error("Không nhận được nội dung từ máy chủ.");
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = "";
      while (true) {
        const { value, done } = await reader.read(); buffer += decoder.decode(value, { stream: !done });
        const events = buffer.split(/\r?\n\r?\n/); buffer = events.pop() || "";
        for (const event of events) for (const line of event.split(/\r?\n/)) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim(); if (data === "[DONE]") continue;
          const message = JSON.parse(data); if (message.error) throw new Error(message.error);
          if (typeof message.text !== "string") continue;
          accumulated += message.text; setOutputs(o => ({ ...o, [current]: accumulated }));
          if (current === "breakdown") {
            const steps = [...accumulated.matchAll(/\[STEP\|(\d+)\|([^|\]\n]+)\|([^\]\n]+)\]/g)];
            const added = steps.slice(seenSteps).map(m => ({ id: crypto.randomUUID(), minutes: Number(m[1]), title: m[2].trim(), tip: m[3].trim(), done: false }));
            seenSteps = steps.length;
            if (added.length) setTodos(existing => [...existing, ...added]);
          }
        }
        if (done) break;
      }
      if (current === "breakdown" && !seenSteps) setError("Chưa đọc được các bước. Hãy thử tạo lại.");
    } catch (e) { setError(e instanceof Error ? e.message : "Đã xảy ra lỗi, vui lòng thử lại."); }
    finally { setBusy(false); }
  }
  async function copy(text: string) { try { await copyTextSafe(text); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setError("Không thể sao chép. Hãy chọn và sao chép văn bản thủ công."); } }
  const setInput = (value: string) => setInputs(i => ({ ...i, [mode]: value }));
  const defenseBlocks = outputs.defense.split(/(?=###\s*Câu\s*\d+\s*:)/i).filter(s => s.trim());

  return <ToolsShell badge="AI Cứu Deadline • 15 lượt/giờ" title="Bộ Công Cụ AI Cứu Deadline Sinh Viên" subtitle="Chia việc dễ bắt đầu, luyện phản biện và biên tập bài viết theo giọng của bạn." activePath="/tools/cuu-deadline">
    <div className="mx-auto max-w-5xl pb-12">
      <div role="tablist" aria-label="Công cụ cứu deadline" className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-secondary/40 p-1.5">
        {tabs.map(tab => <button key={tab.id} role="tab" aria-selected={mode === tab.id} onClick={() => { setMode(tab.id); setError(""); setLimited(false); }} className="relative min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"><span className="relative z-10">{tab.label}</span>{mode === tab.id && <motion.span layoutId="deadline-tab-pill" transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY} className="absolute inset-0 rounded-xl bg-background shadow-sm" />}</button>)}
      </div>
      <AnimatePresence mode="wait"><motion.section key={mode} role="tabpanel" initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? {} : { opacity: 0, y: -8 }} transition={{ duration: 0.18 }} className="mt-6 space-y-5">
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 space-y-5">
          <div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{mode === "breakdown" ? "01 / Magic ToDo" : mode === "defense" ? "02 / Luyện phản biện" : "03 / Biên tập văn bản"}</p><h2 className="mt-2 text-xl font-bold">{mode === "breakdown" ? "Bắt đầu từ một bước nhỏ" : mode === "defense" ? "Tập trả lời trước hội đồng" : "Viết tự nhiên hơn"}</h2><p className="mt-1 text-sm text-muted-foreground">{mode === "breakdown" ? "Dán đề bài, rồi biến nó thành các bước có thể thực hiện ngay." : mode === "defense" ? "Thêm đề tài và dàn ý để nhận câu hỏi luyện tập sát nội dung." : "Nhận gợi ý về cách diễn đạt; điểm chỉ phản ánh mật độ cụm từ, không xác định văn bản do AI viết."}</p></div>
          <label className="block space-y-2 text-sm font-semibold"><span>{mode === "breakdown" ? "Đề bài của bạn" : mode === "defense" ? "Đề tài và dàn ý / slide" : "Văn bản cần biên tập"}</span><textarea className={`${field} min-h-40 resize-y font-normal`} value={inputs[mode]} maxLength={6000} onChange={e => setInput(e.target.value)} placeholder={mode === "breakdown" ? "Ví dụ: Viết báo cáo nghiên cứu về hành vi tiêu dùng..." : mode === "defense" ? "Nhập đề tài, phương pháp, kết quả và dàn ý..." : "Dán văn bản của bạn vào đây..."} /><span className="block text-right text-xs font-normal text-muted-foreground">{inputs[mode].length}/6000</span></label>
          {mode === "breakdown" && <><div className="flex flex-wrap gap-2"><span className="py-2 text-xs text-muted-foreground">Thử ví dụ:</span>{["Viết tiểu luận 2000 từ về biến đổi khí hậu", "Chuẩn bị bài thuyết trình nhóm 10 phút"].map(s => <button key={s} className={`${button} text-xs`} onClick={() => setInput(s)}>{s}</button>)}</div><div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-semibold block">Hạn nộp<input className={field} value={timeframe} onChange={e => setTimeframe(e.target.value)} placeholder="Ví dụ: tối thứ Sáu, còn 2 ngày" maxLength={100} /></label><label className="space-y-2 text-sm font-semibold block">Độ chia nhỏ<select className={field} value={granularity} onChange={e => setGranularity(Number(e.target.value))}><option value={1}>Gọn</option><option value={2}>Chi tiết</option><option value={3}>Siêu nhỏ 15 phút</option></select></label></div></>}
          {mode === "defense" && <div className="flex flex-wrap items-end gap-4"><label className="space-y-2 text-sm font-semibold block flex-1 min-w-48">Độ khó tính<select className={field} value={strictness} onChange={e => setStrictness(e.target.value)}><option value="friendly">Thân thiện</option><option value="standard">Chuẩn hội đồng</option><option value="strict">Gắt gao</option></select></label><button className={button} onClick={() => setInput("Đề tài: Tác động của mạng xã hội đến thói quen học tập. Dàn ý: khảo sát sinh viên, phân tích thời gian sử dụng và đối chiếu kết quả học tập.")}>Dùng nội dung mẫu</button></div>}
          {mode === "humanize" && <><div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-semibold block">Giọng văn<select className={field} value={tone} onChange={e => setTone(e.target.value)}><option value="natural">Tự nhiên</option><option value="academic">Học thuật</option><option value="deep">Biên tập sâu</option></select></label><label className="space-y-2 text-sm font-semibold block">Ngôn ngữ<select className={field} value={language} onChange={e => setLanguage(e.target.value)}><option value="vi">Tiếng Việt</option><option value="en">English</option></select></label></div><div className="rounded-xl border border-border bg-secondary/30 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-sm">Các cụm từ nên xem lại</h3><span className="rounded-full border border-border px-3 py-1 text-xs font-semibold">{levels[scan.level]} · {scan.score}/100</span></div><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{inputs.humanize ? <Highlight text={inputs.humanize} /> : "Nhập văn bản để xem các cụm từ được đánh dấu."}</p>{scan.matches.length > 0 && <ul className="mt-3 space-y-1 text-xs text-muted-foreground">{scan.matches.map((m, i) => <li key={i}>“{m.phrase}”: {m.suggestion}</li>)}</ul>}</div></>}
          <button onClick={generate} disabled={busy} className={primary}>{busy ? "Đang tạo nội dung…" : mode === "breakdown" ? "Chia nhỏ công việc" : mode === "defense" ? "Tạo câu hỏi phản biện" : "Biên tập văn bản"}</button>
        </div>
        {error && <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"><p>{error}</p>{limited && <p className="mt-2">Khám phá <a className="underline" href="/#catalog">ChatGPT Plus (GPT-6 / o3), Gemini 4 Argon và Claude 5.5 tại KhoDEE</a>.</p>}</div>}
        {mode === "breakdown" && <div className="rounded-2xl border border-border bg-card p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">Danh sách công việc</h3><p className="text-sm text-muted-foreground">{complete}/{todos.length} đã hoàn thành · {progress}%</p></div><button className={button} onClick={() => setTodos([])} disabled={!todos.length}>Xóa tất cả</button></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ"><motion.div className="h-full bg-foreground" animate={{ width: `${progress}%` }} transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY} /></div><div className="mt-4 space-y-2">{todos.map(todo => <div key={todo.id} className="flex items-start gap-3 rounded-xl border border-border p-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-foreground" checked={todo.done} onChange={() => setTodos(ts => ts.map(t => t.id === todo.id ? { ...t, done: !t.done } : t))} aria-label={`Hoàn thành ${todo.title}`} /><div className="min-w-0 flex-1"><p className={`font-medium text-sm ${todo.done ? "line-through text-muted-foreground" : ""}`}>{todo.title}</p><p className="mt-1 text-xs text-muted-foreground">{todo.minutes > 0 && `${todo.minutes} phút · `}{todo.tip}</p></div><button className={`${button} min-w-11`} aria-label={`Xóa ${todo.title}`} onClick={() => setTodos(ts => ts.filter(t => t.id !== todo.id))}>×</button></div>)}</div><form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); if (custom.trim()) { setTodos(ts => [...ts, { id: crypto.randomUUID(), title: custom.trim(), tip: "", minutes: 0, done: false }]); setCustom(""); } }}><label className="sr-only" htmlFor="custom-task">Việc tự thêm</label><input id="custom-task" className={field} value={custom} onChange={e => setCustom(e.target.value)} placeholder="Thêm việc của bạn" /><button className={button} type="submit">Thêm</button></form></div>}
        {mode === "defense" && outputs.defense && <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="font-bold">Câu hỏi luyện tập</h3><button className={button} onClick={() => copy(outputs.defense)}>{copied ? "Đã sao chép" : "Sao chép tất cả"}</button></div>{defenseBlocks.map((block, i) => <article key={i} className="whitespace-pre-wrap rounded-2xl border border-border bg-card p-5 text-sm leading-7">{block.split(/(\*\*[^*]+\*\*|###\s*Câu\s*\d+:[^\n]*)/g).map((part, j) => part.startsWith("###") ? <h4 key={j} className="font-bold text-base">{part.replace(/^###\s*/, "")}</h4> : part.startsWith("**") ? <strong key={j}>{part.slice(2, -2)}</strong> : <span key={j}>{part}</span>)}</article>)}</div>}
        {mode === "humanize" && outputs.humanize && <div className="grid gap-4 md:grid-cols-2">{[{ title: "Bản gốc", text: inputs.humanize, result: scan }, { title: "Bản biên tập", text: outputs.humanize, result: outputScan }].map(item => <article key={item.title} className="rounded-2xl border border-border bg-card p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{item.title}</h3><span className="text-xs font-semibold">{levels[item.result.level]} · {item.result.score}/100</span></div><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7"><Highlight text={item.text} /></p>{item.title === "Bản biên tập" && <><p className="mt-4 text-xs text-muted-foreground">Hãy kiểm tra lại nội dung và trích dẫn trước khi sử dụng.</p><button className={`${button} mt-3`} onClick={() => copy(item.text)}>{copied ? "Đã sao chép" : "Sao chép"}</button></>}</article>)}</div>}
      </motion.section></AnimatePresence>
      <ToolsUpsellStrip context="deadline" /><ToolsAttributionFooter sources={[{ name: "Goblin.tools", href: "https://goblin.tools" }, { name: "MagicSchool", href: "https://www.magicschool.ai" }, { name: "QuillBot", href: "https://quillbot.com" }]} />
    </div>
  </ToolsShell>;
}
