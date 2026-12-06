# KhoDEE Student Free Tools Hub (`/tools`) — Design Specification

**Date:** 2026-12-06  
**Status:** Draft for Review  
**Scope:** Multi-page free student tools & resource hub on `daitruongstore` (Next.js 14 App Router, Tailwind CSS, Framer Motion, Fly.io 512MB VM).

---

## 1. Goals & Constraints

1. **Audience & Purpose:** Serve Vietnamese high school and university students (HSSV ĐH) with genuinely effective, zero-login free utilities that solve recurring weekly/semester pain points, drive organic SEO & TikTok/Threads traffic, and naturally convert visitors into paid KhoDEE products (ChatGPT Plus, Gemini 4 Argon / Google One 5TB, Claude 5.5/5.6, Canva Pro, Office 365, Quizlet Plus).
2. **Fly.io Free/512MB VM Safety:**
   - All heavy document/media processing (`.docx` generation, LaTeX-to-OMML conversion, PDF merge/split/image-to-PDF, HEIC/WebP conversion) runs **100% client-side** via dynamic `import()` chunks loaded only when a user opens the relevant tab.
   - Zero extra persistent files on the 1GB `/data` volume and zero DB schema changes required.
   - Only **one** lightweight streaming API route (`/api/tools/deadline-ai`) reusing the existing `src/lib/gemini-client.ts` + `src/lib/rate-limiter.ts` (`15 requests / IP / hour`) with payload size caps.
3. **Frontier AI Naming Compliance (`GEMINI.md`):** All customer-facing AI references use current frontier models from `src/lib/constants/ai-models.ts` (Gemini 4 Argon / 3.8 Flash, Claude 5.5 / 5.6, GPT-6 series / o3).
4. **Originality & Attribution:** All Vietnamese prompts, cover-page presets, and `.docx` templates are cleanly authored in-repo (never scraped copyrighted content), paired with curated links to public free platforms (`Notion`, `Canva`, `PromptLibrary.education`, `Awesome ChatGPT Prompts`) and a subtle, low-contrast attribution line at page footers (`text-[10px] text-muted-foreground/45`).

---

## 2. Visual & Motion Design System

Aligned strictly with KhoDEE's **Monolith Swiss Monochrome** theme and `src/components/motion/MotionPrimitives.tsx`:

- **Reusable Motion Primitives:**
  - `TextMaskLine` for editorial hero headlines on `/tools` and each sub-page.
  - `SpotlightCard` for cursor-tracking monochrome light-falloff cards on hub cards, prompt cards, and template cards.
  - `ScrollReveal` with staggered delays for card grids.
  - `SPRING_SNAPPY` shared `layoutId` sliding tab indicator pills across all multi-tab tools (`kho-prompt`, `cuu-deadline`, `tien-ich`, `templates`).
  - `AnimatePresence mode="wait"` GPU-only (`opacity`, `y`, `scale`) transitions between tool tabs, variable drawers, and live previews.
  - Tactile micro-feedback: spring copy confirmation states, animated progress bar/ring on Magic ToDo checklist, and lightweight `canvas-confetti` burst on completing a deadline checklist or exporting a finished thesis cover / `.docx`.
- **Accessibility & Performance:** Respects `prefers-reduced-motion`, minimum 44px touch targets on mobile, full dark/light mode parity via semantic CSS tokens (`bg-background`, `bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`).

---

## 3. Route Architecture & Navigation

| Route | Title | Engine | Target SEO Keywords |
|---|---|---|---|
| `/tools` | Trạm Công Cụ Sinh Viên Miễn Phí | Static + Client Hub | công cụ miễn phí cho sinh viên, tiện ích ai học tập |
| `/tools/kho-prompt` | Kho Prompt Thực Chiến Sinh Viên | 100% Client | kho prompt sinh viên, prompt chatgpt tiểu luận, prompt tạo ảnh |
| `/tools/cuu-deadline` | Bộ AI Cứu Deadline (ToDo • Phản Biện • Humanize) | Gemini SSE API (15/IP/hr) | humanize ai tiếng việt, giả lập phản biện, chia nhỏ deadline |
| `/tools/tien-ich` | Trạm Tiện Ích 0đ (AI→Word • Bìa • APA 7 • PDF/Ảnh) | 100% Client (lazy libs) | copy chatgpt sang word không lỗi công thức, tạo bìa tiểu luận word, trích dẫn apa 7 tiếng việt |
| `/tools/templates` | Kho Template Free (Word • CV • Notion • Canva) | 100% Client | mẫu bìa tiểu luận word, template notion sinh viên, mẫu slide canva |
| `/tools/prompt-master` | *(Existing)* Master Prompt Studio | Existing Gemini SSE | *(Preserved untouched, linked from `/tools` hub)* |

