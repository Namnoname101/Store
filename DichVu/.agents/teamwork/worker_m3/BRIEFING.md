# BRIEFING — 2026-11-02T08:04:00Z

## Mission
Implement warehouse inventory prioritization for ALL items: internal warehouse ProductItem keys are prioritized before external dropship APIs.

## 🔒 My Identity
- Archetype: worker
- Roles: implementer, qa, specialist
- Working directory: e:\Du An\Web\DichVu\.agents\teamwork\worker_m3
- Original parent: d97e2d91-7bef-4ec5-915a-9f9eaa9463c1
- Milestone: M3 (Warehouse Inventory Prioritization)

## 🔒 Key Constraints
- Exclusively own and edit:
  - `src/services/order.service.ts`
  - `src/services/inventory.service.ts`
  - `src/services/upstream-fulfillment.service.ts`
  - `src/services/payment.service.ts`
  - `src/services/wallet.service.ts`
  - `tests/services/warehouse-prioritization.test.ts`
- DO NOT CHEAT: Genuine implementation, no hardcoded test results, no dummy facade.
- Run `npm test` and `npx tsc --noEmit` to verify.

## Current Parent
- Conversation ID: d97e2d91-7bef-4ec5-915a-9f9eaa9463c1
- Updated: 2026-11-02T08:04:00Z

## Task Summary
- **What to build**: Warehouse inventory prioritization logic across order creation, inventory stock query, upstream fulfillment, payment/wallet confirmation, and unit/integration tests in tests/services/warehouse-prioritization.test.ts.
- **Success criteria**:
  - `order.service.ts`: Reserve available `ProductItem` warehouse keys first regardless of `fulfillmentType`.
  - `inventory.service.ts`: For `API_DROPSHIP`, return `availableWarehouseCount + supplierStock` (or `availableWarehouseCount` if supplier is down/inactive).
  - `upstream-fulfillment.service.ts`: Prioritize and consume available internal warehouse stock before calling external suppliers.
  - `payment.service.ts` & `wallet.service.ts`: Commit reserved items, only call upstream fulfillment if needed.
  - Test suite passes proving warehouse priority and fallback scenarios.
- **Interface contracts**: PROJECT.md § Warehouse Inventory Prioritization (M3)
- **Code layout**: PROJECT.md § Code Layout

## Key Decisions Made
- `order.service.ts`: Check `ProductItem.count` for `AVAILABLE` status for all product types during `createOrder`. Reserve `min(quantity, availCount)`. For `LOCAL_STOCK`, if insufficient and manual fulfillment allowed, reserve available and mark PENDING_MANUAL; if not allowed, throw error. For `API_DROPSHIP`, reserve available warehouse items and leave remaining for upstream dropship.
- `inventory.service.ts`: In `getAvailableStockCount`, always count available warehouse stock; for `API_DROPSHIP` return `localWarehouseStock + supplierStock` (or `localWarehouseStock` if supplier inactive/unmapped).
- `upstream-fulfillment.service.ts`: In `fulfillOrderViaUpstream`, calculate needed quantity after existing order fulfillments, consume available warehouse items first by marking `SOLD` and linking to order; only call external supplier if remaining needed > 0; if completely fulfilled from warehouse, set upstreamStatus to COMPLETED without calling supplier; decrement supplierStock only by amount ordered from supplier.
- `payment.service.ts` & `wallet.service.ts`: Always commit reserved items via `commitReservedItemsToSold(order.id)`. Only call `fulfillOrderViaUpstream` if any dropship items have unfulfilled quantities remaining. If all fulfilled, mark order upstreamStatus `COMPLETED`.
- `tests/services/warehouse-prioritization.test.ts`: Created comprehensive 8-test suite testing stock counting, reservation, complete warehouse priority (Scenario A), partial warehouse fallback (Scenario B), empty warehouse (Scenario B2), late warehouse arrival (Scenario C), and 1-click wallet checkout (Scenario D).

## Artifact Index
- DISPATCH.md — Task assignment and instructions
- handoff.md — Final handoff report to orchestrator

## Change Tracker
- **Files modified**:
  - `src/services/inventory.service.ts`: Always count local warehouse stock in getAvailableStockCount
  - `src/services/order.service.ts`: Prioritize warehouse stock reservation for all items during createOrder
  - `src/services/upstream-fulfillment.service.ts`: Prioritize and consume available warehouse stock before calling external suppliers
  - `src/services/payment.service.ts`: Only invoke upstream fulfillment if items remain unfulfilled after warehouse commitment
  - `src/services/wallet.service.ts`: Always commit reserved items and only invoke upstream fulfillment if unfulfilled items remain
  - `tests/services/warehouse-prioritization.test.ts`: 8 unit/integration tests verifying all acceptance criteria
- **Build status**: `npx tsc --noEmit` passed with 0 errors; Vitest 8/8 tests in `tests/services/warehouse-prioritization.test.ts` passed; 66/66 tests in related service suites passed
- **Pending issues**: None

## Quality Status
- **Build/test result**: Pass (0 type errors, 100% test pass on target suites)
- **Lint status**: Clean
- **Tests added/modified**: tests/services/warehouse-prioritization.test.ts (8 tests added)

## Loaded Skills
- None
