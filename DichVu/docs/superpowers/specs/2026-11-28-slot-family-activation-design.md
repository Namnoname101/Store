# Slot Family White-Label Activation & Tracking Design

**Date:** 2026-11-28
**Status:** Draft for User Review
**Scope:** End-to-end white-label activation, upstream proxy/sync, manual admin fallback, and 3-step tracking UI for Google Family Slot products (primary target: `gemini-pro-5tb-1-nam-slot-chinh-chu`).

---

## 1. Problem & Intent

Observed from production orders (`ORD466880` on KhoDEE and `ODMX0I4R9Z848Z` on KhoMMO):

1. **Upstream delivery contract mismatch:**
   - KhoMMO Partner API returns `deliveryContent` as a string array (`["Vào link rồi nhập Mail cần nâng nhé : https://key.accvip.win/gem3/..."]`), whereas `KhoMmoAdapter` pushes `orderData.deliveryContent` directly as a single element, breaking Prisma string persistence.
   - Canboso Buyer API (`DKEY_API`) requires an `Idempotency-Key` header (8–128 chars) and snake_case `customer_email` for `slot` products; `CanbosoAdapter` currently omits `Idempotency-Key` and sends camelCase `customerEmail`.
2. **Customer handover & white-label gap:**
   - The reference Slot Family experience (`key.accvip.win`) lets the customer submit their Gmail after purchase, watch a 3-step progress timeline (**Đã nhận email** → **Đang thêm email vào gói** → **Đã thêm vào gói**), inspect subscription dates & warranty (**Ngày kích hoạt**, **Hết hạn**, **Còn lại X ngày**, **Bảo hành đến**), and follow Google Family invite instructions (`g.co/yourfamily`, Vietnam IP / payment profile note).
   - Currently, `SecretDisplay.tsx` and `OrdersManagerClient.tsx` lump `gemini-pro-5tb-1-nam-slot-chinh-chu` (Family Slot, 3-month warranty, no password required) into the legacy KBH password-upgrade flow (`GeminiProUpgradeCelebrationHub` + `"đổi lại mật khẩu Gmail"`), hiding activation links and showing incorrect guidance.

### Goals & Success Criteria
- Customer checks out fast without extra pre-checkout friction, then enters/confirms their Gmail directly on `/order-success/[orderCode]`.
- 100% white-label: external redeem domains (`accvip.win`, supplier names, raw redeem URLs) are **never** exposed in customer UI, JSON responses, `ProfileClient`, or `.txt` downloads.
- Seamless dual execution:
  - **Auto mode:** When KhoMMO returns a redeem URL, our backend submits the customer's Gmail to that URL and polls its status in the background until `ADDED`, automatically completing the order.
  - **Manual mode:** When upstream is unavailable or Admin processes manually, the customer still enters their Gmail on the same UI, Admin receives a Telegram alert and advances the 3-step state from `/admin/orders` with 1 click.
- Full support for `quantity >= 1` slots per order, plus wrong-email editing by Admin.

---

## 2. Data Model (`prisma/schema.prisma`)

Add a dedicated `SlotActivation` model linked to `Order`:

```prisma
model SlotActivation {
  id                   String    @id @default(uuid())
  orderId              String
  order                Order     @relation(fields: [orderId], references: [id], onDelete: Cascade)
  slotIndex            Int       @default(1) // 1-based slot number within the order
  productId            String
  productSlug          String
  productTitle         String
  targetEmail          String?   // Trimmed lowercase Gmail submitted by customer or updated by Admin
  stage                String    @default("AWAITING_EMAIL") // AWAITING_EMAIL | RECEIVED | PROCESSING | ADDED
  upstreamRedeemUrl    String?   // Server-only upstream redeem link; NEVER exposed to customer APIs
  upstreamOrderNo      String?   // Server-only upstream order reference
  upstreamSupplierCode String?   // e.g. KHOMMO_API | DKEY_API | MANUAL
  durationDays         Int       @default(365)
  warrantyDays         Int       @default(90)
  receivedAt           DateTime?
  processingAt         DateTime?
  activatedAt          DateTime?
  expiresAt            DateTime?
  warrantyUntil        DateTime?
  lastSyncedAt         DateTime?
  lastError            String?   // Internal diagnostic error for Admin only
  createdAt            DateTime  @default(now())
  updatedAt            DateTime  @updatedAt

  @@unique([orderId, slotIndex])
  @@index([orderId])
  @@index([stage])
}
```

Add `slotActivations SlotActivation[]` relation on `Order`.

