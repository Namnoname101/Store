# Task Assignment: Worker M2 (Light Mode UI Contrast Repair)

- Request file: e:\Du An\Web\DichVu\.agents\teamwork\ORIGINAL_REQUEST.md
- Project Scope: e:\Du An\Web\DichVu\.agents\teamwork\PROJECT.md
- Detailed Blueprint: e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_2\handoff.md (Sections 1 and 4)
- Working directory: e:\Du An\Web\DichVu\.agents\teamwork\worker_m2\

## Exclusive File Ownership
You exclusively own and may edit ONLY these 10 files:
1. `src/app/lookup/page.tsx`
2. `src/app/checkout/[orderCode]/page.tsx`
3. `src/app/order-success/[orderCode]/page.tsx`
4. `src/app/topup/[depositCode]/page.tsx`
5. `src/components/SecretDisplay.tsx`
6. `src/components/ProductPurchaseBox.tsx`
7. `src/components/CheckoutClient.tsx`
8. `src/components/CountdownTimer.tsx`
9. `src/components/Navbar.tsx`
10. `src/app/admin/layout.tsx`

## Required Implementations (Follow Section 4 of explorer_survey_2/handoff.md)
1. `src/app/lookup/page.tsx`:
   - Replace hardcoded `text-white` on `h1` (line 120), `h2` (lines 174, 297) with `text-slate-900 dark:text-white`.
   - Update subtitles (lines 123, 301) to `text-slate-600 dark:text-slate-400`.
2. `src/app/checkout/[orderCode]/page.tsx`:
   - Line 35: replace `text-white` with `text-slate-900 dark:text-white`.
   - Line 38: replace `text-slate-400` with `text-slate-600 dark:text-slate-400`.
3. `src/app/order-success/[orderCode]/page.tsx`:
   - Lines 50, 81, 103: replace `text-white` with `text-slate-900 dark:text-white`.
   - Lines 53, 84, 106: replace `text-slate-400` with `text-slate-600 dark:text-slate-400`.
4. `src/app/topup/[depositCode]/page.tsx`:
   - Line 108: `text-rose-800 dark:text-white`
   - Line 109: `text-slate-600 dark:text-slate-400`
   - Line 177: `text-slate-900 dark:text-white`
   - Line 178: `text-slate-600 dark:text-slate-400`
   - Line 266: `text-amber-800 dark:text-amber-300 font-medium`
   - Lines 271, 280: `text-amber-800 dark:text-amber-200 font-semibold`
5. `src/components/SecretDisplay.tsx`:
   - Lines 633, 644: replace `text-slate-200` with `text-slate-900 dark:text-slate-100`.
   - Lines 958, 976: replace `text-white` with `text-slate-900 dark:text-white`.
6. `src/components/ProductPurchaseBox.tsx`:
   - Line 654: replace `hover:text-white` with `hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700`.
7. `src/components/CheckoutClient.tsx`:
   - Line 412: replace `hover:text-white` with `text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white`.
8. `src/components/CountdownTimer.tsx`:
   - Line 88: `text-rose-700 dark:text-rose-400`
   - Line 100: `text-amber-800 dark:text-amber-300`
   - Line 101: `text-indigo-700 dark:text-indigo-300`
9. `src/components/Navbar.tsx`:
   - Lines 145, 156, 167, 178, 189, 200: replace `text-slate-400` with `text-slate-500 dark:text-slate-400`.
10. `src/app/admin/layout.tsx`:
   - Line 146: Add `dark` class to root container `<div className="dark min-h-screen bg-[#070b14] ...">` so admin dashboard components (such as `admin/affiliates`) always render with dark theme tokens, eliminating black text on dark background.

## Verification
- Run `npx tsc --noEmit` and ensure 0 TypeScript errors.
- Run `npm test` and ensure all tests continue to pass.
- Write handoff report to `e:\Du An\Web\DichVu\.agents\teamwork\worker_m2\handoff.md`.
- Notify orchestrator via `send_message`.

> DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## 2026-11-02T07:44:14Z
You are Worker M2 for project e:\Du An\Web\DichVu.
Your working directory is e:\Du An\Web\DichVu\.agents\teamwork\worker_m2\
Read your task description in e:\Du An\Web\DichVu\.agents\teamwork\worker_m2\DISPATCH.md
Read the original request file: e:\Du An\Web\DichVu\.agents\teamwork\ORIGINAL_REQUEST.md
Read the scope document: e:\Du An\Web\DichVu\.agents\teamwork\PROJECT.md
Read the Explorer report: e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_2\handoff.md

Implement the 10 Light Mode UI contrast fixes in your owned files:
1. `src/app/lookup/page.tsx`
2. `src/app/checkout/[orderCode]/page.tsx`
3. `src/app/order-success/[orderCode]/page.tsx`
4. `src/app/topup/[depositCode]/page.tsx`
5. `src/components/SecretDisplay.tsx`
6. `src/components/ProductPurchaseBox.tsx`
7. `src/components/CheckoutClient.tsx`
8. `src/components/CountdownTimer.tsx`
9. `src/components/Navbar.tsx`
10. `src/app/admin/layout.tsx`

Run `npx tsc --noEmit` and `npm test` to verify.
Write your handoff report to `e:\Du An\Web\DichVu\.agents\teamwork\worker_m2\handoff.md` and notify me via send_message.