**Navigation integration:**
- Update `Navbar.tsx`, `AppSidebar.tsx`, `CommandPaletteModal.tsx`, `Footer.tsx`, `ShowcaseBentoSection.tsx`, and `sitemap.ts` (create if absent or update existing) to link `/tools` and all 4 new sub-routes.

---

## 4. Detailed Subsystem Specifications

### 4.1 Suite 1 — Kho Prompt Thực Chiến (`/tools/kho-prompt`)
- **Dataset (`src/lib/tools/student-prompts.ts`):** 60+ structured Vietnamese prompts across 6 categories:
  1. *Tiểu luận & NCKH* (lập dàn ý, tổng quan tài liệu, viết đặt vấn đề, phân tích SWOT/PESTEL, tóm tắt PDF dài, sửa lỗi logic)
  2. *Slide & Thuyết trình* (tóm tắt báo cáo thành slide cô đọng, kịch bản MC, hỏi đáp phản biện)
  3. *Ngoại ngữ (IELTS / TOEIC / Giao tiếp)* (chấm Writing Task 1/2 theo 4 tiêu chí, flashcard từ vựng theo ngữ cảnh, luyện Speaking)
  4. *Code & Đồ án IT* (giải thích thuật toán, debug từng dòng, viết README/SRS, thiết kế ERD/SQL, review PR)
  5. *CV & Thực tập* (viết bullet STAR cho SV chưa có kinh nghiệm, email xin thực tập, phỏng vấn thử)
  6. *Tạo Ảnh & Sáng Tạo AI* (có thẻ xem trước visual SVG/gradient style theo phong cách PromptHero: ảnh thẻ SV studio, slide minimalist, infographic học tập, thumbnail TikTok/YouTube, poster CLB)
- **Interactive Variable Filler:** Each prompt declares `variables: Array<{ key: string; label: string; placeholder: string; defaultValue?: string }>`. Selecting any card opens a clean animated side/modal workbench where typing into inputs updates the final prompt live with highlighted interpolated values.
- **1-Click Launch Actions:**
  - Copy prompt (`navigator.clipboard`)
  - Open directly in **ChatGPT** (`https://chatgpt.com/?q=...`), **Claude** (`https://claude.ai/new?q=...`), or copy-and-open **Gemini** (`https://gemini.google.com/app`).
  - Bookmark favorites to `localStorage` (`khodee-saved-prompts-v1`).
- **Subtle Footer Credit:** `text-[10px] text-muted-foreground/45` citing inspiration from open prompt ecosystems (`Awesome ChatGPT Prompts`, `PromptLibrary.education`, `FlowGPT`, `PromptHero`, `Onter`, `PromptLib`).

### 4.2 Suite 2 — Bộ AI Cứu Deadline (`/tools/cuu-deadline` & `POST /api/tools/deadline-ai`)
- **Backend API (`src/app/api/tools/deadline-ai/route.ts`):**
  - Reuses `src/lib/gemini-client.ts` (add a generic exported `callGeminiCustomStream` helper that shares the exact retry/fallback/cooldown engine without touching existing `prompt-master` functions).
  - Rate limit: `checkRateLimit(\`deadline-ai:\${ip}\`, { limit: 15, windowMs: 60 * 60 * 1000 })`.
  - Input validation: `mode: "breakdown" | "defense" | "humanize"`, bounded text length (`max 6000 chars`), returns SSE stream (`text/event-stream`).
