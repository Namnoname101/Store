# Survey Explorer 1 Handoff Report: Git Upstream, Architecture & Core Systems

## 1. Observation

### 1.1 Git Status & Upstream Inspection (R1)
- **Git Top-Level Root**: `E:\Du An\Web` (contains `DichVu/`, `ClaudeGatewayOneClick/`, `DESIGN.md`, `PRODUCT.md`, `README.md`). `DichVu` does not contain its own `.git` directory; it is managed by the root repo.
- **Git Remotes**:
  - `origin`: `https://github.com/Namnoname101/Store.git` (fetch & push) — **Healthy**, `git fetch origin` succeeded with code 0.
  - `dangkilich`: `https://github.com/Namnoname101/Dangkilich.git` — **Dead / Not Found** (`remote: Repository not found. fatal: repository 'https://github.com/Namnoname101/Dangkilich.git/' not found`).
- **Active Branch & Commit Difference**:
  - Current local branch: `main`
  - Current HEAD commit: `eca4d05a02a74538ae6cce91774abb101326e5d6` (`fix(modelapi): use trailing slash on usage/token endpoint to avoid 301 redirect`)
  - Remote tracking branch: `origin/main` at `eca4d05a02a74538ae6cce91774abb101326e5d6`
  - Difference (`main...origin/main`): **0 commits ahead, 0 commits behind** (`git log --left-right --graph --cherry-pick --oneline main...origin/main` produced empty output). Local `main` is completely identical to upstream `origin/main`.
  - Remote branch `origin/rc/release-candidate` is 73+ commits behind `main`.
- **Working Tree Dirty State**:
  Uncommitted modifications exist in 11 files:
  1. `DichVu/scripts/update-codex-products.js` (uncommitted script tweaks)
  2. `DichVu/src/app/api/orders/[orderCode]/status/route.ts` (ownership verification for logged-in users)
  3. `DichVu/src/app/ctv/page.tsx` (button hover color fix)
  4. `DichVu/src/components/CartDrawer.tsx` (z-index elevation to `z-[60]` and dark hover fix)
  5. `DichVu/src/components/CatalogExplorer.tsx` (badge padding alignment)
  6. `DichVu/src/components/FloatingSupport.tsx` (moved admin route conditional check after React hooks to comply with Rules of Hooks)
  7. `DichVu/src/components/Footer.tsx` (styling fixes)
  8. `DichVu/src/components/LiveOrderTicker.tsx` (styling fixes)
  9. `DichVu/src/components/Navbar.tsx` (responsive breakpoints and username truncation)
  10. `DichVu/src/lib/codex.constants.ts` (CODEX_PACKAGES prices changed: 10$ from 12.000đ to 22.000đ, 50$ to 110.000đ, 100$ to 220.000đ, 200$ to 440.000đ, 500$ to 990.000đ)
  11. `DichVu/src/middleware.ts` (CRON_SECRET length guard >= 16 chars)
- **Merge Risk & Assessment**:
  - Since local `main` matches `origin/main` commit-for-commit (`eca4d05`), **no upstream merge is required or pending**.
  - A clean merge is 100% possible because there are zero divergent commits from origin. However, before pulling future upstream commits or creating release commits, the uncommitted working-tree modifications must either be committed or stashed to avoid local file collisions.

---

### 1.2 Architecture & Tech Stack
- **Framework & Runtime**:
  - Next.js 14.2.15 (App Router with Server Components and Route Handlers)
  - React 18.3.1
  - Node.js runtime (v20+ alpine in Docker, v24 on dev host)
  - TypeScript 5.6.3 (`tsconfig.json`)
- **Styling & UI**:
  - Tailwind CSS 3.4.14 (`tailwind.config.ts`, `postcss.config.mjs`)
  - Icons: `lucide-react` (v0.453.0)
  - UI Utilities: `clsx`, `tailwind-merge`, `canvas-confetti`
