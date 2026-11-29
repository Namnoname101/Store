### Task 4: Auto-Fulfillment Pipeline for Codex Credit Orders

**Files:**
- Modify: `src/services/payment.service.ts`
- Create: `src/services/codex-fulfillment.service.ts`
- Test: `tests/services/codex-fulfillment.test.ts`

**Interfaces:**
- Consumes: `ModelApiService.applyQuotaTopup()`
- Produces: `fulfillCodexCreditOrder(orderId: string): Promise<{ success: boolean; status: string; discrepancyDelta?: number; error?: string }>`

**Requirements & Rules:**
1. Integration with Payment Webhook (`src/services/payment.service.ts`):
   - In `handleIncomingTransaction()` when order transitions to `PAID`:
     * Check if order has associated `creditTopupOrder` or item of type Codex Credit.
     * Call `fulfillCodexCreditOrder(order.id)`.
     * If `CreditTopupOrder` succeeds: order `upstreamStatus = "COMPLETED"`.
     * If upstream fails or delta discrepancy requires investigation: order `upstreamStatus = "FAILED"`, `creditTopupOrder.status = "RECONCILE_REQUIRED"`, and write an `AuditLog` record (`action: "CODEX_TOPUP_FAILED"`).
2. Idempotency & Concurrency:
   - Atomic guard: only fulfill if `creditTopupOrder.status === 'PENDING'`. Use `prisma.creditTopupOrder.updateMany({ where: { orderId, status: 'PENDING' }, data: { status: 'PROCESSING' } })`. If count === 0, skip to prevent double fulfillment.
   - Call `ModelApiService.applyQuotaTopup()`.

**TDD Steps:**
- [ ] Step 1: Write tests in `tests/services/codex-fulfillment.test.ts`.
- [ ] Step 2: Run `npx vitest run tests/services/codex-fulfillment.test.ts` (verify fails).
- [ ] Step 3: Implement `src/services/codex-fulfillment.service.ts` and hook into `src/services/payment.service.ts`.
- [ ] Step 4: Run `npx vitest run tests/services/codex-fulfillment.test.ts` (verify passes).
- [ ] Step 5: Commit changes with message `feat(codex): implement automated credit fulfillment upon payment confirmation`.
