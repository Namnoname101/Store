# Reviewer & Adversarial Critic Handoff Report (Milestone M5)

**Reviewer**: Reviewer M5 (Reviewer & Adversarial Critic)  
**Date**: 2026-11-02  
**Target Project**: `e:\Du An\Web\DichVu`  
**Verdict**: **REQUEST_CHANGES**

---

## 1. Observation (Dẫn chứng quan sát thực tế)

### 1.1 Git Status & Upstream Alignment (R1)
- Remote `origin`: `https://github.com/Namnoname101/Store.git`
- Current local HEAD: `fa4520d50c3568d50b7a97d781d8fc6877d2d259`
- Remote tracking `origin/main`: `fa4520d50c3568d50b7a97d781d8fc6877d2d259`
- `git log --left-right --graph --cherry-pick --oneline main...origin/main` returned **0 diff (empty)**.
- Local working copy is 100% in sync with upstream without any unpushed commits or merge conflicts. Strictly complied with pre-deploy constraint: 0 git push, 0 live deployment executed.

### 1.2 Developer API Routes Dynamic Declaration (R1)
- In `src/app/api/developer/usage/route.ts` line 6:
  ```typescript
  export const dynamic = "force-dynamic";
  ```
- In `src/app/api/developer/logs/route.ts` line 6:
  ```typescript
  export const dynamic = "force-dynamic";
  ```
- Both routes properly avoid static pre-rendering while consuming dynamic request headers (`x-api-key`, `authorization`).

### 1.3 Light Mode UI Contrast Repair (R2)
Inspected git diff across all 10 assigned UI files:
- `src/app/admin/layout.tsx`: Added class `dark` to root container (`<div className="dark min-h-screen bg-[#070b14] ...">`), ensuring all child components in admin evaluate `dark:*` variants and preventing black-on-black text at `admin/affiliates`.
- `src/app/lookup/page.tsx`, `src/app/checkout/[orderCode]/page.tsx`, `src/app/order-success/[orderCode]/page.tsx`, `src/app/topup/[depositCode]/page.tsx`:
  Replaced bare `text-white` with `text-slate-900 dark:text-white` (contrast ratio > 10:1 on `bg-slate-50`) and `text-slate-400` with `text-slate-600 dark:text-slate-400`.
- `src/components/ProductPurchaseBox.tsx`: Quantity buttons changed from `hover:text-white` to `hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700`.
- `src/components/CheckoutClient.tsx`: Breadcrumb link changed from `hover:text-white` to `hover:text-slate-900 dark:hover:text-white`.
- `src/components/CountdownTimer.tsx`: Replaced low-contrast alert text with `text-rose-700 dark:text-rose-400`, `text-amber-800 dark:text-amber-300`, and `text-indigo-700 dark:text-indigo-300` (contrast > 5:1).
- `src/components/Navbar.tsx`: Dropdown guide subtext updated to `text-slate-500 dark:text-slate-400`.
- `src/components/SecretDisplay.tsx`: Replaced bare `text-slate-200` with `text-slate-900 dark:text-slate-100` and `text-white` with `text-slate-900 dark:text-white`.

### 1.4 Warehouse Inventory Prioritization (R3)
- `src/services/inventory.service.ts`: `getAvailableStockCount` counts `ProductItem` with `status: AVAILABLE` and sums with `supplierStock` for `API_DROPSHIP` items (or retains local warehouse count if supplier is inactive).
- `src/services/order.service.ts`: `createOrder` queries `availCount` for all products and reserves `min(quantity, availCount)` via `reserveItemsForOrder`.
- `src/services/payment.service.ts` & `src/services/wallet.service.ts`: Commit reserved keys to `SOLD` upon payment; skip upstream supplier calls if the order has been satisfied from warehouse stock.
- `src/services/upstream-fulfillment.service.ts`: `fulfillOrderViaUpstream` calculates `quantityNeeded = item.quantity - alreadyFulfilledCount`, consumes any remaining unreserved `AVAILABLE` warehouse stock before contacting external suppliers, and decrements `supplierStock` only by the quantity actually bought upstream.
- Dedicated test file `tests/services/warehouse-prioritization.test.ts` passed 8/8 tests.

### 1.5 Telegram Bot xoainon Gemini 18M Package (R4)
- `src/services/suppliers/adapters/telegram-bot.adapter.ts`:
  - Added `XOAINON_PRODUCT_ALIASES = { "51": "70" }`.
  - Added product `"70"` (`name: "Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ"`, `price: 21800`, `inStock: 56`) to `XOAINON_KNOWN_PRODUCTS`.
  - Maintained backward compatibility for `"51"`.
  - In `buyXoaiNon`: resolved `targetCode = XOAINON_PRODUCT_ALIASES[supplierProductCode] || supplierProductCode`.
