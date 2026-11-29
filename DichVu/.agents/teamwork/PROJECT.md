# Project: DichVu - Comprehensive Fixes & Verification

## Architecture
- **Framework**: Next.js 14.2.15 (App Router), React 18.3.1, TypeScript 5.6.3
- **Styling**: Tailwind CSS 3.4.14 with class-based `darkMode`
- **Database**: SQLite (`prisma/dev.db`), Prisma ORM 5.20.0
- **Supplier Integrations**: GramJS Telegram bot adapter (`@shopxoainon_bot`, `@nghientrickshop_bot`), TapHoaMMO, TrumThe, GenzShop, HackTim, ModelAPI
- **Payments**: Dynamic VietQR with SePay & PayOS webhooks
- **Testing**: Vitest 2.1.3 (98 test suites, 575 tests)

## Code Layout
- Frontend Pages & Layouts: `src/app/`
- Frontend Components: `src/components/`
- Order & Inventory Business Logic:
  - `src/services/order.service.ts`
  - `src/services/inventory.service.ts`
  - `src/services/upstream-fulfillment.service.ts`
  - `src/services/payment.service.ts`
  - `src/services/wallet.service.ts`
- Telegram Bot Adapter & Suppliers:
  - `src/services/suppliers/adapters/telegram-bot.adapter.ts`
  - `src/services/suppliers/`
  - `prisma/seed-xoainon.js`
  - `scripts/update-gemini-product.js`
- API Route Handlers: `src/app/api/`
- Test Suites: `tests/`

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | R1: Git upstream inspection & sync | Verify git upstream sync (0 diff verified), resolve build route dynamic issues | M1 | Survey Explorer 1 |
| 2 | R2: Light Mode text contrast & visibility | Fix white-on-white, hover disappearance, low contrast badges, and admin dark isolation | M2 | Survey Explorer 2 |
| 3 | R3: Warehouse inventory prioritization | Prioritize internal ProductItem keys over external dropship APIs for all orders | M3 | Survey Explorer 3 |
| 4 | R4: Telegram Bot Gemini 18M fix | Update @shopxoainon_bot package code to #70 (21.800đ), update database, seeds, tests | M4 | Survey Explorer 3 & 1 |
| 5 | R5: Comprehensive verification & report | Run full test suite, verify builds, generate live evidence & pre-deploy report (no push/deploy) | M5 | All |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Git Sync & Build Stabilization | Verify git upstream sync; fix `export const dynamic = "force-dynamic"` in developer routes; stabilize test suite | none | DONE |
| M2 | Light Mode UI Contrast Repair | Apply 10 UI fixes across lookup, checkout, order-success, topup, SecretDisplay, ProductPurchaseBox, CheckoutClient, CountdownTimer, Navbar, admin/layout | M1 | DONE |
| M3 | Warehouse Inventory Prioritization | Update order.service.ts, inventory.service.ts, upstream-fulfillment.service.ts, payment.service.ts to consume available ProductItem keys first | M1 | DONE |
| M4 | Telegram Bot Gemini 18M Package | Update telegram-bot.adapter.ts (#70, 21.800đ), update SupplierProductMapping DB, seed scripts, supplier tests | M1 | DONE |
| M5 | Comprehensive Verification & Pre-Deploy Report | Full test suite execution, visual/log verification evidence, comprehensive Vietnamese report for user confirmation | M2, M3, M4 | DONE |

## Interface Contracts
### Warehouse Inventory Prioritization (M3)
- `order.service.ts:createOrder`:
  - Check available stock in `ProductItem` regardless of `fulfillmentType`. If `availCount > 0`, reserve `min(quantity, availCount)` via `reserveItemsForOrder`.
- `inventory.service.ts:getAvailableStockCount`:
  - For `API_DROPSHIP`, return `availableWarehouseCount + supplierStock` (or if supplier inactive, still return `availableWarehouseCount`).
- `upstream-fulfillment.service.ts:fulfillOrderViaUpstream`:
  - Before calling external supplier APIs, query unreserved `AVAILABLE` items from `ProductItem`.
  - Mark them `SOLD`, link to order, and deduct from needed quantity.
  - Only order remaining balance from external supplier. If remaining balance is 0, mark `COMPLETED` without calling external supplier.

### Telegram Bot xoainon Gemini 18M (M4)
- `telegram-bot.adapter.ts`:
  - Update `XOAINON_KNOWN_PRODUCTS` with key `"70"`, name `"Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ"`, price `21800`, stock `56`.
  - Add alias mapping from `"51"` -> `"70"` for backward compatibility.
- Database `SupplierProductMapping`:
  - Product `abe2cc4e-7d56-4322-8112-65ca78f98a66`: `supplierProductCode = "70"`, `supplierPrice = 21800`.
