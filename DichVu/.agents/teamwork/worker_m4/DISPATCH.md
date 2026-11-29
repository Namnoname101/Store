# Task Assignment: Worker M4 (Telegram Bot xoainon Gemini 18M Package)

- Request file: e:\Du An\Web\DichVu\.agents\teamwork\ORIGINAL_REQUEST.md
- Project Scope: e:\Du An\Web\DichVu\.agents\teamwork\PROJECT.md
- Detailed Blueprint: e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_3\handoff.md (Scope 2)
- Working directory: e:\Du An\Web\DichVu\.agents\teamwork\worker_m4\

## Exclusive File Ownership
You exclusively own and may edit ONLY these files:
- `src/services/suppliers/adapters/telegram-bot.adapter.ts`
- `prisma/seed-xoainon.js`
- `scripts/update-gemini-product.js`
- `tests/services/suppliers/supplier-adapter.test.ts`

## Implementation Instructions (R4)
Requirement: Sửa chức năng mua gói Gemini 18 tháng trên Telegram Bot xoainon.
Survey found that `@shopxoainon_bot` updated the product code for Gemini 18M from `#51` to `#70` (price 21.800đ, stock 56). Callback `product:view:51` is rejected with `400: DATA_INVALID`, while `product:view:70` succeeds.

1. `src/services/suppliers/adapters/telegram-bot.adapter.ts`:
   - Update `XOAINON_KNOWN_PRODUCTS`:
     - Add/update key `"70"`:
       `name: "Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ"`, `price: 21800`, `inStock: 56`.
     - Keep backward-compatibility alias for `"51"` pointing to `"70"` or returning `#70` info.
2. Database Update:
   - Run a migration script or Prisma update for product `gemini-advanced-18-thang` in table `SupplierProductMapping`:
     `supplierProductCode = "70"`, `supplierPrice = 21800`, `supplierStock = 56`.
3. Update Seed & Utility Scripts:
   - Update `prisma/seed-xoainon.js` and `scripts/update-gemini-product.js` to reference code `"70"` and price `21800`.
4. Update Test Suite:
   - Update `tests/services/suppliers/supplier-adapter.test.ts` (around line 537) to assert product code `"70"` and price `21800`.
5. Verification:
   - Run `npx vitest run tests/services/suppliers/supplier-adapter.test.ts`
   - Run full test suite `npm test`
   - Run live GramJS verification check with `@shopxoainon_bot` to confirm `product:view:70` button and `buyqty:70:1` can be reached.
   - Write handoff report to `e:\Du An\Web\DichVu\.agents\teamwork\worker_m4\handoff.md`
   - Notify orchestrator via `send_message`.

> DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## 2026-11-02T07:44:28Z
You are Worker M4 for project e:\Du An\Web\DichVu.
Your working directory is e:\Du An\Web\DichVu\.agents\teamwork\worker_m4\
Read your task description in e:\Du An\Web\DichVu\.agents\teamwork\worker_m4\DISPATCH.md
Read the original request file: e:\Du An\Web\DichVu\.agents\teamwork\ORIGINAL_REQUEST.md
Read the scope document: e:\Du An\Web\DichVu\.agents\teamwork\PROJECT.md
Read the Explorer report: e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_3\handoff.md (Scope 2)

Fix Telegram bot xoainon Gemini 18-month package:
- Update `src/services/suppliers/adapters/telegram-bot.adapter.ts` with code `"70"` (price 21.800đ, stock 56) and alias for `"51"`.
- Update database `SupplierProductMapping` for `gemini-advanced-18-thang` to code `"70"` and price 21.800đ.
- Update `prisma/seed-xoainon.js` and `scripts/update-gemini-product.js`.
- Update `tests/services/suppliers/supplier-adapter.test.ts`.
- Verify with live Telegram bot inspection script and test suite.
Write your handoff report to `e:\Du An\Web\DichVu\.agents\teamwork\worker_m4\handoff.md` and notify me via send_message.