- **3 Interactive Tabs:**
  1. **Chia nhỏ Deadline (Goblin.tools Magic ToDo style):**
     - Inputs: Đề bài / mục tiêu, hạn nộp (số ngày/giờ), độ "lười / chi tiết" (1–3 mức: Gọn / Chi tiết / Từng bước siêu nhỏ 15 phút).
     - Streams structured checklist items (`title`, `minutes`, `tip`). Users can check off tasks (persisted in `localStorage`), edit/delete steps, see live animated progress bar, and get a confetti celebration at 100%.
  2. **Giả lập Giảng viên Phản biện:**
     - Inputs: Đề tài + dàn ý / nội dung slide + mức độ khó tính (Thân thiện / Chuẩn hội đồng / Gắt gao).
     - Streams 5 realistic defense questions, each with: *Câu hỏi phản biện*, *Bẫy giảng viên đang kiểm tra*, and *Khung trả lời 30 giây ăn điểm*.
  3. **Humanize & Khử "mùi AI" (Né văn máy Turnitin):**
     - **Instant client-side pre-scan (0ms, 0 API):** Highlights cliché AI phrases in Vietnamese & English (*"Trong bối cảnh hiện nay"*, *"Không thể phủ nhận rằng"*, *"Tóm lại, có thể thấy"*, *"delve into"*, *"tapestry"*, *"in conclusion"*...) with an AI-cliché density badge.
     - **AI Rewrite Stream:** Rewrites text in 3 selectable tones (*Mềm mại tự nhiên*, *Học thuật đại học*, *Paraphrase sâu*) while preserving core facts and citations, with side-by-side Original vs. Humanized diff/compare view + Copy.
- **Rate-limit Exhausted State:** Clean upsell card showing countdown reset + quick links to **ChatGPT Plus (GPT-6 / o3)**, **Gemini 4 Argon**, and **Claude 5.5**.

### 4.3 Suite 3 — Trạm Tiện Ích Học Tập 0đ (`/tools/tien-ich`)
All 4 tabs execute 100% client-side with dynamic library imports:

1. **ChatGPT / Gemini / Claude → Word (`.docx`) (`src/lib/tools/markdown-to-docx.ts`):**
   - Pure-TS parser turning pasted AI Markdown into structured blocks: headings (`H1–H3`), bold/italic/inline-code, ordered & unordered lists, Markdown tables with proper header shading & borders, code blocks, horizontal rules, and **LaTeX math** (`$$...$$`, `\[...\]`, `$...$`, `\(...\)`).
   - Built-in **LaTeX → Word OMML (`docx` Math / `MathRun` / `MathFraction` / `MathSuperScript` / `MathSubScript` / `MathRadical` / `MathSum` / `MathIntegral` + Unicode Greek/symbol table)** converter so math equations render as **real editable Word Equations**, not raw `\frac` strings!
   - Academic Vietnamese defaults toggleable: *Times New Roman 13pt*, *lề chuẩn 3–2–2–2 cm*, *giãn dòng 1.3–1.5*, *căn đều 2 bên (Justify)*, plus live document preview before downloading `.docx`.

2. **Tạo Bìa Tiểu Luận ĐH VN → `.docx` (`src/lib/tools/cover-page-docx.ts`):**
   - Presets for 10 major Vietnamese universities (HUST, NEU, UEH, FTU, UIT, ĐHQG-HN, ĐHQG-HCM, FPT, TDTU, PTIT + Tự nhập) pre-filling Ministry/University header lines.
   - Fields: Bộ/Cơ quan chủ quản, Tên trường, Khoa/Viện, Loại bài (Tiểu luận / Báo cáo thực tập / Đồ án môn học / Khóa luận), Tên đề tài, Học phần, Giảng viên hướng dẫn, Sinh viên thực hiện (hỗ trợ nhóm nhiều thành viên), MSSV, Lớp, Địa điểm & Tháng/Năm.
   - Border frame selector (Khung đôi chuẩn học thuật / Khung đơn tối giản / Khung góc cổ điển) with **live scaled A4 preview** and 1-click `.docx` export.

3. **Trích Dẫn Tài Liệu Tham Khảo APA 7 / IEEE / Harvard / Bộ GD&ĐT VN (`src/lib/tools/citation-formatter.ts`):**
   - Source types: Bài báo khoa học, Sách, Trang web, Luận văn/Tiểu luận, Video YouTube.
   - **Auto-fill by DOI / ISBN:** Calls public free `https://api.crossref.org/works/{doi}` and `https://openlibrary.org/api/books?bibkeys=ISBN:{isbn}&format=json&jscmd=data` directly from browser.
   - Strict Vietnamese rules: *"và"* in narrative in-text, *"&"* in parenthetical APA 7, *"và ctv."* (VN) / *"et al."* (EN) for 3+ authors, proper italicized titles/journals, alphabetical list manager saved to `localStorage`, 1-click copy all or export `.docx`.

