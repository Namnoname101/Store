# Task 2 Implementation Report: ModelApiService Core Engine & Concurrency Locking

- **Status:** DONE
- **Commit:** `2c02eaa` (`feat(codex): implement ModelApiService and token concurrency mutex`)
- **Tests:** 16/16 unit tests passed in `tests/services/modelapi.service.test.ts` (100% pass)
- **TypeScript:** `npx tsc --noEmit` passed with 0 errors

### Changes Delivered
1. `src/services/modelapi/token-mutex.ts`:
   - In-process FIFO Promise-based mutex keyed by `tokenId`.
   - Supports configurable timeout and idempotent release.
   - Verified that concurrent locks execute strictly in sequence.
2. `src/services/modelapi/modelapi.service.ts`:
   - `usdToQuota` / `quotaToUsd` conversions respecting `MODELAPI_QUOTA_PER_USD` (500,000 units / $1).
   - `checkConnection`: Probes `GET /api/user/self`.
   - `verifyCustomerKey`: Probes `GET /api/usage/token` with customer key, and validates token details.
   - `applyQuotaTopup`: Wrapped in `acquireTokenLock`. Reads `quotaBefore`, updates `remain_quota = quotaBefore + quotaAdded`, reads `quotaAfter`. Computes `discrepancyDelta = target - quotaAfter`. Atomically creates `CreditLedger` and marks `CreditTopupOrder` as `COMPLETED` (or `RECONCILE_REQUIRED` on upstream network failure).
   - `fetchTokenUsage` / `fetchTokenLogs`: Fetch token-scoped data.
   - `fetchSourceBalance`: Fetches system balance.
3. `tests/services/modelapi.service.test.ts`:
   - 16 comprehensive unit tests covering USD calculations, token mutex queuing/reentrancy, connection check, key verification, successful topup, topup with AI consumption discrepancy delta, and network timeout error handling.
