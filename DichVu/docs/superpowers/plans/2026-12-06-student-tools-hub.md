# KhoDEE Student Free Tools Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 5-page Vietnamese student free tools & prompt ecosystem (`/tools`, `/tools/kho-prompt`, `/tools/cuu-deadline`, `/tools/tien-ich`, `/tools/templates`) with fluid Framer Motion animations, subtle low-contrast source attributions, and tasteful upsells to KhoDEE's paid AI/study products.

**Architecture:** All heavy file/document processing (`.docx` with native Word OMML equations, Vietnamese university thesis cover pages, PDF merge/split/image-to-PDF, HEIC/WebP conversion, prompt variable interpolation, citation formatting, and template generation) runs 100% client-side with lazy `import()` chunks so Fly.io 512MB RAM & 1GB `/data` volume stay untouched. Only one lightweight streaming endpoint (`POST /api/tools/deadline-ai`) uses the existing `gemini-client.ts` + IP `rate-limiter.ts` (`15 req/IP/hr`).

**Tech Stack:** Next.js 14 App Router, TypeScript, Tailwind CSS, Framer Motion (`MotionPrimitives.tsx`), `canvas-confetti`, `docx`, `pdf-lib`, `heic2any`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-student-tools-hub-design.md`

## Global Constraints

- **Fly.io 512MB RAM / 1GB disk:** `docx`, `pdf-lib`, and `heic2any` must NEVER be imported at module top-level in server routes or initial page bundles; always load via `await import(...)` inside client handlers (pure AST parsers remain dependency-free for fast SSR & unit testing).
- **Frontier AI naming (`GEMINI.md`):** Always display `Gemini 4 Argon / 3.8 Flash`, `Claude 5.5 / 5.6`, and `GPT-6 / o3` in all UI badges, copy, and upsell CTAs (never legacy GPT-4o / Claude 3.5 / Gemini 1.5).
- **Monolith Swiss Monochrome + Motion:** Reuse `SpotlightCard`, `ScrollReveal`, `TextMaskLine`, `EASE_EXPO`, `SPRING_SNAPPY` from `src/components/motion/MotionPrimitives.tsx`; respect `prefers-reduced-motion`; keep touch targets >= 44px; full dark/light parity using semantic tokens.
- **Subtle source credits:** Every tool page renders a tiny muted attribution strip at the bottom (`text-[10px] text-muted-foreground/45 hover:text-muted-foreground/80 transition-colors`).
- **Original content:** Author all Vietnamese prompts and `.docx` templates cleanly in-repo (no verbatim scraped copyrighted text).

## Review Focus

1. **Nested or malformed LaTeX in AI responses** (e.g. `$$\frac{\sqrt{x^2 + 1}}{n}$$`, unmatched `$`, or currency `$100` in prose): must convert valid math to Word `Math` elements while leaving `$100` prices untouched and never crashing `.docx` generation — pinned in Task 4 tests.
2. **Vietnamese multi-author & missing-year APA 7 citations** (e.g. 3+ Vietnamese authors `"Nguyễn, A., Trần, B., & Lê, C."` → `"Nguyễn và ctv."` in VN mode vs `"et al."` in EN mode, missing year → `"k.n."` / `"n.d."`) — pinned in Task 5 tests.
3. **Oversized or invalid payloads to `/api/tools/deadline-ai`** (empty text, > 6000 chars, invalid mode, 16th request within 1 hour): must return HTTP `400` or `429` cleanly without hitting Gemini — pinned in Task 3 tests.
4. **Prompt variable placeholders with special regex chars or unfilled fields** (e.g. `[Đề tài]` left blank or containing `$&`): must fall back cleanly to `[Đề tài]` or default value without mangling interpolation or breaking URL encoding on `chatgpt.com/?q=...` — pinned in Task 2 tests.
5. **Client-side `.HEIC` / corrupt PDF handling**: selecting a non-PDF or corrupted file in PDF/Image suite must catch errors per file and show a clear Vietnamese toast/banner without locking the UI — pinned in Task 5 component error handling.

---

### Task 1: Shared Tool Shell Components & Client Libraries

**Files:**
- Modify: `package.json` (add `docx`, `pdf-lib`, `heic2any`)
- Create: `src/components/tools/ToolsShell.tsx`
- Create: `src/components/tools/ToolsUpsellStrip.tsx`
- Create: `src/components/tools/ToolsAttributionFooter.tsx`

**Interfaces:**
- Produces:
  - `ToolsShell({ badge, title, subtitle, activePath, children }: ToolsShellProps)` — shared animated header (`TextMaskLine`), pill sub-nav switching between `/tools`, `/tools/kho-prompt`, `/tools/cuu-deadline`, `/tools/tien-ich`, `/tools/templates`, `/tools/prompt-master` using Framer Motion `layoutId="tools-subnav-pill"` with `SPRING_SNAPPY`.
  - `ToolsUpsellStrip({ context }: { context: "prompt" | "deadline" | "word" | "template" })` — compact monochrome card linking relevant KhoDEE products (`/products/chatgpt-plus-1-thang`, `/products/gemini-pro-5tb-1-nam-slot-chinh-chu`, `/products/canva-pro-1-thang`, `/products/office-365-1-nam`, `/products/quizlet-plus-1-thang`, or `/#catalog`) using Frontier AI names.
  - `ToolsAttributionFooter({ sources }: { sources: Array<{ name: string; href: string }> })` — ultra-subtle `text-[10px] text-muted-foreground/45` footer line.

