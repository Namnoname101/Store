### Task 1: Database Schema Extension & Prisma Client

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `src/lib/prisma.ts`
- Test: `tests/db-codex-schema.test.ts`

**Interfaces:**
- Produces: `CustomerApiKeyBinding`, `CreditTopupOrder`, `CreditLedger`, `ModelApiSyncSnapshot` models and exported enum types in `src/lib/prisma.ts`.

**Requirements & Spec Models:**
Add the following models to `prisma/schema.prisma`:
```prisma
model CustomerApiKeyBinding {
  id               String            @id @default(uuid())
  userId           String?           // Khách đăng nhập (User.id)
  user             User?             @relation(fields: [userId], references: [id], onDelete: SetNull)
  guestEmail       String?           // Khách vãng lai
  upstreamTokenId  Int               @unique // ID token trên modelapi.vn (Bắt buộc unique để 1 token chỉ thuộc 1 khách)
  keyFingerprint   String            @unique // HMAC-SHA256 của chuỗi sk-... (dùng để tìm kiếm mà không lưu plain text key)
  maskedKey        String            // sk-abc...xyz (dùng để hiển thị UI)
  keyName          String?           // Tên gợi nhớ của key trên ModelAPI
  status           String            @default("ACTIVE") // ACTIVE, DISABLED
  totalCreditUsd   Float             @default(0) // Tổng USD đã nạp lũy kế qua DaiTruong
  lastSyncedAt     DateTime?
  topupOrders      CreditTopupOrder[]
  ledgerEntries    CreditLedger[]
  createdAt        DateTime          @default(now())
  updatedAt        DateTime          @updatedAt

  @@index([userId])
  @@index([keyFingerprint])
}

model CreditTopupOrder {
  id              String                @id @default(uuid())
  orderId         String                @unique
  order           Order                 @relation(fields: [orderId], references: [id], onDelete: Cascade)
  bindingId       String
  binding         CustomerApiKeyBinding @relation(fields: [bindingId], references: [id], onDelete: Cascade)
  creditUsd       Float                 // Gói credit khách mua (USD, ví dụ 10.0)
  quotaUnits      Int                   // Quota tương ứng (ví dụ: 5.000.000)
  status          String                @default("PENDING") // PENDING, PROCESSING, COMPLETED, RECONCILE_REQUIRED, FAILED
  errorMessage    String?
  retryCount      Int                   @default(0)
  completedAt     DateTime?
  createdAt       DateTime              @default(now())
  updatedAt       DateTime              @updatedAt

  @@index([bindingId])
  @@index([status])
}

model CreditLedger {
  id                 String                @id @default(uuid())
  bindingId          String
  binding            CustomerApiKeyBinding @relation(fields: [bindingId], references: [id], onDelete: Cascade)
  topupOrderId       String?
  upstreamTokenId    Int
  quotaBefore        Int                   // Quota đọc từ modelapi trước khi nạp
  quotaAddedExpected Int                   // Quota dự kiến cộng thêm
  quotaAfterReported Int                   // Quota đọc lại sau khi update
  discrepancyDelta   Int                   @default(0) // Độ lệch nếu key tiêu thụ AI trong lúc nạp
  performedBy        String                @default("SYSTEM") // SYSTEM, OWNER
  note               String?
  createdAt          DateTime              @default(now())

  @@index([bindingId])
  @@index([upstreamTokenId])
}

model ModelApiSyncSnapshot {
  id               String   @id @default(uuid())
  sourceQuotaTotal Int      // Quota tài khoản tổng modelapi.vn
  sourceQuotaUsed  Int
  sourceBalanceUsd Float
  totalCustomerObligationQuota Int // Tổng quota còn lại của tất cả key cửa hàng cấp
  status           String   @default("HEALTHY") // HEALTHY, WARNING_LOW_BALANCE, CRITICAL
  createdAt        DateTime @default(now())
}
```

Also update relations on `User` and `Order` models:
- On `User`: `codexBindings CustomerApiKeyBinding[]`
- On `Order`: `creditTopupOrder CreditTopupOrder?`

Export helper constants in `src/lib/prisma.ts`:
```typescript
export const TopupStatus = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  RECONCILE_REQUIRED: "RECONCILE_REQUIRED",
  FAILED: "FAILED",
} as const;

export type TopupStatus = (typeof TopupStatus)[keyof typeof TopupStatus];
```

**TDD Steps:**
- [ ] Step 1: Write failing test in `tests/db-codex-schema.test.ts`.
- [ ] Step 2: Run test with `npx vitest run tests/db-codex-schema.test.ts` and verify it fails.
- [ ] Step 3: Update `prisma/schema.prisma` and `src/lib/prisma.ts`, run `npx prisma db push`.
- [ ] Step 4: Run `npx vitest run tests/db-codex-schema.test.ts` and verify it passes.
- [ ] Step 5: Commit changes with message `feat(codex): add database schema models and types for credit topup and ledger`.
