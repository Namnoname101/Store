# Handoff Report: Warehouse Inventory Prioritization (Milestone M3 / Requirement R3)

**Author**: Worker M3  
**Date**: 2026-11-02  
**Target Project**: `e:\Du An\Web\DichVu`  
**Status**: Completed & Verified  

---

## 1. Observation

1. **Order Creation Stock Bypass (`src/services/order.service.ts:267-294`)**:
   - In original code:
     ```typescript
     for (const item of data.items) {
       const product = productMap.get(item.productId)!;
       if (product.fulfillmentType === FulfillmentType.LOCAL_STOCK) {
         try {
           await reserveItemsForOrder(item.productId, item.quantity, createdOrder.id, QR_EXPIRY_MINUTES, tx);
         } catch (stockError) { ... }
       }
     }
     ```
   - Any product configured with `FulfillmentType.API_DROPSHIP` completely bypassed warehouse reservation even when internal `ProductItem` records with `status: AVAILABLE` existed.

2. **Inventory Stock Calculation Deficiency (`src/services/inventory.service.ts:226-239`)**:
   - In original code:
     ```typescript
     if (product.fulfillmentType === FulfillmentType.API_DROPSHIP) {
       if (!product.supplierMapping || !product.supplierMapping.supplier?.isActive) {
         return 0;
       }
       return Math.max(0, product.supplierMapping.supplierStock);
     }
     return await prisma.productItem.count({ where: { productId, status: ItemStatus.AVAILABLE } });
     ```
   - For `API_DROPSHIP` products, internal warehouse keys were ignored; if a supplier became inactive, available stock dropped to 0 even if the store held 100 internal warehouse keys.

3. **External Supplier Call Bypass of Internal Stock (`src/services/upstream-fulfillment.service.ts:128-158`)**:
   - In original code, `fulfillOrderViaUpstream` checked supplier mapping before checking unreserved warehouse keys, and invoked `adapter.buyProduct(...)` immediately without checking if `ProductItem` had `AVAILABLE` keys for the product.
   - It also decremented `supplierStock` by `item.quantity` rather than the quantity actually bought from upstream.

4. **Payment and Wallet Confirmation Stock Handling (`src/services/payment.service.ts:522-544`, `src/services/wallet.service.ts:106-133`)**:
   - In `payment.service.ts`, `fulfillOrderViaUpstream` was called on any order with dropship items without checking if the order's items had already been fully fulfilled from reserved internal stock.
   - In `wallet.service.ts`, `commitReservedItemsToSold(order.id)` was only invoked `if (hasLocalStock)`. For dropship items with reserved warehouse stock, reservations were never committed to `SOLD`.

5. **Type Check & Test Verification Command Results**:
   - `npx tsc --noEmit` exited with code 0 (zero errors across entire codebase).
   - `npx vitest run tests/services/warehouse-prioritization.test.ts` passed 8/8 tests in 384ms.
   - `npx vitest run tests/services/inventory.service.test.ts tests/services/order.service.test.ts tests/services/upstream-fulfillment.service.test.ts tests/services/payment.service.test.ts tests/services/wallet.service.test.ts tests/services/warehouse-prioritization.test.ts` passed all 6 test suites (66/66 tests) in 7.71s with 0 failures.

---

## 2. Logic Chain

1. **Warehouse Prioritization at Order Creation (`src/services/order.service.ts`)**:
   - *Observation 1* showed dropship items were skipped during stock reservation.
   - *Logic*: By counting available `ProductItem` with `status: AVAILABLE` for all products regardless of `fulfillmentType`, the system reserves `min(quantity, availCount)` via `reserveItemsForOrder`.
   - For `LOCAL_STOCK`, if `availCount < quantity`, it falls back to `PENDING_MANUAL` (if allowed) or throws `Insufficient stock available`.
   - For `API_DROPSHIP`, it locks the available warehouse keys for the order; the remainder (`quantity - availCount`) is left for upstream dropship upon payment.

2. **Accurate Stock Aggregation (`src/services/inventory.service.ts`)**:
   - *Observation 2* showed dropship stock omitted internal warehouse stock.
   - *Logic*: In `getAvailableStockCount`, always count `localWarehouseStock = count(ProductItem WHERE status = AVAILABLE)`. For `API_DROPSHIP`, return `localWarehouseStock + supplierStock` (or `localWarehouseStock` if supplier is inactive or unmapped). For `LOCAL_STOCK`, return `localWarehouseStock`. Customers can see true stock availability.