- [ ] **Step 1: Install client-only libraries**

Run: `npm install docx pdf-lib heic2any --no-audit --no-fund`
Expected: packages added to `package.json` and `package-lock.json`, exit 0.

- [ ] **Step 2: Create `src/components/tools/ToolsShell.tsx`, `ToolsUpsellStrip.tsx`, and `ToolsAttributionFooter.tsx`**

Implement the 3 shared UI components with `SpotlightCard`, `TextMaskLine`, `SPRING_SNAPPY` active tab pill, responsive horizontal scroll nav on mobile, dark/light tokens, and 44px touch targets.

- [ ] **Step 3: Verify TypeScript compilation**

Run: `npx tsc --noEmit`
Expected: exit 0 with zero errors.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json src/components/tools/ToolsShell.tsx src/components/tools/ToolsUpsellStrip.tsx src/components/tools/ToolsAttributionFooter.tsx
git commit -m "feat(tools): add shared animated tool shell, upsell strip, and subtle attribution footer"
```

---

### Task 2: Suite 1 — Kho Prompt Thực Chiến Sinh Viên (`/tools/kho-prompt`)

**Files:**
- Create: `src/lib/tools/student-prompts.ts`
- Create: `src/components/tools/PromptLibraryClient.tsx`
- Create: `src/app/tools/kho-prompt/page.tsx`
- Test: `tests/lib/tools-prompts-and-humanizer.test.ts`

**Interfaces:**
- Consumes: `ToolsShell`, `ToolsUpsellStrip`, `ToolsAttributionFooter` from Task 1.
- Produces:
  - `PromptCategoryId = "essay" | "slides" | "language" | "coding" | "career" | "visual"`
  - `StudentPromptItem` interface (`id`, `title`, `summary`, `category`, `targetModels`, `template`, `variables`, `tags`, `visualPreset?`)
  - `STUDENT_PROMPTS: StudentPromptItem[]` (60+ curated Vietnamese student prompts across all 6 categories, including 8+ visual AI image/design prompts with rich CSS/SVG preview presets)
  - `interpolatePrompt(template: string, values: Record<string, string>, variables: PromptVariable[]): string`
  - `buildAiLaunchUrl(target: "chatgpt" | "claude" | "gemini", promptText: string): string`

- [ ] **Step 1: Write failing unit tests for prompt library, interpolation, and launch URLs**

Create `tests/lib/tools-prompts-and-humanizer.test.ts` testing:
- `STUDENT_PROMPTS.length >= 60` and all 6 categories have >= 8 prompts.
- `interpolatePrompt` replaces `{{key}}` safely even when user input contains `$&` or `$$`, and preserves readable `[Label]` placeholder when blank.
- `buildAiLaunchUrl("chatgpt", "Xin chào & 100%")` produces valid encoded `https://chatgpt.com/?q=...`, `"claude"` produces `https://claude.ai/new?q=...`, `"gemini"` returns `https://gemini.google.com/app`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/tools-prompts-and-humanizer.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/lib/tools/student-prompts.ts`**

