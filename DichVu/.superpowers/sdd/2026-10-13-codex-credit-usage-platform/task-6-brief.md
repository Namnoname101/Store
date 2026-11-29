### Task 6: DaiTruong Developer API Usage Dashboard & Analytics API

**Files:**
- Create: `src/app/api/developer/usage/route.ts`
- Create: `src/app/api/developer/logs/route.ts`
- Create: `src/app/developer/usage/page.tsx`
- Create: `src/components/developer/UsageDashboardClient.tsx`
- Test: `tests/ui/developer-dashboard.test.ts`

**Interfaces:**
- Produces: `GET /api/developer/usage` (params: `keyId` or header `x-api-key`, returns: `{ success, quota, usedQuota, balanceUsd, maskedKey, status }`)
- Produces: `GET /api/developer/logs` (params: `page`, `pageSize`, returns: `{ success, logs, total, page, pageSize }`)
- Page: `/developer/usage` rendering interactive `UsageDashboardClient`

**Requirements & Rules:**
1. Authentication & IDOR Protection:
   - If user authenticated: can view any key bound to their `userId`.
   - If guest: can pass `apiKey` in request body or query (validated against `CustomerApiKeyBinding`).
   - Rejects keys belonging to other users.
2. Analytics & White-Label:
   - Uses `ModelApiService.fetchTokenUsage` and `ModelApiService.fetchTokenLogs`.
   - Never exposes upstream system token or provider domain (`modelapi.vn`).
3. Dashboard UX:
   - KPI Cards: Quota còn lại, Quota đã dùng, Số dư quy đổi USD, Tỷ lệ tiêu thụ.
   - Low-credit warning banner (< $1.00 or < 15%) with 1-click top-up button linking to `/codex`.
   - Request logs table with Model name, Token breakdown, and timestamps.
