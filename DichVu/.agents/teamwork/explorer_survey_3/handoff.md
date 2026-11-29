# Survey Report: Warehouse Inventory Prioritization (R3) & Telegram Bot xoainon Gemini 18M (R4)

**Survey Explorer**: Explorer Survey 3  
**Date**: 2026-11-02  
**Target Project**: `e:\Du An\Web\DichVu`  

---

## 1. Observation

### Scope 1: Warehouse / Inventory Prioritization (R3)

#### A. Database Schema Locations (`prisma/schema.prisma`)
1. **`Product` Model** (`prisma/schema.prisma:50-70`):
   - `type`: `LICENSE_KEY`, `ACCOUNT`, `COURSE_LINK`
   - `fulfillmentType`: `LOCAL_STOCK` (default) vs `API_DROPSHIP`
   - `supplierMapping`: 1-to-1 relation with `SupplierProductMapping`
   - `items`: 1-to-many relation with `ProductItem`
2. **`ProductItem` Model** (`prisma/schema.prisma:72-83`):
   - Stores raw secret payloads (license keys, credentials `email|password`, activation links):
     ```prisma
     model ProductItem {
       id            String      @id @default(uuid())
       productId     String
       product       Product     @relation(fields: [productId], references: [id], onDelete: Cascade)
       secretContent String      // Key, credentials (email|pass), or link
       status        String      @default("AVAILABLE") // AVAILABLE, RESERVED, SOLD
       orderId       String?
       order         Order?      @relation(fields: [orderId], references: [id])
       reservedUntil DateTime?
       createdAt     DateTime    @default(now())
       updatedAt     DateTime    @updatedAt
     }
     ```
3. **`SupplierProductMapping` Model** (`prisma/schema.prisma:174-190`):
   - Holds supplier codes, remote product code, supplier price, and supplier stock.

#### B. Inventory Import Mechanism
- `src/services/bulk-import.service.ts:27-60`: `importKeysForProduct(productId, rawText)` inserts keys into `ProductItem` with `status: ItemStatus.AVAILABLE`.
- Route `src/app/api/admin/inventory/import/route.ts:4-53` handles admin batch imports.

#### C. Order Creation & Stock Reservation Flaw
- In `src/services/order.service.ts:267-294`:
  ```typescript
  // Reserve stock only for LOCAL_STOCK items in the order
  for (const item of data.items) {
    const product = productMap.get(item.productId)!;
    if (product.fulfillmentType === FulfillmentType.LOCAL_STOCK) {
      try {
        await reserveItemsForOrder(item.productId, item.quantity, createdOrder.id, QR_EXPIRY_MINUTES, tx);
      } catch (stockError) {
        ...
      }
    }
  }
  ```
  **Direct Observation**: If a product has `fulfillmentType === FulfillmentType.API_DROPSHIP`, the system completely ignores `ProductItem`. Even if an administrator has imported 50 available keys into `ProductItem`, 0 keys are reserved.

#### D. Stock Count Calculation Flaw
- In `src/services/inventory.service.ts:203-240`:
  ```typescript
  export async function getAvailableStockCount(productId: string): Promise<number> {
    ...
    if (product.fulfillmentType === FulfillmentType.API_DROPSHIP) {
      if (!product.supplierMapping || !product.supplierMapping.supplier?.isActive) {
        return 0;
      }
      return Math.max(0, product.supplierMapping.supplierStock);
    }

    return await prisma.productItem.count({
      where: { productId, status: ItemStatus.AVAILABLE },
    });
  }
  ```
  **Direct Observation**: For any dropship product, available stock is read strictly from `supplierMapping.supplierStock`. Internal warehouse keys (`ProductItem` with status `AVAILABLE`) are completely hidden and omitted from stock counts.

#### E. Payment Confirmation & Upstream Fulfillment Bypass Flaw
- In `src/services/payment.service.ts:522-544`, `src/services/wallet.service.ts:110-132`, `src/app/api/admin/orders/[orderId]/manual-confirm/route.ts:133-143`, and `src/services/admin-reconciliation.service.ts:200-210`:
  - They check if any item is `API_DROPSHIP`. If yes, they invoke `fulfillOrderViaUpstream(order.id)`.
- In `src/services/upstream-fulfillment.service.ts:148-268`:
  - `alreadyFulfilledCount` is queried from `ProductItem` (which is 0 because no reservation was made).
  - It immediately loops through external suppliers and invokes `adapter.buyProduct(...)`.
  - External dealer balance is deducted and external API called, even when valid keys already exist in the internal `ProductItem` warehouse!

---

### Scope 2: Telegram Bot xoainon Gemini 18M (R4)

#### A. Live Bot Inspection Evidence
We connected live to Telegram via GramJS using the project session (`tele-session.json`) and interacted with `@shopxoainon_bot`:
1. Sent `/buy` command to `@shopxoainon_bot`.
2. The bot returned its live interactive menu (Message ID `29877`):
   - Button text: `[📦 Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ • 21.800đ • SL 56]`
   - Inline callback data: `"product:view:70"`