Author 60+ genuinely practical Vietnamese university student prompts across the 6 categories (including PromptHero-style visual preview palettes/shapes for the `visual` category), plus `interpolatePrompt` and `buildAiLaunchUrl`.

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `npx vitest run tests/lib/tools-prompts-and-humanizer.test.ts`
Expected: PASS.

- [ ] **Step 5: Build `src/components/tools/PromptLibraryClient.tsx` and `src/app/tools/kho-prompt/page.tsx`**

Include:
- Animated category filter pills (`layoutId`), search input, favorites toggle (`khodee-saved-prompts-v1` in `localStorage`).
- `SpotlightCard` prompt grid (showing crisp SVG/gradient art preview thumbnails on `visual` prompts).
- Animated Drawer/Modal Workbench (`AnimatePresence`): live variable form inputs, real-time highlighted final prompt preview, 1-click Copy with spring confirmation, direct launch buttons for **ChatGPT (GPT-6)**, **Claude 5.5**, and **Gemini 4 Argon** (copies + opens Gemini).
- `ToolsUpsellStrip context="prompt"` and `ToolsAttributionFooter` citing `Awesome ChatGPT Prompts`, `PromptLibrary.education`, `FlowGPT`, `PromptHero`, `Onter`, `PromptLib`.

- [ ] **Step 6: Verify typecheck and tests**

Run: `npx tsc --noEmit && npx vitest run tests/lib/tools-prompts-and-humanizer.test.ts`
Expected: exit 0.

- [ ] **Step 7: Commit**

```bash
git add src/lib/tools/student-prompts.ts src/components/tools/PromptLibraryClient.tsx src/app/tools/kho-prompt/page.tsx tests/lib/tools-prompts-and-humanizer.test.ts
git commit -m "feat(tools): add interactive Vietnamese student prompt library (/tools/kho-prompt)"
```

---

### Task 3: Suite 2 — Bộ AI Cứu Deadline (`/tools/cuu-deadline` + `POST /api/tools/deadline-ai`)

**Files:**
- Modify: `src/lib/gemini-client.ts` (export `callGeminiCustomStream` reusing existing retry/failover/cooldown logic)
- Create: `src/lib/tools/humanize-scanner.ts`
- Create: `src/app/api/tools/deadline-ai/route.ts`
- Create: `src/components/tools/DeadlineAiClient.tsx`
- Create: `src/app/tools/cuu-deadline/page.tsx`
- Modify: `tests/lib/tools-prompts-and-humanizer.test.ts` (add humanize scanner tests)
- Create: `tests/api/tools-deadline-ai.test.ts`

**Interfaces:**
- Consumes: `ToolsShell`, `ToolsUpsellStrip`, `ToolsAttributionFooter` (Task 1), `checkRateLimit` / `getClientIp` (`src/lib/rate-limiter.ts`).
- Produces:
  - `callGeminiCustomStream(systemInstruction: string, userPrompt: string, options?: { temperature?: number; maxOutputTokens?: number }): Promise<ReadableStream<Uint8Array>>`
  - `scanAiCliches(text: string): { score: number; level: "low" | "medium" | "high"; matches: Array<{ phrase: string; start: number; end: number; suggestion: string }> }`
  - `POST /api/tools/deadline-ai` accepting `{ mode: "breakdown" | "defense" | "humanize", input: string, options?: { timeframe?: string; granularity?: 1 | 2 | 3; strictness?: "friendly" | "standard" | "strict"; tone?: "natural" | "academic" | "deep"; language?: "vi" | "en" } }`, enforcing `15 req/IP/hr` and `input.length <= 6000`.

- [ ] **Step 1: Write failing tests for `scanAiCliches` and `POST /api/tools/deadline-ai`**