- **Database & Data Layer**:
  - SQLite database: Local path `./prisma/dev.db`, production path `/data/dev.db` (persistent volume on Fly.io)
  - ORM: Prisma 5.20.0 (`prisma/schema.prisma`) with binary targets `["native", "linux-musl-openssl-3.0.x"]`
- **Supplier & Third-Party Adapters**:
  - `TELEGRAM_BOT`: GramJS (`telegram` v2.26.22) using MTProto StringSession (`tele-session.json`). Integrates with `@shopxoainon_bot` and `@nghientrickshop_bot`.
  - `TAPHOAMMO`: Custom REST API for TapHoaMMO marketplace.
  - `TRUMTHE`: REST API for TrumThe.vn.
  - `GENZSHOP`: Scraping and API order adapter for GenzShop.
  - `HACKTIM`: SMM buff service adapter for HackTim.
  - `MODELAPI`: AI model quota management via `https://modelapi.vn`.
- **Payment & Invoicing**:
  - Dynamic VietQR generation (`img.vietqr.io`) with 10-minute expiring `PaymentIntent` records.
  - Webhooks: SePay and PayOS handlers (`src/app/api/webhooks/payment/route.ts`).
  - Background Sweeper: `scripts/payment-sweep-daemon.js` sweeping expired QR intents every tick.
- **Deployment & Production Build**:
  - Platform: Fly.io (`fly.toml`, app `daitruongstore`, region `sin`, shared CPU 1x, 512MB RAM, 1GB persistent disk `/data`).
  - Containerization: Multi-stage Dockerfile (`node:20-alpine`, `npm run build` using Next standalone output, entrypoint `docker-entrypoint.sh`).
  - **Build Failure Discovered**:
    Running `npm run build` fails during static page collection with:
    `DYNAMIC_SERVER_USAGE: Route /api/developer/usage couldn't be rendered statically because it used request.headers`
    `DYNAMIC_SERVER_USAGE: Route /api/developer/logs couldn't be rendered statically because it used request.headers`
    **Root Cause**: Both `src/app/api/developer/usage/route.ts` and `src/app/api/developer/logs/route.ts` lack `export const dynamic = "force-dynamic";`.
- **Test Suite Execution**:
  - Test Runner: Vitest 2.1.3 (`vitest run`).
  - Total: 98 test files, 575 tests.
  - Result: **96 test files passed, 2 test files failed** (572 passed, 3 failed).
  - Failed tests:
    1. `tests/e2e/codex-credit-flow.test.ts:88` (`expected 22000 to be 12000`)
    2. `tests/ui/codex-storefront.test.ts:47` (`expected 22000 to be 12000`)
    3. `tests/ui/codex-storefront.test.ts:101` (`expected 22000 to be 12000`)
    **Root cause**: Uncommitted change in `src/lib/codex.constants.ts` where price was updated from 12.000đ to 22.000đ while tests assert 12.000đ.

---

### 1.3 Inventory Prioritization Flaw (R3)
- Direct inspection of `src/services/order.service.ts`:
  - Line 270: `if (product.fulfillmentType === FulfillmentType.LOCAL_STOCK)`
  - If a product has `fulfillmentType === "API_DROPSHIP"`, the order creation pipeline **never** attempts to reserve keys from `ProductItem` warehouse stock, even if keys with `status: AVAILABLE` exist in the database!
- Direct inspection of `src/services/payment.service.ts`:
  - Lines 527–534:
    ```typescript
    const hasDropshipItems = order.orderItems.some(
      (item) =>
        item.product?.fulfillmentType === FulfillmentType.API_DROPSHIP &&
        !isCodexProduct(item.product) &&
        !order.creditTopupOrder
    );
    if (hasDropshipItems) {
      await fulfillOrderViaUpstream(order.id);
    }
    ```
  - Payment confirmation immediately routes dropship products to external supplier APIs (`fulfillOrderViaUpstream`), completely ignoring any in-house inventory.