### Product Classification & Plan Metadata
Create a single source of truth helper in `src/lib/slot-family.ts`:
- `isSlotFamilyProduct(product)`: matches `slug.includes("gemini-pro-5tb-1-nam-slot")` or `slug.includes("-slot-chinh-chu")` (explicitly excluding `up-gemini-pro-5tb-12-thang-chinh-chu-kbh` which is the password-based KBH upgrade).
- `getSlotPlanMeta(product)`: resolves `{ chipLabel, durationDays, warrantyDays }`:
  - `gemini-pro-5tb-1-nam-slot-chinh-chu` → `{ chipLabel: "Gemini Pro 5TB • 12 tháng (BH 3 tháng)", durationDays: 365, warrantyDays: 90 }`.
  - Default fallback for any future `-slot-chinh-chu` product → `{ chipLabel: product.title, durationDays: 365, warrantyDays: 90 }`.

---

## 3. Architecture & Data Flow

### 3.1 Supplier Adapter Fixes
1. **`src/services/suppliers/adapters/khommo.adapter.ts`**:
   - Handle `orderData.deliveryContent` whether `string[]` or `string`: flatten non-empty strings into `deliveredKeys`.
   - When an item contains an `https?://` URL (e.g., `"Vào link rồi nhập Mail cần nâng nhé : https://..."`), preserve a clean extracted URL helper so fulfillment can extract the exact redeem URL reliably.
   - Keep the existing deterministic `Idempotency-Key` header.