- In `tests/lib/tools-prompts-and-humanizer.test.ts`: test `scanAiCliches` detects common VN & EN AI clichés (`"Trong bối cảnh hiện nay"`, `"Không thể phủ nhận rằng"`, `"Tóm lại, có thể thấy"`, `"delve into"`), returns non-overlapping spans and accurate risk level (`low`/`medium`/`high`).
- In `tests/api/tools-deadline-ai.test.ts`: mock `callGeminiCustomStream` and test:
  - Rejects invalid `mode` (400)
  - Rejects empty `input` or `input.length > 6000` (400)
  - Streams valid `text/event-stream` response on valid `breakdown`, `defense`, and `humanize` payloads (200)
  - Returns `429` on 16th request from same IP.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/lib/tools-prompts-and-humanizer.test.ts tests/api/tools-deadline-ai.test.ts`
Expected: FAIL.

- [ ] **Step 3: Refactor `callGeminiCustomStream` in `src/lib/gemini-client.ts` and implement `humanize-scanner.ts` + `route.ts`**

- Extract the model-failover SSE streaming core of `callGeminiGenerateStream` into exported `callGeminiCustomStream` (and have `callGeminiGenerateStream` call it so existing `/tools/prompt-master` behavior is 100% unchanged).
- Implement `scanAiCliches` in `src/lib/tools/humanize-scanner.ts` with curated VN + EN cliché phrase dictionary and replacement hints.
- Implement `src/app/api/tools/deadline-ai/route.ts` with tailored Vietnamese system prompts for `breakdown` (emits strict `[STEP|minutes|title|tip]` lines for progressive streaming checklist parsing), `defense` (5 structured Q&A defense blocks), and `humanize` (clean rewritten text preserving facts/citations).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/lib/tools-prompts-and-humanizer.test.ts tests/api/tools-deadline-ai.test.ts`
Expected: PASS.

- [ ] **Step 5: Build `src/components/tools/DeadlineAiClient.tsx` and `src/app/tools/cuu-deadline/page.tsx`**

Include:
- Animated 3-tab switcher (`Chia nhỏ Deadline`, `Giả lập Phản biện`, `Khử mùi AI / Humanize`) with `layoutId` spring pill.
- Tab 1 (Magic ToDo): interactive checkable steps persisted to `localStorage` (`khodee-deadline-todos-v1`), add/delete custom step, live animated progress bar, `canvas-confetti` burst when all steps checked.
- Tab 2 (Defense Simulator): accordion/card reveal for each of the 5 defense questions + trap badge + 30s model answer + copy all.
- Tab 3 (Humanize): instant highlighted cliché preview before calling AI, side-by-side Original vs. Rewritten view with live re-scan score drop badge.
- Rate-limit 429 friendly card with upsell CTA to ChatGPT Plus / Gemini 4 Argon / Claude 5.5 + tiny `ToolsAttributionFooter` citing `Goblin.tools`, `MagicSchool`, `QuillBot`.

- [ ] **Step 6: Verify typecheck and tests**

Run: `npx tsc --noEmit && npx vitest run tests/lib/tools-prompts-and-humanizer.test.ts tests/api/tools-deadline-ai.test.ts`
Expected: exit 0.

- [ ] **Step 7: Commit**

```bash
git add src/lib/gemini-client.ts src/lib/tools/humanize-scanner.ts src/app/api/tools/deadline-ai/route.ts src/components/tools/DeadlineAiClient.tsx src/app/tools/cuu-deadline/page.tsx tests/lib/tools-prompts-and-humanizer.test.ts tests/api/tools-deadline-ai.test.ts
git commit -m "feat(tools): add AI deadline rescue suite (/tools/cuu-deadline) with streaming Gemini API"
```

---

### Task 4: Suite 3A — Markdown + LaTeX → Word (`.docx`) & Vietnamese Cover Page Engines

**Files:**
- Create: `src/lib/tools/markdown-to-docx.ts`
- Create: `src/lib/tools/cover-page-docx.ts`
- Test: `tests/lib/tools-markdown-docx.test.ts`

**Interfaces:**
- Produces:
  - `parseMarkdownAst(markdown: string): DocxBlock[]` (pure TS AST: headings, paragraphs with bold/italic/code/inline-math runs, block math, tables, bullet/ordered lists, code blocks)
  - `parseLatexToMathNodes(latex: string): MathNode[]` (pure TS recursive parser for `\frac{a}{b}`, `\sqrt{x}`, `x^{2}`, `x_{i}`, `\sum_{i=1}^{n}`, `\int_{a}^{b}`, Greek letters & operators, with safe fallback)
  - `generateWordBlobFromMarkdown(markdown: string, options?: WordExportOptions): Promise<Blob>` (lazy-imports `docx` internally, returns `.docx` Blob with real OOXML `Math` elements, styled tables, Times New Roman 13pt, 3-2-2-2 cm margins)
  - `VN_UNIVERSITIES: UniversityPreset[]` (10+ Vietnamese universities + Custom)
  - `CoverPageConfig` interface + `generateCoverPageDocxBlob(config: CoverPageConfig): Promise<Blob>`