- Direct inspection of `src/services/inventory.service.ts`:
  - Lines 226–232 in `getAvailableStockCount`:
    ```typescript
    if (product.fulfillmentType === FulfillmentType.API_DROPSHIP) {
      if (!product.supplierMapping || !product.supplierMapping.supplier?.isActive) return 0;
      return Math.max(0, product.supplierMapping.supplierStock);
    }
    ```
    Stock counter for dropship items returns only supplier stock, ignoring local stock.

---

### 1.4 Gemini 18-Month Package Telegram Failure (R4)
- Database record for Gemini:
  - Product ID: `abe2cc4e-7d56-4322-8112-65ca78f98a66`, Slug: `gemini-advanced-18-thang`
  - Supplier: `XOAINON_TELE` (`shopxoainon_bot`)
  - Stored `supplierProductCode`: `"51"`, Stored `supplierPrice`: `13800`
- Verbatim Telegram inspection of `@shopxoainon_bot` via GramJS:
  - Live Message ID `29881` (`/buy` catalog output):
    - Button: `📦 Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ • 21.800đ • SL 56 -> data: product:view:70`
  - Live Message ID `29883` (Product detail view):
    - Header: `🛍️ THÔNG TIN SẢN PHẨM ... 🆔 Mã SP: #70 | 💵 Giá bán: 21.800đ | 📦 Tồn kho: 56`
    - Button: `1 -> data: buyqty:70:1`
- Direct inspection of `src/services/suppliers/adapters/telegram-bot.adapter.ts`:
  - Lines 16–20:
    ```typescript
    "51": {
      name: "Gói Gemini Pro & Drive 5TB 18 Tháng Chính chủ",
      price: 13800,
      inStock: 68,
    }
    ```
  - Line 387:
    `await msg.click({ data: Buffer.from("product:view:" + supplierProductCode) })`
  - When `supplierProductCode` is `"51"`, the bot does not have any button with callback `product:view:51` because the bot supplier updated the item to `#70` (price 21.800đ, stock 56). The click fails or is ignored, causing timeout or order failure.

---

## 2. Logic Chain

1. **Git Synchronization**:
   - `git remote -v` proved `origin` points to `Store.git` and `dangkilich` points to `Dangkilich.git`.
   - `git fetch origin` successfully updated remote tracking branches.
   - `git rev-parse HEAD` and `git rev-parse origin/main` both resolved to `eca4d05a02a74538ae6cce91774abb101326e5d6`.
   - `git log main...origin/main` returned 0 differences.
   - Therefore, local `main` is completely up to date with `origin/main`. No merge conflict exists because no incoming commits exist.

2. **Build and Test Integrity**:
   - `npm test` ran 98 test suites. 96 suites passed and only 2 failed, both failing specifically on price assertions expecting 12.000đ while `CODEX_PACKAGES` in `src/lib/codex.constants.ts` was edited to 22.000đ.
   - `npm run build` failed during static route generation due to Next.js App Router rules: Route Handlers invoking dynamic request features (`request.headers`) must explicitly declare `export const dynamic = "force-dynamic"`.

3. **Inventory Prioritization Logic Chain**:
   - Currently, order reservation and fulfillment strictly branching on `product.fulfillmentType === FulfillmentType.LOCAL_STOCK`.
   - If a product is designated `API_DROPSHIP` (such as Gemini 18m, Office 365, Canva, etc.), the system bypasses `ProductItem.findMany({ where: { status: 'AVAILABLE' } })`.
   - If an admin or store owner manually inserts keys into `ProductItem` for any dropship item, those keys sit unused while the store continues to pay upstream suppliers on every customer order.
   - To fulfill R3, reservation and fulfillment logic must check: *If local `ProductItem` available >= requested quantity, reserve and fulfill from warehouse FIRST; only if local stock is 0 or insufficient, fallback to `API_DROPSHIP` / upstream.*