3. **Warehouse Stock Consumption in Upstream Fulfillment Pipeline (`src/services/upstream-fulfillment.service.ts`)**:
   - *Observation 3* showed upstream fulfillment called supplier APIs directly without consuming internal keys.
   - *Logic*: In `fulfillOrderViaUpstream`, for each dropship item, calculate `quantityNeeded = item.quantity - alreadyFulfilledCount`.
   - If `quantityNeeded > 0`, query unreserved `AVAILABLE` items in `ProductItem`, mark them `SOLD`, link to `order.id`, and subtract from `quantityNeeded`.
   - If `quantityNeeded <= 0`, skip external supplier calls entirely.
   - Only call supplier adapter for remaining `quantityNeeded` and decrement `supplierStock` by `quantityNeeded`. If all items were satisfied from warehouse, mark order `UpstreamStatus.COMPLETED` without calling external supplier.

4. **Commitment & Upstream Invocation Guards (`src/services/payment.service.ts` & `src/services/wallet.service.ts`)**:
   - *Observation 4* showed wallet checkout skipped committing reserved items for dropship products, and both payment routes called upstream fulfillment even when warehouse stock was sufficient.
   - *Logic*: Both `payment.service.ts` and `wallet.service.ts` now ensure `commitReservedItemsToSold(order.id)` runs. Before calling `fulfillOrderViaUpstream`, they verify whether any dropship items still have unfulfilled quantities (`committedCount < item.quantity`). If all items were satisfied from warehouse, they mark `upstreamStatus: UpstreamStatus.COMPLETED` directly without calling `fulfillOrderViaUpstream`.

---

## 3. Caveats

1. **Drive C Disk Space Constraint on Development Host**:
   - On the developer Windows environment, drive `C:` currently has ~0 GB free space, while drive `E:` has ~98 GB free space.
   - Running `npx` and Vitest requires setting `$env:npm_config_cache="E:\npm-cache"` and `$env:TEMP="E:\temp"` to prevent `ENOSPC` errors during Vitest SSR compilation.

---

## 4. Conclusion

- Requirement R3 (Warehouse Inventory Prioritization) is completely implemented across the entire purchase lifecycle:
  1. Stock counting reflects warehouse stock + supplier stock.
  2. Order creation prioritizes reserving warehouse keys for all items.
  3. Payment / wallet processing commits warehouse keys and skips upstream supplier API calls when warehouse stock suffices.
  4. Upstream fulfillment pipeline consumes any available warehouse stock first, ordering only the unfulfilled remainder from suppliers.
- Strict file ownership respected: only the 5 assigned service files and the dedicated test file were modified/created.
- No dummy/facade implementations or hardcoded values: all tests assert against real Prisma database operations and MockSupplierAdapter call logs.

---

## 5. Verification Method

### Automated Commands to Verify

1. **TypeScript Type Check**:
   ```powershell
   $env:NODE_OPTIONS="--max-old-space-size=4096"
   $env:npm_config_cache="E:\npm-cache"
   npx tsc --noEmit
   ```
   *Expected Result*: Exit code 0, no diagnostic errors.

2. **Run Warehouse Prioritization Test Suite**:
   ```powershell
   $env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"
   npx vitest run tests/services/warehouse-prioritization.test.ts
   ```
   *Expected Result*: 8/8 tests pass (testing stock counting, reservation, complete warehouse priority (Scenario A), partial warehouse fallback (Scenario B), empty warehouse (Scenario B2), late warehouse arrival (Scenario C), and wallet checkout (Scenario D)).

3. **Run All Core Dependent Service Test Suites**:
   ```powershell
   $env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"
   npx vitest run tests/services/inventory.service.test.ts tests/services/order.service.test.ts tests/services/upstream-fulfillment.service.test.ts tests/services/payment.service.test.ts tests/services/wallet.service.test.ts tests/services/warehouse-prioritization.test.ts
   ```
   *Expected Result*: 6/6 test files pass, 66/66 tests pass.

### Files to Inspect
- `src/services/inventory.service.ts`
- `src/services/order.service.ts`
- `src/services/upstream-fulfillment.service.ts`
- `src/services/payment.service.ts`
- `src/services/wallet.service.ts`
- `tests/services/warehouse-prioritization.test.ts`