- [ ] **Step 1: Write failing tests in `tests/lib/tools-markdown-docx.test.ts`**

Test:
- `parseMarkdownAst` accurately parses `# Heading`, `**bold** *italic*`, Markdown pipe tables, bullet/numbered lists, inline `$E = mc^2$`, and block `$$\frac{\sqrt{x^2 + 1}}{n}$$`.
- Currency prose (`"Giá chỉ $100 và $200 mỗi tháng"`) is NOT misparsed as inline LaTeX math (checks whitespace/currency guard).
- Unmatched/malformed LaTeX (`"$$\frac{a"`) degrades gracefully without throwing.
- `generateWordBlobFromMarkdown` produces a valid ZIP/DOCX binary (`PK` header, size > 1500 bytes) containing OOXML `m:oMath` XML when unpacked or verified via `docx` Packer.
- `generateCoverPageDocxBlob` produces a valid `.docx` Blob for a preset Vietnamese university cover page.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/tools-markdown-docx.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/tools/markdown-to-docx.ts` and `src/lib/tools/cover-page-docx.ts`**

- Keep `docx` behind `const docx = await import("docx")` inside the async export functions so callers only load `docx` on export.
- Map `MathNode` AST recursively to `docx.Math`, `docx.MathRun`, `docx.MathFraction`, `docx.MathRadical`, `docx.MathSuperScript`, `docx.MathSubScript`, `docx.MathSubSuperScript`, `docx.MathSum`, `docx.MathIntegral`.
- Include 10 Vietnamese university presets in `cover-page-docx.ts` (HUST, NEU, UEH, FTU, UIT, ĐHQG-HN, ĐHQG-HCM, FPT, TDTU, PTIT + Tự nhập) with page border styles (`double`, `single`, `art`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/lib/tools-markdown-docx.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tools/markdown-to-docx.ts src/lib/tools/cover-page-docx.ts tests/lib/tools-markdown-docx.test.ts
git commit -m "feat(tools): add client-side Markdown/LaTeX-to-DOCX and VN thesis cover page generators"
```

---

### Task 5: Suite 3B — APA 7 VN Citation Formatter, PDF/HEIC Suite & `/tools/tien-ich` Page

**Files:**
- Create: `src/lib/tools/citation-formatter.ts`
- Create: `src/components/tools/AiToWordTab.tsx`
- Create: `src/components/tools/CoverPageTab.tsx`
- Create: `src/components/tools/CitationTab.tsx`
- Create: `src/components/tools/PdfImageTab.tsx`
- Create: `src/components/tools/UtilitiesHubClient.tsx`
- Create: `src/app/tools/tien-ich/page.tsx`
- Test: `tests/lib/tools-citations.test.ts`

**Interfaces:**
- Consumes: `ToolsShell`, `ToolsUpsellStrip`, `ToolsAttributionFooter` (Task 1), `markdown-to-docx.ts` & `cover-page-docx.ts` (Task 4).
- Produces:
  - `CitationStyle = "apa7-vi" | "apa7-en" | "ieee" | "harvard" | "moet-vn"`
  - `CitationInput` & `FormattedCitation` (`inTextParenthetical`, `inTextNarrative`, `referencePlain`, `referenceHtml`, `sortKey`)
  - `formatCitation(input: CitationInput, style: CitationStyle, index?: number): FormattedCitation`
  - `sortCitationsAlphabetically(items: Array<{ input: CitationInput; formatted: FormattedCitation }>): typeof items`

- [ ] **Step 1: Write failing tests in `tests/lib/tools-citations.test.ts`**