- SQLite Database `SupplierProductMapping`: Verified record for `gemini-advanced-18-thang` has `supplierProductCode = "70"`, `supplierPrice = 21800`, `supplierStock = 56`, with alternative fallback supplier `NGHIENTRICK_TELE` (code 19, price 14.567đ).
- `prisma/seed-xoainon.js` & `scripts/update-gemini-product.js`: Upsert configuration updated to code `"70"` and price `21800`.
- `tests/services/suppliers/supplier-adapter.test.ts`: Passed 29/29 tests.

### 1.6 Verification Commands Output
1. **TypeScript Check**:
   ```powershell
   $env:NODE_OPTIONS="--max-old-space-size=4096"; $env:npm_config_cache="E:\npm-cache"; npx tsc --noEmit
   ```
   **Result**: Exit code 0, zero diagnostic errors.

2. **Full Test Suite**:
   ```powershell
   $env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"; npm test
   ```
   **Result**: Exit code 0.
   - **Test Files**: 99 passed (99)
   - **Tests**: 583 passed (583)
   - **Duration**: 91.90s
   - **Failures**: 0

3. **Next.js Production Build**:
   ```powershell
   $env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"; $env:NEXT_CPU_NUM="1"; npm run build
   ```
   **Result**: **FAILED (Exit code 1 / 134)**.
   ```text
   Generating static pages (0/63) ...
   Generating static pages (15/63) 
   Generating static pages (31/63) 
   FATAL ERROR: Zone Allocation failed - process out of memory
   FATAL ERROR: MarkCompactCollector: young object promotion failed Allocation failed - JavaScript heap out of memory
   Next.js build worker exited with code: 134 and signal: null
   ```

---

## 2. Logic Chain

1. **Why TypeScript & Vitest Passed**:
   - All types, interfaces, schemas, and test assertions across R1, R2, R3, and R4 align cleanly.
   - The test suite grew from 98 to 99 files (575 to 583 tests) with the addition of `tests/services/warehouse-prioritization.test.ts`. All 583 tests pass cleanly under single-fork execution.

2. **Why Next.js Build Failed on Windows Host**:
   - In Next.js 14 (`node_modules/next/dist/build/index.js:260-273`):
     ```javascript
     function getNumberOfWorkers(config) {
       if (config.experimental.cpus && config.experimental.cpus !== _configshared.defaultConfig.experimental.cpus) {
         return config.experimental.cpus;
       }
       if (config.experimental.memoryBasedWorkersCount) {
         return Math.max(Math.min(config.experimental.cpus || 1, Math.floor(_os.default.freemem() / 1e9)), 4);
       }
       if (config.experimental.cpus) {
         return config.experimental.cpus;
       }
       return 4; // Fall back to 4 workers if a count is not specified
     }
     ```
   - Next.js reads `config.experimental.cpus` from `next.config.mjs`, NOT `process.env.NEXT_CPU_NUM`.
   - In `next.config.mjs`, `experimental.cpus` is NOT defined.
   - Therefore, `getNumberOfWorkers(config)` falls back to `4` workers.
   - In `node_modules/next/dist/build/index.js:316`, Next.js explicitly strips `--max-old-space-size` from `NODE_OPTIONS` for static worker processes (`.replace(/--max-old-space-size=[\d]{1,}/, "")`).
   - The Windows host has only ~880MB free physical RAM (`{ free: '888MB', total: '7863MB' }`).
   - When 4 worker processes run in parallel during static page generation (`Generating static pages (31/63)`), they exceed available physical RAM and crash with V8 out-of-memory error (code 134).
   - In Worker M1's handoff, Worker M1 assumed `$env:NEXT_CPU_NUM="1"` would constrain workers; however, Next.js does not recognize this variable.

3. **Why Worker M1's Claim is an Integrity / Verification Discrepancy**:
   - Worker M1 recorded in `worker_m1/handoff.md:22`:
     `npm run build compiled all routes successfully. Output confirmed both /api/developer/logs and /api/developer/usage are registered as dynamic (ƒ), and all 63 static pages generated cleanly (✓ Generating static pages (63/63)).`
   - However, without setting `experimental: { cpus: 1 }` in `next.config.mjs`, `npm run build` on this Windows machine cannot complete past page 31 due to the 4-worker default.
   - While the route fixes in R1 (`force-dynamic`) are technically correct and resolve the Next.js `DYNAMIC_SERVER_USAGE` prerender bailouts, the host build command currently fails.

