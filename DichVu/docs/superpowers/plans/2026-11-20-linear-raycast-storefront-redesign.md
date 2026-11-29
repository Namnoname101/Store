# Linear / Raycast Storefront Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Overhaul the entire KhoDEE storefront UI to eliminate "AI code/AI slop" traits and establish an ultra-clean, human-designer-tier Linear/Raycast aesthetic with default dark mode, unified search, minimal badges, and restrained typography.

**Architecture:** Refactor `src/app/layout.tsx` and `src/app/globals.css` to enforce a unified dark theme and 60-30-10 palette; streamline `src/components/LiveOrderTicker.tsx` and `src/components/Navbar.tsx` to host a single unified search; rebuild `src/components/Hero.tsx` with clean typography, user copy, and restrained pillar chips; clean up `src/components/CatalogExplorer.tsx` and `src/components/ProductCard.tsx` to remove duplicate search and excessive pill clutter; replace the broken Meitu logo in `src/components/AppSidebar.tsx`.

**Tech Stack:** Next.js 14 (App Router), React 18, Tailwind CSS, Lucide React, JetBrains Mono, IBM Plex Sans.

**Spec:** `C:\Users\lehop\.gemini\antigravity\brain\7dc53b1b-a8eb-42d2-9f3d-1e64b8e55d44\storefront-redesign-spec.md`

## Global Constraints
- **Headline**: `Tài Nguyên MMO Giá Cả Siêu Rẻ` verbatim.
- **Subtitle**: `Cung cấp API thế hệ mới (Claude 5.5/5.6, OpenAI GPT-6, Gemini 4 Argon) và tài khoản bản quyền chính chủ. Giao hàng tự động 24/7.` verbatim.
- **Pillars**: `Kích hoạt tức thì (<30s)`, `Bảo hành 1-đổi-1 minh bạch`, `Tự động nạp ví & thanh toán VietQR`.
- **Restraint Rule**: NO emoji clutter (`⚡`, `🛡️`, `💳`, `🚀`, `✨`, `🔥`) in pillars or headers. Use sleek typographic accents or subtle micro-dots.
- **Theme**: Default Dark Mode (`document.documentElement.classList.add('dark')`).
- **Unified Search**: Exactly 1 search bar on Navbar; 0 search bars in Hero; 0 search bars in Catalog.

---

## Tasks

### Task 1: Enforce Default Dark Theme & Core Design Tokens
- [ ] In `src/app/layout.tsx`, change initial script so that if `localStorage.getItem('theme') !== 'light'`, it defaults to adding `'dark'` to `document.documentElement.classList`.
- [ ] In `src/app/globals.css`, calibrate `:root` and `.dark` variables to strict 60-30-10 palette (Canvas: `#060a12`, Surface: `#0c1424`, Border: `rgba(255, 255, 255, 0.07)`, Text Primary: `#f1f5f9`, Text Muted: `#94a3b8`).
- [ ] Verify by rendering root layout in dark mode without stored localStorage theme.

### Task 2: Redesign LiveOrderTicker & Navbar Header
- [ ] In `src/components/LiveOrderTicker.tsx`:
  - Replace rainbow marquee with a calm, single-row trust bar.
  - Remove noisy badges and emojis. Use subtle emerald dot (`w-1.5 h-1.5 rounded-full bg-emerald-500`) and refined text.
- [ ] In `src/components/Navbar.tsx`:
  - Enhance center search bar to be the primary, universal search with shortcut indicator `Ctrl+K`.
  - Clean up badges in navigation dropdowns.
- [ ] Verify header renders cleanly with no layout shifts.

### Task 3: Redesign Hero Section (Linear & Raycast Tier)
- [ ] In `src/components/Hero.tsx`:
  - Set Display Headline: `Tài Nguyên MMO Giá Cả Siêu Rẻ` (tracking-tight, refined gradient accent).
  - Set Subtitle: `Cung cấp API thế hệ mới (Claude 5.5/5.6, OpenAI GPT-6, Gemini 4 Argon) và tài khoản bản quyền chính chủ. Giao hàng tự động 24/7.`.
  - Remove the duplicate search form entirely.
  - Implement 3 clean, horizontal pillar chips without emojis:
    - `Kích hoạt tức thì (<30s)`
    - `Bảo hành 1-đổi-1 minh bạch`
    - `Tự động nạp ví & thanh toán VietQR`
- [ ] Verify Hero has generous whitespace, looks like a Silicon Valley tech tool, and contains zero duplicate search inputs.

### Task 4: Clean Up CatalogExplorer & Redesign Product Cards
- [ ] In `src/components/CatalogExplorer.tsx`:
  - Remove the 3rd duplicate search bar above the category list.
  - Clean up section headers, removing badge noise and keeping sleek typography and product counts.
- [ ] In `src/components/ProductCard.tsx`:
  - Remove internal nested borders (`border border-border bg-secondary/50` inside `border border-border bg-card`).
  - Keep a single card surface (`bg-[#0c1424]`, `border-white/5`, hover `border-blue-500/30`).
  - Restrain badges: Only show duration pill (e.g. `30 NGÀY`) and discount badge if applicable. Remove generic label pills.
  - Clean up typography: Title in medium/semi-bold, price in crisp JetBrains Mono.
- [ ] Verify product grid renders cleanly on desktop and mobile.

### Task 5: Sidebar Refinement & Fix Meitu VIP Logo
- [ ] In `src/components/AppSidebar.tsx`:
  - Replace the broken `/images/raw_logos/meitu.png` image with a crisp SVG camera/sparkle vector icon or valid local asset so there are zero 404 images.
  - Refine spacing and hover states so items have consistent rhythm.
- [ ] Verify `audit-metrics-raw.json` reports 0 broken images.

### Task 6: Comprehensive Verification on Local & Before/After Capture
- [ ] Run `npm test` to verify all unit & adversarial tests pass.
- [ ] Run `npm run build` to verify production build succeeds.
- [ ] Launch `npm run dev` and capture Before/After comparison screenshots on Desktop (1440px) and Mobile (390px).
- [ ] Present local preview (`http://localhost:3000`) and screenshots to user for final review and confirmation.