Test:
- APA 7 VN with 1 author, 2 authors (uses `"và"` in narrative and `"&"` in parenthetical), 3+ authors (uses `"và ctv."` in `apa7-vi` vs `"et al."` in `apa7-en`).
- Missing year outputs `"k.n."` (`apa7-vi` / `moet-vn`) and `"n.d."` (`apa7-en` / `harvard`).
- IEEE format numbers `[1]`, `[2]` cleanly with initials first.
- `moet-vn` (Chuẩn Bộ GD&ĐT VN) formats Vietnamese full name order (`Nguyễn Văn A (2025), ...`) without inverting Vietnamese surnames.
- Alphabetical sorting works with Vietnamese diacritics (`localeCompare("vi")`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/tools-citations.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/tools/citation-formatter.ts`**

Implement pure formatter + Crossref DOI / OpenLibrary ISBN client fetch helper with 6s `AbortSignal.timeout(6000)` fallback.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/tools-citations.test.ts`
Expected: PASS.

- [ ] **Step 5: Build the 4 tab components (`AiToWordTab`, `CoverPageTab`, `CitationTab`, `PdfImageTab`), `UtilitiesHubClient`, and `/tools/tien-ich/page.tsx`**

- `AiToWordTab`: Paste sample button (includes headings, table, and quadratic/integral LaTeX), live styled preview, Vietnamese Word formatting toggles, 1-click `.docx` download with confetti.
- `CoverPageTab`: Preset dropdown, form inputs (supports multiple group members), **live scaled A4 paper preview** updating in real time, 1-click `.docx` export.
- `CitationTab`: DOI/ISBN quick-fetch bar, manual form, 5 style tabs, saved bibliography drawer (`localStorage`), Copy All & Export `.docx` bibliography.
- `PdfImageTab`: Lazy-imports `pdf-lib` and `heic2any` only inside action handlers; Merge PDFs with move up/down reorder, Split page range, Images→PDF, and Batch `.HEIC`/`.WebP`/`.PNG` → `.JPG`/`.PNG` with quality slider, before/after KB savings readout, and per-file error recovery.
- `UtilitiesHubClient`: URL query param `?tab=word|cover|citation|pdf` sync + Framer Motion `layoutId` tabs + `ToolsUpsellStrip context="word"` + tiny `ToolsAttributionFooter` citing `TinyWow`, `10015.io`, `Scribbr`, `Papero`, `Crossref`.

- [ ] **Step 6: Verify typecheck and tests**

Run: `npx tsc --noEmit && npx vitest run tests/lib/tools-citations.test.ts tests/lib/tools-markdown-docx.test.ts`
Expected: exit 0.

- [ ] **Step 7: Commit**

```bash
git add src/lib/tools/citation-formatter.ts src/components/tools/AiToWordTab.tsx src/components/tools/CoverPageTab.tsx src/components/tools/CitationTab.tsx src/components/tools/PdfImageTab.tsx src/components/tools/UtilitiesHubClient.tsx src/app/tools/tien-ich/page.tsx tests/lib/tools-citations.test.ts
git commit -m "feat(tools): add zero-cost student utility suite (/tools/tien-ich: AI-to-Word, cover page, APA 7, PDF/HEIC)"
```

---

### Task 6: Suite 4 — Kho Template Free (`/tools/templates`)

**Files:**
- Create: `src/lib/tools/student-templates.ts`
- Create: `src/components/tools/TemplatesHubClient.tsx`
- Create: `src/app/tools/templates/page.tsx`

**Interfaces:**
- Consumes: `ToolsShell`, `ToolsUpsellStrip`, `ToolsAttributionFooter` (Task 1), `generateWordBlobFromMarkdown` (Task 4).
- Produces:
  - `TemplateCategory = "word" | "cv" | "notion" | "canva"`
  - `STUDENT_WORD_TEMPLATES` (4 complete Vietnamese `.docx` templates generated live via `generateWordBlobFromMarkdown`: Đề cương Tiểu luận chuẩn Bộ GD&ĐT, Báo cáo Thực tập Doanh nghiệp, Biên bản Họp nhóm & Đánh giá Thành viên, Đơn Xin Phép / Xác Nhận SV)
  - `NOTION_TEMPLATES` (3 copyable Vietnamese Notion Markdown workspaces + official `notion.com/templates` links)
  - `CANVA_SLIDE_PACKS` (curated academic slide style cards with Canva search deep-links + exact keywords)
  - Live interactive **Student ATS CV Builder** tab inside `/tools/templates` (edit fields → live preview → download `.docx` or Print/Save PDF).

- [ ] **Step 1: Create `src/lib/tools/student-templates.ts`**

Author complete Vietnamese academic Word template contents, Notion Student Hub markdown blocks, and Canva slide keyword packs.

- [ ] **Step 2: Create `src/components/tools/TemplatesHubClient.tsx` and `src/app/tools/templates/page.tsx`**

Include:
- Animated category filter pills (`Word .docx`, `CV Sinh Viên`, `Notion Hub`, `Slide Canva`).
- 1-click instant `.docx` download for Word templates (zero broken external links!).
- Interactive ATS Student CV editor with live A4 preview + `.docx` & Print-to-PDF export.
- 1-click Copy Notion Markdown block + official Notion gallery link.
- Canva slide search packs with `ToolsUpsellStrip context="template"` (Canva Pro & Office 365) and tiny `ToolsAttributionFooter` citing `Notion Templates`, `Canva Education`.

- [ ] **Step 3: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add src/lib/tools/student-templates.ts src/components/tools/TemplatesHubClient.tsx src/app/tools/templates/page.tsx
git commit -m "feat(tools): add free student templates hub (/tools/templates: Word .docx, ATS CV, Notion, Canva)"
```

---

### Task 7: `/tools` Hub Landing Page, Navigation Wiring, Sitemap & Full Verification

**Files:**
- Create: `src/components/tools/ToolsHubLandingClient.tsx`
- Create: `src/app/tools/page.tsx`
- Create: `src/app/sitemap.ts`
- Modify: `src/components/Navbar.tsx` (add `/tools` hub + quick sub-links in Guides/Tools dropdown & mobile menu)
- Modify: `src/components/AppSidebar.tsx` (link `/tools` hub + keep `/tools/prompt-master` accessible)
- Modify: `src/components/CommandPaletteModal.tsx` (add all 5 `/tools*` shortcuts for `Cmd+K`)
- Modify: `src/components/Footer.tsx` (add `/tools` links)
- Modify: `src/components/ShowcaseBentoSection.tsx` (highlight Trạm Công Cụ Sinh Viên `/tools`)
- Modify: `../.github/workflows/deploy-dichvu.yml` (add new tool tests to CI gate)

- [ ] **Step 1: Build `/tools` Hub (`ToolsHubLandingClient.tsx` + `src/app/tools/page.tsx`)**

Design an editorial bento-grid landing page with:
- `TextMaskLine` hero + instant search/filter across all 12+ mini-utilities across the 5 pages.
- `SpotlightCard` bento cards with animated hover lift, clear "0đ • Không cần đăng nhập" badges, direct deep-links (`?tab=word`, `?tab=cover`, `?tab=citation`, `?tab=pdf`), and existing `/tools/prompt-master` card.
- `ToolsAttributionFooter` listing all inspiration ecosystems cleanly at `text-[10px] opacity-45`.

- [ ] **Step 2: Wire navigation (`Navbar.tsx`, `AppSidebar.tsx`, `CommandPaletteModal.tsx`, `Footer.tsx`, `ShowcaseBentoSection.tsx`) and create `src/app/sitemap.ts`**

Ensure active states highlight properly for any `/tools/*` path and `sitemap.ts` exposes `/`, `/tools`, `/tools/kho-prompt`, `/tools/cuu-deadline`, `/tools/tien-ich`, `/tools/templates`, `/tools/prompt-master`, and active products.

- [ ] **Step 3: Update `../.github/workflows/deploy-dichvu.yml` test gate**

Add `tests/lib/tools-prompts-and-humanizer.test.ts`, `tests/lib/tools-markdown-docx.test.ts`, `tests/lib/tools-citations.test.ts`, and `tests/api/tools-deadline-ai.test.ts` to the CI vitest step.

- [ ] **Step 4: Run full verification suite (`verification-before-completion`)**

Run:
1. `npx tsc --noEmit` → exit 0
2. `npx vitest run tests/lib/tools-prompts-and-humanizer.test.ts tests/lib/tools-markdown-docx.test.ts tests/lib/tools-citations.test.ts tests/api/tools-deadline-ai.test.ts tests/lib/catalog-grouping.test.ts tests/lib/secret-delivery-parsing.test.ts tests/services/upstream-fulfillment.service.test.ts tests/services/cron-supplier-sync.test.ts tests/scripts/deploy-guard.test.ts tests/services/mail-order-pending-manual.test.ts tests/api/order-invalid-user-email.test.ts tests/services/slot-invite.test.ts tests/api/slot-invite-order.test.ts` → 100% PASS
3. `npm run build` → exit 0 (verify `/tools*` pages compile cleanly with zero SSR window/document crashes)

- [ ] **Step 5: Commit & Push**

```bash
git add -A ../.github/workflows/deploy-dichvu.yml
git commit -m "feat(tools): launch KhoDEE free student tools hub, navigation integration, and sitemap"
git push origin main
```