4. **PDF & Ảnh Sinh Viên (`src/components/tools/PdfImageSuite.tsx`):**
   - **PDF (`pdf-lib` lazy-loaded):** Merge multiple PDFs with drag/button reorder, Split by page range (e.g. `1-3, 5`), Images (JPG/PNG) → single A4 PDF.
   - **Ảnh (`Canvas` + `heic2any` lazy-loaded):** Batch convert iPhone `.HEIC` / `.WebP` / `.PNG` → `.JPG` or `.PNG` with adjustable quality slider + instant before/after file size readout + download single or all.

### 4.4 Suite 4 — Kho Template Free (`/tools/templates`)
- **4 Filterable Categories (`src/lib/tools/student-templates.ts`):**
  1. **Tài liệu Word (`.docx`) tải ngay (tạo 100% client-side, không bao giờ chết link):**
     - Đề cương Tiểu luận chuẩn Bộ GD&ĐT VN (có sẵn Mục lục cấu trúc, Lời mở đầu, Chương 1–3, Kết luận, Tài liệu tham khảo)
     - Mẫu Báo cáo Thực tập Doanh nghiệp
     - Mẫu Biên bản Họp nhóm & Phân công Đánh giá Thành viên (BTL)
     - Mẫu Đơn xin nghỉ học / Xin bảo lưu / Xác nhận sinh viên
  2. **Mẫu CV Sinh Viên (ATS Chuẩn & Tối Giản):** Live quick-edit CV builder (Thông tin, Học vấn/GPA, Dự án/Hoạt động CLB, Kỹ năng) → export `.docx` hoặc in PDF sắc nét.
  3. **Notion Student Hub:** Copyable Vietnamese Notion Markdown templates (*Quản lý Deadline & Tín chỉ*, *Bảng Theo dõi GPA*, *Sổ tay Ôn thi Spaced Repetition*) + links to official `notion.com/templates`.
  4. **Slide Canva Thuyết Trình:** Curated pro-looking Canva presentation keyword packs & direct links to Canva template searches (*Minimalist Academic*, *Group Pitch Deck*, *Infographic Báo Cáo*) paired with tasteful **Canva Pro** upgrade CTA.

---

## 5. Error Handling & Edge Cases

- **Client-side file safety:** Limit client PDF/image input display guidance (e.g. warn gently if total files > 50MB to avoid mobile browser OOM), catch corrupt PDF/HEIC decode errors with clear Vietnamese messages.
- **API fallback & rate-limit:** `/api/tools/deadline-ai` returns structured `{ error, reset }` on 429 and friendly error copy on 503/504; UI preserves user's input text on error so nothing is ever lost.
- **DOI/ISBN lookup offline/CORS fallback:** If Crossref/OpenLibrary times out (6s), show non-blocking toast letting the user fill manually without losing fields.
- **LaTeX fallback:** Any unsupported advanced LaTeX macro gracefully strips raw `$` delimiters and converts standard symbols to Unicode instead of crashing `.docx` generation.

---

## 6. Dependencies & Bundle Strategy

Add only 3 lightweight, client-only packages:
- `docx` — pure JS OOXML `.docx` generator (supports tables, page borders, native Word `Math` equations).
- `pdf-lib` — pure JS PDF merge/split/image-to-PDF (zero WASM bloat).
- `heic2any` — dynamically imported **only** when a user drops a `.heic`/`.heif` file.

All 3 libraries are imported exclusively via `await import(...)` inside click/file handlers so initial page load & Fly.io server memory footprint stay untouched.

---

## 7. Verification & Testing Strategy

1. **Automated Unit Tests (`vitest`):**
   - `tests/lib/tools-markdown-docx.test.ts`: Markdown headings, bold/italic, tables, inline & block LaTeX-to-OMML equation conversion, and `.docx` buffer generation.
   - `tests/lib/tools-citations.test.ts`: APA 7 (VN & EN), IEEE, Harvard, Bộ GD&ĐT VN formatting for 1, 2, and 3+ authors, alphabetical sorting.
   - `tests/lib/tools-prompts-and-humanizer.test.ts`: Prompt variable interpolation, deep-link URL generation, AI-cliché detector accuracy.
   - `tests/api/tools-deadline-ai.test.ts`: Input validation, mode routing, rate-limit 429 enforcement, SSE stream response.
2. **Build & Type Safety:** `npx tsc --noEmit`, `npx vitest run`, and `npm run build` must exit 0.
3. **Visual & Functional Verification:** Verify `/tools`, `/tools/kho-prompt`, `/tools/cuu-deadline`, `/tools/tien-ich`, `/tools/templates` in both desktop & mobile viewports (and dark/light mode).