3. Verbatim error when clicking `product:view:51` (the code currently configured in the repo):
   ```
   Click 51 error: 400: DATA_INVALID (caused by messages.GetBotCallbackAnswer)
   ```
   The bot rejected the callback because product ID `51` is obsolete and no longer exists on `@shopxoainon_bot`.
4. Result when clicking `product:view:70`:
   - Callback answered successfully (`CONSTRUCTOR_ID: 911761060`, `messages.BotCallbackAnswer`).
   - The bot displayed the full product view message:
     ```text
     🛍️ THÔNG TIN SẢN PHẨM
     ━━━━━━━━━━━━━━━━
     📦 Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ
     💾 Dung lượng: 5TB lưu trữ Google Drive tốc độ cao
     🤖 Trí tuệ nhân tạo: Sử dụng Gemini Pro (Gemini Advanced) trọn vẹn 18 tháng
     🆔 Mã SP: #70
     💵 Giá bán: 21.800đ ≈ 0.839 USDT
     📦 Tồn kho: 56
     💰 Số dư ví: 14.145đ
     ━━━━━━━━━━━━━━━━
     Buttons:
       [1] -> callback_data: "buyqty:70:1"
       [2] -> callback_data: "buyqty:70:2"
       [3] -> callback_data: "buyqty:70:3"
       [5] -> callback_data: "buyqty:70:5"
     ```

#### B. Repository Code & Data Mismatch
1. `src/services/suppliers/adapters/telegram-bot.adapter.ts:16-20`:
   ```typescript
   const XOAINON_KNOWN_PRODUCTS: Record<string, { name: string; price: number; inStock: number }> = {
     "51": {
       name: "Gói Gemini Pro & Drive 5TB 18 Tháng Chính chủ",
       price: 13800,
       inStock: 68,
     },
     ...
   ```
2. Database record in `SupplierProductMapping`:
   ```json
   {
     "productId": "abe2cc4e-7d56-4322-8112-65ca78f98a66",
     "supplierProductCode": "51",
     "supplierPrice": 13800,
     "supplierStock": 68
   }
   ```
3. `prisma/seed-xoainon.js:106-125` & `scripts/update-gemini-product.js:63-66`:
   Both hardcode `supplierProductCode: "51"` and outdated `supplierPrice: 14800`.
4. `tests/services/suppliers/supplier-adapter.test.ts:537-544`:
   Test expects product code `"51"` and price `13800`.
5. Userbot balance on `@shopxoainon_bot`:
   Current balance is `14.145đ`, while the new price is `21.800đ`.

---

## 2. Logic Chain

### For R3 (Warehouse Prioritization)
1. **Premise**: Customers can purchase items that have a supplier mapping (`API_DROPSHIP`), but the owner may also have internal keys in stock (`ProductItem` with `status: AVAILABLE`).
2. **Current Breakdown**:
   - Order creation (`order.service.ts`) explicitly checks `if (product.fulfillmentType === FulfillmentType.LOCAL_STOCK)`. Dropship items are bypassed.
   - Payment fulfillment (`payment.service.ts`, `upstream-fulfillment.service.ts`) immediately calls `adapter.buyProduct(...)` for all `API_DROPSHIP` items.
3. **Impact**:
   - If 10 keys are in `ProductItem`, and a customer buys 1, the system does not use the internal warehouse. It buys a new key from the external supplier, spending store funds needlessly.
   - If the supplier is down or out of stock, the order fails even though keys are waiting in the internal warehouse.
4. **Resolution Logic**:
   - During order placement, check `ProductItem` availability for **all** product types. If available, reserve them first.
   - During fulfillment (`fulfillOrderViaUpstream`), before invoking external APIs, check `ProductItem` again for any `AVAILABLE` keys for that product. If available, allocate and mark `SOLD`.
   - Only call the external supplier API for the remaining unfulfilled balance (`needed = quantity - localFulfilled`). If all items were fulfilled from warehouse, mark `UpstreamStatus.COMPLETED` without calling external APIs.

### For R4 (Telegram Bot xoainon Gemini 18M)
1. **Premise**: Ordering Gemini 18M via `@shopxoainon_bot` fails.
2. **Observed Fact**: `@shopxoainon_bot` updated its product catalog. The Gemini 18M package was reassigned from ID `51` to ID `70`.
3. **Causal Link**:
   - When the bot adapter receives an order, it calls `msg.click({ data: Buffer.from("product:view:51") })`.
   - The bot rejects this with Telegram RPC error `400: DATA_INVALID`.
   - Subsequent clicks on `buyqty:51:1` and `pay:wallet:51:1` fail to find buttons.
   - The fulfillment loop fails to receive secret links.
4. **Resolution Logic**:
   - Update `supplierProductCode` to `"70"` in `SupplierProductMapping`, `XOAINON_KNOWN_PRODUCTS`, seed files, and tests.
   - Update `supplierPrice` to `21.800đ`.
   - Note the userbot wallet balance (`14.145đ`) on `@shopxoainon_bot` and ensure the existing fallback to `NGHIENTRICK_TELE` works gracefully.

---

## 3. Caveats