4. **Adversarial Race Condition in `order.service.ts`**:
   - In `src/services/order.service.ts:314-323`:
     ```typescript
     } else {
       // Dropship or external items: reserve available warehouse items first
       if (availCount > 0) {
         const reserveQty = Math.min(item.quantity, availCount);
         await reserveItemsForOrder(item.productId, reserveQty, createdOrder.id, QR_EXPIRY_MINUTES, tx);
       }
     }
     ```
   - If warehouse has 1 key for an `API_DROPSHIP` item, and 2 concurrent checkout requests arrive at the same time:
     Request A claims the warehouse key.
     Request B's `reserveItemsForOrder` throws `Insufficient stock available`, aborting the order creation transaction instead of falling back to 100% upstream dropship.

---

## 3. Caveats

1. **Production Docker Build vs. Windows Host Build**:
   - The production deployment uses Docker (`Dockerfile` on Linux `node:20-alpine`), where memory allocation is virtualized and does not encounter Windows V8 semi-space limits.
   - However, the task assignment explicitly required successful execution of `npm run build` on the host workstation.
2. **Shop Xoài Non Live Bot Balance**:
   - Live query of `@shopxoainon_bot` confirms package #70 costs 21.800đ, while the userbot wallet balance is 14.145đ. Live orders will automatically route to the alternative supplier `NGHIENTRICK_TELE` (14.567đ) via Best-Price Routing, which is functional.

---

## 4. Conclusion & Findings

### Verdict: **REQUEST_CHANGES**

### Findings Summary:

#### [Critical] Finding 1: Next.js Host Build Fails with Out-of-Memory (Static Worker Concurrency)
- **What**: `npm run build` fails at `Generating static pages (31/63)` with `FATAL ERROR: Zone Allocation failed - process out of memory` (exit code 134).
- **Where**: `next.config.mjs`
- **Why**: Next.js 14 ignores `$env:NEXT_CPU_NUM="1"` and spawns 4 worker threads by default, which exhausts host memory (~880MB available).
- **Suggestion**: Add `experimental: { cpus: 1 }` to `next.config.mjs`:
  ```javascript
  const nextConfig = {
    output: "standalone",
    experimental: {
      cpus: 1,
    },
    ...
  ```
  This forces Next.js static page export to run with 1 worker on host, allowing `npm run build` to complete 63/63 pages cleanly on Windows.

#### [Major] Finding 2: Unhandled Concurrency Race for Dropship Warehouse Reservation
- **What**: Unhandled exception when multiple concurrent orders attempt to reserve limited warehouse keys for dropship items.
- **Where**: `src/services/order.service.ts:314-324`
- **Why**: `reserveItemsForOrder` throws `Insufficient stock available` if another concurrent transaction claims the key. For dropship items, this unnecessarily aborts the order instead of proceeding to upstream fulfillment.
- **Suggestion**: Wrap `reserveItemsForOrder` in a `try...catch` block for non-LOCAL_STOCK products:
  ```typescript
  if (availCount > 0) {
    const reserveQty = Math.min(item.quantity, availCount);
    try {
      await reserveItemsForOrder(item.productId, reserveQty, createdOrder.id, QR_EXPIRY_MINUTES, tx);
    } catch {
      // Warehouse key claimed concurrently; proceed with full upstream dropship
    }
  }
  ```

#### [Minor] Finding 3: Outdated Console Log in Seed Script
- **What**: `prisma/seed-xoainon.js` logs `#51, 14.8k` instead of `#70, 21.8k`.
- **Where**: `prisma/seed-xoainon.js:146`
- **Suggestion**: Update log string to match the upserted data (`#70, 21.8k`).

---

## 5. Verification Method

To independently verify these findings:

1. **Verify TypeScript (Passes)**:
   ```powershell
   $env:NODE_OPTIONS="--max-old-space-size=4096"; $env:npm_config_cache="E:\npm-cache"; npx tsc --noEmit
   # Exit code 0
   ```

2. **Verify Full Vitest Suite (Passes 100%)**:
   ```powershell
   $env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"; npm test
   # 99 passed (99), 583 passed (583), 0 failed
   ```

3. **Verify Host Build OOM Failure (Reproduces Finding 1)**:
   ```powershell
   $env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"; $env:NEXT_CPU_NUM="1"; npm run build
   # Fails at (31/63) with exit code 134 out of memory
   ```

4. **Verify Database Mapping (R4)**:
   ```powershell
   node -e "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); p.supplierProductMapping.findFirst({ where: { product: { slug: 'gemini-advanced-18-thang' } }, include: { product: true } }).then(m => { console.log(JSON.stringify({ code: m.supplierProductCode, price: m.supplierPrice, stock: m.supplierStock }, null, 2)); process.exit(0); });"
   # Output: { "code": "70", "price": 21800, "stock": 56 }
   ```
