# Navbar & Header Responsive Overflow Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix horizontal overflow ("bị tràn") in the Storefront Navbar and Header ticker across all screen sizes—especially on 1024px–1279px viewports (small laptops, iPads, 125%/150% DPI displays)—ensuring all elements fit cleanly inside the rounded floating capsule card without spilling over the right boundary.

**Architecture:** 
Implement an intelligent tiered responsive layout system in `src/components/Navbar.tsx` and `src/components/LiveOrderTicker.tsx`. Use granular Tailwind breakpoint styling (`base`, `sm:`, `md:`, `lg:`, `xl:`, `2xl:`) to progressively disclose labels and secondary buttons based on available width:
1. At `lg` (1024px–1279px): Compact core links, collapse secondary button labels ("Giỏ hàng" -> icon + badge count, move or defer "Kiếm tiền CTV" to `xl:` or inside "Hướng Dẫn"), tighten spacing (`gap-1 sm:gap-1.5`), and set compact search input width (`w-24 xl:w-36`).
2. At `xl:` (1280px+): Fully expanded desktop navbar with all labels, badges, and search bar.
3. At `< lg` (< 1024px): Clean mobile/tablet header with compact wallet pill, shopping bag icon, theme toggle, and hamburger drawer.
4. Flex safety: Add `min-w-0` to flex child containers and eliminate overflowing fixed widths to guarantee zero horizontal clipping.

**Tech Stack:** Next.js 14 (App Router), React 18, Tailwind CSS, Lucide React, Playwright (automated multi-viewport verification).

**Spec:** Responsive layout redesign based on user screenshot (`media_1793601252042_f4a23bf1.png`) showing elements spilling outside the right edge of the floating card at ~1024px.

