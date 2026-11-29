### Task 2: ModelApiService Core Engine & Concurrency Locking

**Files:**
- Create: `src/services/modelapi/modelapi.service.ts`
- Create: `src/services/modelapi/token-mutex.ts`
- Test: `tests/services/modelapi.service.test.ts`

**Interfaces:**
- Produces: `ModelApiService` with:
  - `static usdToQuota(usd: number): number`
  - `static quotaToUsd(quota: number): number`
  - `checkConnection(): Promise<{ success: boolean; quota: number; usedQuota: number; balanceUsd: number }>`
  - `verifyCustomerKey(apiKey: string): Promise<{ valid: boolean; tokenId?: number; name?: string; remainQuota?: number; unlimitedQuota?: boolean; error?: string }>`
  - `applyQuotaTopup(params: { bindingId: string; orderId: string; creditUsd: number; upstreamTokenId: number; performedBy?: string }): Promise<{ success: boolean; quotaBefore: number; quotaAdded: number; quotaAfter: number; discrepancyDelta: number; error?: string }>`
  - `fetchTokenUsage(apiKey: string): Promise<any>`
  - `fetchTokenLogs(apiKey: string, page?: number, pageSize?: number): Promise<any>`
  - `fetchSourceBalance(): Promise<any>`
- Produces: `acquireTokenLock(tokenId: number, timeoutMs?: number): Promise<() => void>`

**Requirements & Rules:**
1. Default environment settings:
   - `MODELAPI_BASE_URL`: defaults to `"https://modelapi.vn"`
   - `MODELAPI_SYSTEM_ACCESS_TOKEN`: process.env.MODELAPI_SYSTEM_ACCESS_TOKEN
   - `MODELAPI_QUOTA_PER_USD`: Number(process.env.MODELAPI_QUOTA_PER_USD || 500000)
2. In-Process Mutex:
   - Implemented in `src/services/modelapi/token-mutex.ts` using FIFO queue of deferred promises keyed by `tokenId`.
   - Protects `applyQuotaTopup` so no 2 topups for the same token ID run concurrently in the process.
3. Delta Reconciliation:
   - Read `quotaBefore` from `GET /api/token/{id}`.
   - Calculate `target = quotaBefore + quotaAdded`.
   - Call `PUT /api/token/` with `remain_quota = target`.
   - Read `quotaAfter` from `GET /api/token/{id}`.
   - `discrepancyDelta = target - quotaAfter`. If AI was used during topup, `discrepancyDelta > 0` records the consumed quota.
   - Insert row into `CreditLedger` inside Prisma transaction.
   - Update `CreditTopupOrder` status to `COMPLETED` (or `RECONCILE_REQUIRED` if network error).

**TDD Steps:**
- [ ] Step 1: Write tests in `tests/services/modelapi.service.test.ts`.
- [ ] Step 2: Run test with `npx vitest run tests/services/modelapi.service.test.ts` (verify fails).
- [ ] Step 3: Implement `token-mutex.ts` and `modelapi.service.ts`.
- [ ] Step 4: Run test with `npx vitest run tests/services/modelapi.service.test.ts` (verify passes).
- [ ] Step 5: Commit changes with message `feat(codex): implement ModelApiService and token concurrency mutex`.