1. **Telegram Userbot Session**: Interacting with `@shopxoainon_bot` requires a valid GramJS session string in `tele-session.json`. In test environments where live credentials are not provided, unit tests mock this with static dictionaries (`XOAINON_KNOWN_PRODUCTS`).
2. **Xoai Non Wallet Balance**: Currently, the Telegram user account has `14.145đ`. Because product 70 costs `21.800đ`, live automated purchases on `@shopxoainon_bot` will report insufficient balance until the store owner deposits at least 10.000đ into `@shopxoainon_bot`, OR until requests fall back to `NGHIENTRICK_TELE` (product `19`, price `14.567đ`).
3. **Retail Pricing vs Supplier Price**: In our database, the product `gemini-advanced-18-thang` is priced at `59.999đ`. With supplier cost at `21.800đ`, margin is ~`38.199đ` (~63% profit margin), so the retail price remains profitable.

---

## 4. Conclusion

### Actionable Plan for R3 (Warehouse Prioritization)
1. **`src/services/order.service.ts`** (`createOrder`):
   - Remove the `product.fulfillmentType === FulfillmentType.LOCAL_STOCK` restriction on reservation.
   - For any item, check available stock in `ProductItem`:
     ```typescript
     const availCount = await tx.productItem.count({
       where: { productId: item.productId, status: ItemStatus.AVAILABLE },
     });
     if (availCount > 0) {
       const reserveQty = Math.min(item.quantity, availCount);
       await reserveItemsForOrder(item.productId, reserveQty, createdOrder.id, QR_EXPIRY_MINUTES, tx);
     }
     ```
2. **`src/services/inventory.service.ts`** (`getAvailableStockCount`):
   - Count available internal warehouse keys for all products.
   - For `API_DROPSHIP`, return `localWarehouseStock + supplierStock` (or if supplier is down/inactive, still return `localWarehouseStock`).
3. **`src/services/upstream-fulfillment.service.ts`** (`fulfillOrderViaUpstream`):
   - Before calling `adapter.buyProduct`, inspect `ProductItem` for any unreserved `AVAILABLE` items:
     - If available, immediately update them to `SOLD` and link to `order.id`.
     - Deduct from `quantityNeeded`.
   - If `quantityNeeded === 0`, complete the order immediately without contacting the external supplier.
   - If `quantityNeeded > 0`, call the external supplier only for the remaining quantity.
4. **`src/services/payment.service.ts` & `src/services/wallet.service.ts`**:
   - Always commit reserved items via `commitReservedItemsToSold(order.id)`.
   - Only call `fulfillOrderViaUpstream` if `unfulfilledCount > 0`.

### Actionable Plan for R4 (Telegram Bot xoainon Gemini 18M)
1. **`src/services/suppliers/adapters/telegram-bot.adapter.ts`**:
   - Update `XOAINON_KNOWN_PRODUCTS`:
     - Change key from `"51"` to `"70"`:
       ```typescript
       "70": {
         name: "Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ",
         price: 21800,
         inStock: 56,
       },
       ```
     - Add backward-compatibility alias for `"51"` pointing to `"70"`.
2. **Database & Seed Scripts**:
   - Run database update for `gemini-advanced-18-thang` in `SupplierProductMapping`:
     `supplierProductCode = "70"`, `supplierPrice = 21800`, `supplierStock = 56`.
   - Update `prisma/seed-xoainon.js` and `scripts/update-gemini-product.js`.
3. **Test Suite**:
   - Update `tests/services/suppliers/supplier-adapter.test.ts:537-544` to test product code `"70"` and price `21800`.

---

## 5. Verification Method

### How to Verify R3 Independently
1. **Unit & Integration Tests**:
   - Run: `npx vitest run tests/services/upstream-fulfillment.service.test.ts`
   - Create a test scenario:
     - Scenario A: Product is marked `API_DROPSHIP` with an active mock supplier. 1 key is seeded into `ProductItem` with `status: AVAILABLE`. Customer orders 1 key. Verify: Key is allocated from `ProductItem`, external supplier `buyProduct` is NOT called.
     - Scenario B: Customer orders 2 keys. 1 key is in `ProductItem`. Verify: 1 key allocated from `ProductItem`, exactly 1 key ordered from mock supplier.
     - Scenario C: 0 keys in `ProductItem`. Verify: 2 keys ordered from mock supplier.
2. **Cart & Stock Tests**:
   - Run: `npx vitest run tests/services/fulfillment-comprehensive-qa.test.ts`

### How to Verify R4 Independently
1. **Unit Test**:
   - Run: `npx vitest run tests/services/suppliers/supplier-adapter.test.ts`
   - Verifies `fetchProductInfo` for `@shopxoainon_bot` with code `"70"` returns name `"Gói Jio Gemini Pro & Drive 5TB 18 thg chính chủ"`, price `21800`, and stock > 0.
2. **Live Bot Verification**:
   - Run the Telegram client script querying `@shopxoainon_bot`:
     Clicking `product:view:70` must return `messages.BotCallbackAnswer` and display quantity buttons (`buyqty:70:1`).