## Global Constraints
- Do not remove any functionality or links (all links must remain accessible via navbar or dropdown/drawer).
- Maintain existing visual aesthetic (dark/light mode support, gradient badges, glassmorphism `backdrop-blur-xl`, rounded-2xl floating card).
- Zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`) on 390px, 768px, 1024px, 1200px, 1280px, and 1440px.
- TypeScript strictly valid with `npx tsc --noEmit`.
- Automated Playwright screenshot evidence required before declaring completion.

## Review Focus
1. **1024px Viewport Width (User's Exact Issue):** All elements (Logo, Nav, Search, Wallet, Cart, User Profile, Theme Toggle) must render completely inside the white/dark capsule border without cutting off or spilling over.
2. **Logged In vs Guest State:** Test both states (logged-in with balance pill and username vs guest with "Đăng nhập" button) to ensure neither overflows.
3. **Cart with Items vs Empty Cart:** Cart button with 0, 1, and 99+ items badge must retain clean alignment without pushing neighboring icons.
4. **Dropdown Menus:** The "Hướng Dẫn" dropdown must align and open smoothly without getting clipped by container bounds.
5. **Ticker Alignment:** LiveOrderTicker must span 100% width cleanly with matching margins and smooth gradient fade edges.

---

### Task 1: Audit & Reproduce the 1024px Overflow with Playwright

**Files:**
- Create: `scripts/test-navbar-overflow.ts`
- Artifact: `C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/navbar_overflow_before.png`

- [ ] **Step 1: Write an automated Playwright diagnostic script `scripts/test-navbar-overflow.ts`**
  Measure `scrollWidth` vs `clientWidth` of the navbar container at viewports:
  - 1024 x 768 (Small laptop / Tablet landscape)
  - 1150 x 800 (Medium laptop)
  - 1280 x 800 (Standard laptop)
  - 1440 x 900 (Desktop)
- [ ] **Step 2: Run script against the current live or dev server to capture baseline screenshot**
  Command: `npx tsx scripts/test-navbar-overflow.ts`
  Verify that at 1024px, elements overflow the right border.

---

### Task 2: Refactor `src/components/Navbar.tsx` for Adaptive Tiered Breakpoints

**Files:**
- Modify: `src/components/Navbar.tsx:82-290`

- [ ] **Step 1: Optimize Outer Container & Spacing**
  - Adjust header wrapper: `w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 pt-2`
  - Adjust capsule container:
    ```tsx
    <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-[#070b14]/90 backdrop-blur-xl px-2.5 sm:px-3.5 lg:px-4 py-2 sm:py-2.5 flex items-center justify-between shadow-lg shadow-slate-900/5 dark:shadow-2xl transition-all min-w-0">
    ```
- [ ] **Step 2: Optimize Logo and MMO HUB Tag**
  - Keep logo compact: `w-8 h-8 sm:w-9 sm:h-9`
  - Text: `text-sm sm:text-base`, MMO HUB badge `text-[9px] px-1 py-0.5`
- [ ] **Step 3: Progressive Disclosure on Center Desktop Links**
  - Wrap links in `hidden lg:flex items-center gap-1 xl:gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 min-w-0`
  - Shorten / streamline labels for tight viewports (`1024px - 1279px`):
    - "Kho Tài Nguyên": show count `124`
    - "Nạp Ví Tự Động": on `lg` show `Nạp Ví (+5%)`, on `xl` show `Nạp Ví Tự Động (+5%)`
    - "Tra Cứu Đơn": on `lg` show icon + `Tra Cứu`, on `xl` show icon + `Tra Cứu Đơn`
    - "Hướng Dẫn": dropdown button with chevron
    - "Kiếm tiền CTV": hide on `lg` (`hidden xl:flex`), and add it as a prominent entry inside the "Hướng Dẫn" dropdown so it is 100% accessible on 1024px!
- [ ] **Step 4: Streamline Right Action Controls on `lg`**
  - Quick Search input:
    - On `lg`: `w-24 focus:w-36`
    - On `xl`: `w-32 xl:w-40 focus:w-48 xl:focus:w-56`
  - Wallet Pill:
    - Compact font: `px-2 py-1 text-[11px] sm:text-xs`
    - Truncate long numbers if necessary: `Ví: 401.000đ`
  - Cart Button:
    - On `lg`: show ShoppingBag icon + badge count only (`<span className="hidden xl:inline">Giỏ hàng</span>`)
    - On `xl:`: show ShoppingBag icon + `Giỏ hàng` text + badge count
  - User Profile:
    - Truncate username: `max-w-[55px] xl:max-w-[80px] truncate`
  - Theme Toggle:
    - Keep compact `h-7.5 w-7.5 sm:h-8 sm:w-8`
  - Gaps:
    - `gap-1 sm:gap-1.5 xl:gap-2`

---

### Task 3: Optimize `src/components/LiveOrderTicker.tsx` Alignment

**Files:**
- Modify: `src/components/LiveOrderTicker.tsx:17-50`

- [ ] **Step 1: Align padding and margins with Navbar**
  - Set container padding to `px-2 sm:px-4 lg:px-6` to strictly match the Navbar capsule edges.
  - Set badge text to `whitespace-nowrap shrink-0`.
- [ ] **Step 2: Adjust Marquee Gradient Masks**
  - Ensure gradient masks smoothly feather without clipping first character on 1024px.

---

### Task 4: Automated Playwright Verification Across All Breakpoints

**Files:**
- Execute: `scripts/test-navbar-overflow.ts`
- Artifacts to generate:
  - `navbar_1024px_fixed_evidence.png`
  - `navbar_1280px_fixed_evidence.png`
  - `navbar_390px_mobile_evidence.png`

- [ ] **Step 1: Run Playwright test script across 1024px, 1200px, 1280px, 1440px, 768px, 390px**
- [ ] **Step 2: Assert `scrollWidth === clientWidth` on all viewport widths**
- [ ] **Step 3: Capture screenshot artifacts and inspect visually**

---

### Task 5: Type Check, Build & Deploy

- [ ] **Step 1: Run TypeScript validation**
  Command: `npx tsc --noEmit`
- [ ] **Step 2: Run Next.js local build or unit tests**
  Command: `npm test`
- [ ] **Step 3: Commit changes to Git**
  Command: `git commit -am "fix(navbar): eliminate horizontal overflow across 1024px-1280px viewports"`
- [ ] **Step 4: Push to origin/main and deploy to Fly.io**
  Command: `git push origin main`, `.\deploy.ps1`
- [ ] **Step 5: Verify on live production URL `https://daitruongstore.fly.dev/`**
