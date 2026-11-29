# Task Assignment: Worker M3 (Warehouse Inventory Prioritization)

- Request file: e:\Du An\Web\DichVu\.agents\teamwork\ORIGINAL_REQUEST.md
- Project Scope: e:\Du An\Web\DichVu\.agents\teamwork\PROJECT.md
- Detailed Blueprint: e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_3\handoff.md (Sections 1, 2, 4)
- Working directory: e:\Du An\Web\DichVu\.agents\teamwork\worker_m3\

## Exclusive File Ownership
You exclusively own and may edit ONLY these files:
- `src/services/order.service.ts`
- `src/services/inventory.service.ts`
- `src/services/upstream-fulfillment.service.ts`
- `src/services/payment.service.ts`
- `src/services/wallet.service.ts`
- `tests/services/warehouse-prioritization.test.ts` (test suite to prove implementation)

## Implementation Instructions (R3)
Requirement: For ALL items in the system, if the internal warehouse (`ProductItem` with `status: AVAILABLE`) has available stock/keys, customer orders MUST prioritize reserving and fulfilling from the internal warehouse first! Only if internal stock is insufficient or 0, fallback to calling upstream dropship APIs.

1. `src/services/order.service.ts`:
   - During `createOrder`: Check available stock in `ProductItem` regardless of `product.fulfillmentType`.
   - If `availableCount > 0`, reserve `min(quantity, availableCount)` via `reserveItemsForOrder`.
2. `src/services/inventory.service.ts`:
   - In `getAvailableStockCount`: Always count `ProductItem` with `status: AVAILABLE`. For `API_DROPSHIP` products, return `availableLocalWarehouseStock + supplierStock` (or if supplier is down/inactive, return `availableLocalWarehouseStock`).
3. `src/services/upstream-fulfillment.service.ts`:
   - In `fulfillOrderViaUpstream`: Before calling external supplier APIs (`adapter.buyProduct`), check `ProductItem` for any unreserved `AVAILABLE` items for this product.
   - If available, update them to `SOLD`, link to order, and deduct from needed quantity.
   - Only call external supplier API for remaining unfulfilled quantity (`needed = quantity - localFulfilled`).
   - If all needed items were fulfilled from internal warehouse, mark upstream status `COMPLETED` immediately without calling external supplier.
4. `src/services/payment.service.ts` & `src/services/wallet.service.ts`:
   - Ensure reserved items are committed to `SOLD` via `commitReservedItemsToSold(order.id)`.
   - Only invoke `fulfillOrderViaUpstream` if there are still unfulfilled items after committing warehouse stock.
5. Create Comprehensive Automated Tests:
   - Create `tests/services/warehouse-prioritization.test.ts` covering both scenarios required by acceptance criteria:
     - Scenario A: When warehouse has available keys -> automatically deducts and fulfills from warehouse first, does NOT call external supplier.
     - Scenario B: When warehouse is empty or has partial keys -> fulfills available from warehouse, then calls upstream dropship for remainder.
6. Verification:
   - Run `npx vitest run tests/services/warehouse-prioritization.test.ts`
   - Run full test suite `npm test`
   - Write handoff report to `e:\Du An\Web\DichVu\.agents\teamwork\worker_m3\handoff.md`
   - Notify orchestrator via `send_message`.

> DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## 2026-11-02T07:44:20Z
You are Worker M3 for project e:\Du An\Web\DichVu.
Your working directory is e:\Du An\Web\DichVu\.agents\teamwork\worker_m3\
Read your task description in e:\Du An\Web\DichVu\.agents\teamwork\worker_m3\DISPATCH.md
Read the original request file: e:\Du An\Web\DichVu\.agents\teamwork\ORIGINAL_REQUEST.md
Read the scope document: e:\Du An\Web\DichVu\.agents\teamwork\PROJECT.md
Read the Explorer report: e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_3\handoff.md

Implement warehouse inventory prioritization for ALL items:
- Update `src/services/order.service.ts` to reserve available `ProductItem` warehouse keys first.
- Update `src/services/inventory.service.ts` to count available warehouse stock.
- Update `src/services/upstream-fulfillment.service.ts` to consume available internal warehouse stock before calling external suppliers.
- Update `src/services/payment.service.ts` and `src/services/wallet.service.ts`.
- Write unit/integration tests in `tests/services/warehouse-prioritization.test.ts` to prove both scenarios (warehouse stock priority, and empty/partial warehouse fallback).
Run `npm test` and `npx tsc --noEmit` to verify.
Write your handoff report to `e:\Du An\Web\DichVu\.agents\teamwork\worker_m3\handoff.md` and notify me via send_message.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.