2. **`src/services/suppliers/adapters/canboso.adapter.ts`**:
   - Add `generateIdempotencyKey(orderCode?: string)` (36-char deterministic UUID format within Canboso's 8–128 char constraint) and send `"Idempotency-Key"` header on `POST /api/v2/telegram-buyer/purchase`.
   - Map `extra.customerEmail` → `body.customer_email` and `extra.slotMonths` → `body.slot_months` matching Canboso Buyer API v2.2.0.

### 3.2 Order Payment & Fulfillment (`src/services/upstream-fulfillment.service.ts`)
When `fulfillOrderViaUpstream(orderId)` processes a `PAID` order containing `isSlotFamilyProduct(item.product)`:
1. **Attempt automated supplier purchase** (KhoMMO primary; skip Canboso if `customer_email` is required before submission and not yet provided, or handle gracefully).
2. **If KhoMMO succeeds and returns redeem URL(s):**
   - Call `initializeSlotActivationsForOrder(order.id, urls, upstreamOrderId, supplierCode)` to create `quantity` `SlotActivation` rows in `stage = "AWAITING_EMAIL"` with `upstreamRedeemUrl` stored **only** in `SlotActivation` (never written into `ProductItem`).
   - Set `Order.upstreamStatus = UpstreamStatus.PENDING_MANUAL`, `upstreamOrderId`, `upstreamError = null`, and `reconciliationNote = "[Slot Family]: Đã sẵn sàng slot, chờ khách nhập Gmail kích hoạt"`.
   - Do **not** mark `Order.upstreamStatus = COMPLETED` yet (the order completes once the slot reaches `ADDED`).
3. **If automated supplier fails (balance 0đ or API error):**
   - Still call `initializeSlotActivationsForOrder(order.id)` with `upstreamRedeemUrl = null`, `upstreamSupplierCode = "MANUAL"`.
   - Set `Order.upstreamStatus = UpstreamStatus.PENDING_MANUAL`, `upstreamError = null`.
   - Notify Admin via Telegram (`notifyPendingManualUpgrade`, plus `notifyInsufficientSupplierBalance` when balance issue).
4. **Backward compatibility for existing paid orders:**
   - If a paid Slot Family order has `deliveredItems.length > 0` and `0` `SlotActivation` rows (such as historical `ORD466880` / `ORD602866`), `SecretDisplay` preserves/renders the completed state cleanly without breaking historical records.
   - If a paid Slot Family order has `0` `deliveredItems` and `0` `SlotActivation` rows, `GET /api/orders/[orderCode]/slot-activation` lazily bootstraps `AWAITING_EMAIL` rows so the customer can immediately submit their Gmail.

### 3.3 Slot Activation Service (`src/services/slot-activation.service.ts`)

#### A. Customer Email Submission (`submitSlotEmail`)
- **Auth:** Requires either logged-in session matching `order.userId`, OR valid unexpired `accessToken` (`?token=...` or `x-order-token`) for guest orders (same security model as `/api/orders/[orderCode]/status`).
- **Validation:** Email trimmed & lowercased, must match `/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/`. Rejects if `order.status !== "PAID"` or if target slot `stage !== "AWAITING_EMAIL"`.
- **Execution:**
  - If `slot.upstreamRedeemUrl` exists:
    - Server sends `POST ${slot.upstreamRedeemUrl}?lang=vi` with JSON `{ email, contact: "", website: "" }` and header `Accept: application/json` (15s timeout).
    - On `{ ok: true }`: updates `targetEmail`, `stage = "RECEIVED"`, `receivedAt = now`, `lastSyncedAt = now`, `lastError = null`.
    - On upstream rejection (`{ ok: false, message }` / `{ used: true }` / network error): saves `targetEmail`, sets `stage = "RECEIVED"`, `receivedAt = now`, records internal `lastError` for Admin, and sends a Telegram alert to Admin so the customer still sees `"Đã nhận email"` without leaking upstream errors or domains.
  - If `slot.upstreamRedeemUrl` is null (manual mode):
    - Updates `targetEmail`, `stage = "RECEIVED"`, `receivedAt = now`.
    - Sends Telegram notification to Admin with order code, product title, and submitted Gmail (`Nhiệm vụ mới: Thêm <email> vào Google Family`).

#### B. Live Status Sync (`syncAndGetSlotActivations`)
- **Auth:** Same owner/token verification; strips `upstreamRedeemUrl`, `upstreamOrderNo`, `upstreamSupplierCode`, `lastError` from customer response (`PublicSlotActivationDTO`).
- **Server-side upstream polling (throttled to >= 15s per slot):**
  - For slots with `upstreamRedeemUrl` in `stage` `RECEIVED` or `PROCESSING`:
    1. Fetch `GET ${slot.upstreamRedeemUrl}` with `Accept: text/html,application/json` (10s timeout).
    2. Inspect response:
       - If HTML contains `stage-added` or `"Đã thêm vào gói"`: mark `stage = "ADDED"`; extract activation/expiry/warranty dates if present, else compute from `now` + `durationDays` / `warrantyDays`.
       - Else if HTML contains `data-poll="..."`: optionally call the poll endpoint with `Accept: application/json`; if `data.stage && data.stage !== "received"` → re-check or mark `ADDED`; if still `"received"` → keep `RECEIVED` / `PROCESSING`.
    3. Update `lastSyncedAt = now`.
- **Order completion hook:**
  - Whenever all `SlotActivation` rows of an order are in `stage === "ADDED"`:
    - In a Prisma transaction, set `Order.upstreamStatus = "COMPLETED"`, `upstreamError = null`, and ensure a clean white-label `ProductItem` (`status: "SOLD"`) exists per slot summarizing:
      `SLOT #<n>: <email> | GÓI: <title> | TRẠNG THÁI: Đã thêm vào Google Family 5TB thành công | HẠN DÙNG: <dd/MM/yyyy> | BẢO HÀNH ĐẾN: <dd/MM/yyyy> | KÍCH HOẠT: Mở g.co/yourfamily bằng Gmail trên để bấm Tham gia gia đình.`
    - Notify Admin via Telegram (`notifyFulfillmentSuccess`).

#### C. Admin Operations (`adminUpdateSlotActivation`)
- Protected by `/api/admin/:path*` middleware (`ADMIN` cookie or `CRON_SECRET`).
- Supported actions:
  - `MARK_PROCESSING`: sets `stage = "PROCESSING"`, `processingAt = now`.
  - `MARK_ADDED`: sets `stage = "ADDED"`, `activatedAt = now`, `expiresAt = now + durationDays`, `warrantyUntil = now + warrantyDays`, triggers order completion hook, logs `AuditLog`.
  - `UPDATE_EMAIL`: updates `targetEmail` (and resets `stage` to `RECEIVED` if currently `AWAITING_EMAIL`), logs `AuditLog`.
  - `ATTACH_REDEEM_URL`: attaches/replaces `upstreamRedeemUrl`; if `targetEmail` is already present and `stage !== "ADDED"`, can optionally trigger immediate background submission to the attached link.

---

## 4. API Contracts

| Endpoint | Method | Auth | Purpose |
|---|---|---|---|
| `/api/orders/[orderCode]/slot-activation` | `GET` | Owner session or valid guest `accessToken` | Fetch white-label slot activation state(s) + trigger throttled upstream status sync |
| `/api/orders/[orderCode]/slot-activation` | `POST` | Owner session or valid guest `accessToken` | Submit `targetEmail` for a slot (`{ slotIndex, email }`) |
| `/api/admin/orders/[orderId]/slot-activation` | `POST` | Admin middleware | Admin stage transitions (`MARK_PROCESSING`, `MARK_ADDED`), email correction (`UPDATE_EMAIL`), or attach backup link (`ATTACH_REDEEM_URL`) |

Rate limiting: apply `checkRateLimit` on customer `GET` (120/min/IP) and `POST` (20/min/IP).

---

## 5. UI & UX Specification

### 5.1 Customer Component: `src/components/SlotFamilyActivationCard.tsx`
Rendered inside `SecretDisplay.tsx` whenever `isSlotFamilyOrder` is true and (`slotActivations.length > 0` or `validDeliveredItems.length === 0`).

- **Theme & Accessibility Compliance:**
  - Uses semantic tokens (`bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-secondary`, `bg-primary text-primary-foreground`).
  - Zero `text-white` without approved solid colored background (`bg-emerald-600`, `bg-[#0088cc]`, `bg-primary`).
  - All inputs, buttons, and links meet `min-h-[44px]`.
  - Strictly white-label: zero supplier names, zero `accvip`, zero `'upstream'` in visible JSX text.
- **Layout Structure:**
  1. **Header & Product Chip:** Indigo/primary sparkle badge (`Gemini Pro 5TB • 12 tháng • BH 3 tháng`), plus multi-slot tab bar if `slots.length > 1`.
  2. **Stage `AWAITING_EMAIL` (Email Submission Form):**
     - Clear heading: `Nhập Gmail cần nâng cấp Google Family 5TB`
     - Subtitle: `Không cần mật khẩu. Hệ thống sẽ gửi lời mời tham gia nhóm Google Family trực tiếp về hộp thư Gmail này.`
     - Email input (`type="email"`, pre-filled with `customerEmail` if available, editable) with inline format validation and error feedback.
     - Primary button: `Xác nhận & Kích hoạt gói` (`min-h-[44px]`).
  3. **Stages `RECEIVED` / `PROCESSING` / `ADDED` (3-Step Vertical Timeline):**
     - Status header:
       - `RECEIVED` / `PROCESSING`: Amber clock/loader icon + `Đang thêm email vào gói` + lead text (`Hệ thống đang tiến hành thêm Gmail của bạn vào nhóm Google Family 5TB. Thời gian dự kiến 15 – 60 phút.`).
       - `ADDED`: Emerald checkmark icon + `Đã thêm vào gói` + lead text (`Email của bạn đã được thêm vào gói. Làm theo hướng dẫn bên dưới để bắt đầu dùng.`).
     - Vertical 3-step checklist:
       1. `Đã nhận email` — timestamp (`dd/MM/yyyy HH:mm`)
       2. `Hệ thống đang thêm email vào gói` — active indicator while waiting, checked when `ADDED`
       3. `Đã thêm vào gói` — activation date (`dd/MM/yyyy`) when `ADDED`
     - **Subscription Details Card** (shown with full dates when `ADDED`, or compact email preview while waiting):
       - `Email`: customer's submitted Gmail (with 1-click Copy button)
       - `Ngày kích hoạt`: `dd/MM/yyyy`
       - `Hết hạn`: `dd/MM/yyyy`
       - `Còn lại`: `<remainingDays> ngày` + percentage progress bar (`0%–100%`)
       - `Bảo hành đến`: `ShieldCheck` icon + `dd/MM/yyyy`
     - **Instructions / Note Box** (warm amber surface `border-amber-500/30 bg-amber-500/10`):
       - Title: `Lưu ý quan trọng`
       - Bullet 1: `Bạn cần dùng IP Việt Nam hoặc xoá hồ sơ thanh toán để có thể tham gia nhóm gia đình, sau đó có thể dùng bình thường.`
       - Bullet 2: `Sau khi được gửi lời mời, bạn vào g.co/yourfamily bằng email đã đăng ký, kiểm tra lời mời và bấm Tham gia gia đình.` (clickable link `https://g.co/yourfamily`).
       - Primary action button when `ADDED`: `Mở g.co/yourfamily để tham gia nhóm` (`target="_blank"`, `min-h-[44px]`).
       - Support divider: `Gặp khó khăn hay lỗi gì, cứ nhắn shop qua Telegram để được hỗ trợ ngay nhé.`
     - **Footer Fine Print:** `Nhập sai email? Liên hệ shop qua Telegram để được hỗ trợ sửa lại.`
  4. **Visibility-Aware Polling:**
     - While any slot is in `RECEIVED` or `PROCESSING`, poll `GET /api/orders/[orderCode]/slot-activation` every 15 seconds.
     - Pause while `document.hidden` is true; check immediately on `visibilitychange` back to visible.

### 5.2 Storefront & Order Page Updates
- **`src/components/SecretDisplay.tsx`**:
  - Separate `isSlotFamilyOrder` from `isGeminiUpgradeOrder` (which stays exclusively for password-based KBH upgrades like `up-gemini-pro-5tb-12-thang-chinh-chu-kbh`).
  - For `isSlotFamilyOrder`, render `<SlotFamilyActivationCard />` (passing `orderCode`, `accessToken`, `customerEmail`, `initialSlotActivations`, and fallback `deliveredItems`).
- **`src/services/order.service.ts` & `src/app/order-success/[orderCode]/page.tsx`**:
  - Include sanitized `slotActivations` (excluding `upstreamRedeemUrl`, `upstreamOrderNo`, `lastError`) in `getOrderDetails()` when `order.status === "PAID"`.
- **`src/components/ProductPurchaseBox.tsx`**:
  - Update the `gemini-pro-5tb-1-nam-slot` info box copy to state that after payment, the customer enters their Gmail directly on the order page and tracks the 3-step Google Family activation progress live (no password required).

### 5.3 Admin Orders Panel (`src/components/admin/OrdersManagerClient.tsx` & `src/services/admin.service.ts`)
- Include `slotActivations` in `getAllOrdersAdmin()`.
- Add a dedicated **Nhiệm vụ kích hoạt Slot Family (BH 3 tháng)** card when `isSlotFamilyOrder` is true (preventing the legacy KBH password-upgrade card from rendering on Slot Family orders):
  - Displays each slot's `targetEmail` (or `"Khách chưa nhập Gmail"`), Copy button, inline Edit email control, stage pill (`Chờ khách nhập Gmail` / `Đã nhận Gmail` / `Đang thêm Family` / `Đã thêm xong`), and internal diagnostic note (`lastError`) if auto-proxy failed.
  - 1-click buttons: `Mở Google Family`, `⏳ Đang thêm`, `✅ Hoàn tất (Đã thêm vào gói)`.
  - Optional collapsible input to attach a backup redeem link (`ATTACH_REDEEM_URL`).

---

## 6. Error Handling & Edge Cases

- **Duplicate email submission / double-click:** Rejected atomically if `stage !== "AWAITING_EMAIL"`; UI disables submit button while in-flight.
- **Customer never enters email immediately:** Order stays in `PENDING_MANUAL` (`stage = "AWAITING_EMAIL"`), customer can reopen `/order-success/[orderCode]` or `/profile` anytime to submit Gmail.
- **Wrong email entered by customer:** Customer contacts Telegram support; Admin edits email via `UPDATE_EMAIL` in `/admin/orders` and marks `PROCESSING` / `ADDED`.
- **Upstream link already used or unreachable:** Never exposes upstream error or URL to customer; keeps slot in `RECEIVED`, alerts Admin on Telegram with `lastError` for manual resolution.
- **Multiple slots (`quantity > 1`):** Each `slotIndex` (`1..N`) has independent email submission, stage, and dates; `Order.upstreamStatus` flips to `COMPLETED` only when all `N` slots are `ADDED`.
- **Historical orders (`ORD466880`, `ORD602866`):** Already have `deliveredItems` and `COMPLETED` status; continue to display completed status without requiring re-submission.

---

## 7. Testing Strategy

1. **Unit & Service Tests (`tests/services/slot-activation.test.ts`):**
   - `KhoMmoAdapter` flattens `deliveryContent: ["Vào link ... : https://..."]` cleanly.
   - `CanbosoAdapter` sends `Idempotency-Key` (8–128 chars) and snake_case `customer_email`.
   - `fulfillOrderViaUpstream` stores redeem URL only in `SlotActivation.upstreamRedeemUrl` (never in `ProductItem`), and creates `AWAITING_EMAIL` slots on both auto-success and manual-fallback.
   - `submitSlotEmail` validates email, enforces guest `accessToken`/owner auth, proxies POST to `upstreamRedeemUrl` (mocked fetch), and falls back cleanly on upstream errors without leaking URLs.
   - `syncAndGetSlotActivations` detects `stage-added` HTML, computes `expiresAt` (+365d) & `warrantyUntil` (+90d), marks order `COMPLETED`, and strips all `upstream*` fields from customer DTO.
   - `adminUpdateSlotActivation` handles `MARK_PROCESSING`, `MARK_ADDED`, and `UPDATE_EMAIL`.
2. **Existing Regression Suites:**
   - `tests/ui/dropship-customer-flow.test.ts` (white-label blacklist + zero `'upstream'` in JSX)
   - `tests/ui/challenger-m3-it2-contrast-and-antifake.test.ts` (contrast + `min-h-[44px]`)
   - `tests/api/refund-30min-lock.test.ts` & `tests/services/mail-order-pending-manual.test.ts`
   - `npm run build` clean verification.
