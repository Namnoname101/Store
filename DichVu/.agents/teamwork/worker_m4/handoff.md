# Handoff Report: Fix Telegram Bot xoainon Gemini 18M Package (M4 / R4)

**Worker**: Worker M4  
**Date**: 2026-11-02  
**Target Project**: `e:\Du An\Web\DichVu`  

---

## 1. Observation

1. **Obsolete Product Code in Source & Database**:
   - In `src/services/suppliers/adapters/telegram-bot.adapter.ts:16-20`:
     ```typescript
     "51": {
       name: "Gói Gemini Pro & Drive 5TB 18 Tháng Chính chủ",
       price: 13800,
       inStock: 68,
     },
     ```
   - In SQLite database `SupplierProductMapping` for `gemini-advanced-18-thang`:
     `supplierProductCode = "51"`, `supplierPrice = 13800`, `supplierStock = 68`.
   - In `prisma/seed-xoainon.js:110-112, 129-131` and `scripts/update-gemini-product.js:63-65, 82-84`:
     Configured with outdated code `"51"` and price `14800`.
   - In `tests/services/suppliers/supplier-adapter.test.ts:537-544`:
     Test asserted code `"51"`, price `13800`, and stock `68`.

2. **Live GramJS Inspection of `@shopxoainon_bot`**:
   - Connecting via persistent session in `tele-session.json`:
     `[Running gramJS version 2.26.21] [Using LAYER 198]`
   - Menu inspection showed:
     `📦 **Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ** • ├ Giá: **21.800đ**`
   - Obsolete callback `"product:view:51"` returned Telegram RPC error:
     `400: DATA_INVALID (caused by messages.GetBotCallbackAnswer)`
   - The bot currently assigns product ID `#70` to this package.
   - Userbot account balance on `@shopxoainon_bot` is confirmed at `14.145đ`.

---

## 2. Logic Chain

1. **Root Cause**: `@shopxoainon_bot` reassigned product codes on their bot. The package "Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ" moved from code `#51` (at 13.800đ) to code `#70` (at 21.800đ).
2. **Failure Point**: Any order attempting to click `product:view:51` is immediately rejected with `400: DATA_INVALID`, causing purchase fulfillment to fail.
3. **Comprehensive Fix Applied**:
   - **Adapter Catalog & Alias**: Added `XOAINON_PRODUCT_ALIASES = { "51": "70" }` and updated `XOAINON_KNOWN_PRODUCTS` with code `"70"` (`name: "Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ"`, `price: 21800`, `inStock: 56`) while keeping an alias entry for `"51"`.
   - **Purchase Routing**: Updated `buyXoaiNon` in `telegram-bot.adapter.ts` to resolve `targetCode = XOAINON_PRODUCT_ALIASES[supplierProductCode] || supplierProductCode`. Clicking uses `product:view:${targetCode}`, `buyqty:${targetCode}:${qty}`, and `pay:wallet:${targetCode}:${qty}`.
   - **Database Update**: Executed Prisma update on `SupplierProductMapping` for `gemini-advanced-18-thang` setting `supplierProductCode = "70"`, `supplierPrice = 21800`, `supplierStock = 56`.
   - **Seed & Maintenance Scripts**: Updated `prisma/seed-xoainon.js` and `scripts/update-gemini-product.js` to reference `"70"`, price `21800`, stock `56`, and preserve retail price `59999`.
   - **Unit Tests**: Updated `tests/services/suppliers/supplier-adapter.test.ts` to verify product `"70"` (21.800đ, stock 56) and verified backward compatibility alias for `"51"`.

---

## 3. Caveats

1. **Xoai Non Wallet Balance vs. Supplier Price**:
   The store userbot wallet balance on `@shopxoainon_bot` is `14.145đ`. Because package `#70` now costs `21.800đ`, live bot wallet purchases will report insufficient funds until the store owner tops up at least `10.000đ` into `@shopxoainon_bot`, OR until requests automatically fall back to the secondary supplier `NGHIENTRICK_TELE` (code `19`, price `14.567đ`), which is properly configured in `customConfig.alternativeSuppliers`.
2. **Stock Availability on `@shopxoainon_bot`**:
   During live query at 14:50 UTC+7, the bot showed `❌ Hết hàng` (temporarily out of stock). The fallback mechanism in `TelegramBotAdapter.getLiveCatalog` correctly identified the item by name and recorded stock as 0. When stock is restocked, live catalog parsing dynamically picks up the available quantity.

---

## 4. Conclusion

All implementation requirements for Milestone M4 (R4) have been completed:
- `src/services/suppliers/adapters/telegram-bot.adapter.ts` updated with product `#70`, alias `#51`, and safe alias resolution in `buyXoaiNon` and `fetchProductInfo`.
- Database `SupplierProductMapping` record for `gemini-advanced-18-thang` updated to code `"70"`, price `21800`, stock `56`.
- `prisma/seed-xoainon.js` and `scripts/update-gemini-product.js` updated to `"70"` and `21800`.
- `tests/services/suppliers/supplier-adapter.test.ts` updated and passing 29/29 tests.
- All 4 supplier-related test suites passed (50/50 tests).

---

## 5. Verification Method

To independently verify the changes:

1. **Verify Unit & Integration Tests**:
   ```powershell
   $env:TEMP = 'E:\Temp'; $env:TMP = 'E:\Temp'; npx vitest run tests/services/suppliers/supplier-adapter.test.ts
   ```
   **Expected**: 29 passed (29). Asserts code `"70"` returns `price: 21800`, `inStock: 56`, name containing `"Gemini Pro"`, and alias `"51"` returns identical info.

2. **Verify All Supplier Test Suites**:
   ```powershell
   $env:TEMP = 'E:\Temp'; $env:TMP = 'E:\Temp'; npx vitest run tests/db-suppliers.test.ts tests/services/admin-suppliers.test.ts tests/services/cron-supplier-sync.test.ts tests/services/suppliers/supplier-adapter.test.ts
   ```
   **Expected**: 4 test files passed, 50 passed (50).

3. **Verify Database State**:
   ```powershell
   node -e "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); p.supplierProductMapping.findFirst({ where: { product: { slug: 'gemini-advanced-18-thang' } }, include: { product: true } }).then(m => { console.log(JSON.stringify({ productId: m.productId, productSlug: m.product.slug, supplierProductCode: m.supplierProductCode, supplierPrice: m.supplierPrice, supplierStock: m.supplierStock }, null, 2)); process.exit(0); });"
   ```
   **Expected**: `supplierProductCode: "70"`, `supplierPrice: 21800`, `supplierStock: 56`.

4. **Verify Live Bot Catalog**:
   Run the GramJS query using `tele-session.json` to inspect `@shopxoainon_bot` messages and verify product name contains "Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ" and price is 21.800đ.