4. **Telegram Bot Gemini 18 Months Logic Chain**:
   - GramJS live dialog inspection retrieved message 29881 and 29883 from `@shopxoainon_bot`.
   - The button callback data on the live bot for "Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ" is explicitly `product:view:70`, and purchase button is `buyqty:70:1`.
   - The database and adapter code have `"51"` hardcoded as `supplierProductCode`.
   - Therefore, sending callback `product:view:51` fails to open the product detail on `@shopxoainon_bot`, causing the purchase flow to break.
   - Updating `supplierProductCode` to `"70"` (and updating price to 21.800đ) resolves the button selection and purchase flow.

---

## 3. Caveats
- Remote `dangkilich` returns HTTP 404 (repository deleted or private without access). All production code and commits reside in `origin` (`Namnoname101/Store.git`).
- The working tree contains uncommitted changes in 11 files that were modified by concurrent/previous tasks. These changes must be retained or handled cleanly.
- `@shopxoainon_bot` wallet balance for the bot account was reported as `14.145đ` in message 29883, whereas the live price of Gemini 18m is `21.800đ`. When placing real dropship orders via Telegram bot, the upstream wallet balance must be topped up, or the system must gracefully fall back to alternative suppliers or manual fulfillment if balance is insufficient.

---

## 4. Conclusion
- **R1 (Git Inspection)**: Local `main` is completely up-to-date with upstream `origin/main` at commit `eca4d05`. There are 0 new commits upstream and 0 conflicts. No merge is needed.
- **Architecture**: Next.js 14.2 App Router + Prisma SQLite + Tailwind CSS + GramJS Telegram bot.
- **Build Fix Needed**: Add `export const dynamic = "force-dynamic";` to:
  - `src/app/api/developer/usage/route.ts`
  - `src/app/api/developer/logs/route.ts`
- **R3 Root Cause Identified**: `order.service.ts`, `payment.service.ts`, and `inventory.service.ts` branch solely on `fulfillmentType`. They must be updated to prioritize available `ProductItem` inventory for any product before falling back to dropship.
- **R4 Root Cause Identified**: `@shopxoainon_bot` updated the Gemini 18-Month product code from `#51` to `#70` (price 21.800đ). Updating `supplierProductCode` to `"70"` and synchronizing the catalog fixes the bot order failure.

---

## 5. Verification Method

To independently verify these findings, run the following commands in `E:\Du An\Web\DichVu`:

1. **Verify Git Sync**:
   ```powershell
   git -C "E:\Du An\Web" fetch origin
   git -C "E:\Du An\Web" log --left-right --graph --cherry-pick --oneline main...origin/main
   # Output will be empty, proving 0 difference between local main and origin/main
   ```

2. **Verify Telegram Gemini Product Code (#70)**:
   ```powershell
   node -e "const { TelegramClient } = require('telegram'); const { StringSession } = require('telegram/sessions'); const fs = require('fs'); const path = require('path'); async function main() { const creds = JSON.parse(fs.readFileSync('tele-session.json', 'utf-8')); const client = new TelegramClient(new StringSession(creds.sessionString), Number(creds.apiId), creds.apiHash, { connectionRetries: 5 }); await client.connect(); const msgs = await client.getMessages('shopxoainon_bot', { limit: 3 }); for (const m of msgs) { if (m.replyMarkup) { for (const r of m.replyMarkup.rows) { for (const b of r.buttons) { if ((b.text||'').includes('Gemini')) console.log('Gemini Button:', b.text, 'Callback Data:', Buffer.from(b.data).toString('utf-8')); } } } } await client.disconnect(); } main();"
   # Verifies that callback data is product:view:70
   ```

3. **Verify Build Error**:
   ```powershell
   npm run build
   # Demonstrates DYNAMIC_SERVER_USAGE on /api/developer/usage and /api/developer/logs
   ```

4. **Verify Test Suite**:
   ```powershell
   npm test
   # Runs Vitest showing 96 passing suites and exactly 3 tests failing due to CODEX_PACKAGES price diff
   ```
