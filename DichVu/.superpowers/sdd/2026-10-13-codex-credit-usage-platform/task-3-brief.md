### Task 3: Key Verification & Binding API Endpoints

**Files:**
- Create: `src/app/api/codex/verify-key/route.ts`
- Create: `src/app/api/codex/my-keys/route.ts`
- Create: `src/lib/key-security.ts` (HMAC fingerprinting & masking helpers)
- Test: `tests/api/codex-verify-key.test.ts`

**Interfaces:**
- Produces: `POST /api/codex/verify-key` (input: `{ apiKey: string }`, returns: `{ valid, maskedKey, keyName, currentQuotaUsd, bindingId }`)
- Produces: `GET /api/codex/my-keys` (returns linked keys for authenticated user via `user_session` cookie)
- Produces: `computeKeyFingerprint(key: string): string`, `maskApiKey(key: string): string`

**Requirements & Rules:**
1. Key Security (`src/lib/key-security.ts`):
   - `computeKeyFingerprint(apiKey: string)`: Computes HMAC-SHA256 of `apiKey.trim()` using `process.env.USER_SESSION_SECRET || "default_codex_hmac_secret"`.
   - `maskApiKey(apiKey: string)`: Masks key to format e.g. `sk-ab...xy` or `sk-abcd...1234`.
2. `POST /api/codex/verify-key`:
   - Validates input: must start with `sk-` or have length >= 10.
   - Calls `ModelApiService.verifyCustomerKey(apiKey)` to check with ModelAPI upstream.
   - If invalid/disabled upstream: returns HTTP 400 with descriptive error message.
   - Computes fingerprint and checks `CustomerApiKeyBinding`:
     * If binding exists for another user: returns HTTP 409 (`Key đã được liên kết với một tài khoản khác`).
     * If user is authenticated (`getAuthenticatedUser`): binds to `userId`.
     * If guest: creates or updates binding with `guestEmail` (if provided) or unassigned.
   - Returns `{ valid: true, maskedKey, keyName, currentQuotaUsd, bindingId }`.
3. `GET /api/codex/my-keys`:
   - Requires user authentication via `getAuthenticatedUser()`.
   - Returns list of `CustomerApiKeyBinding` records for `userId`.

**TDD Steps:**
- [ ] Step 1: Write tests in `tests/api/codex-verify-key.test.ts`.
- [ ] Step 2: Run `npx vitest run tests/api/codex-verify-key.test.ts` (verify fails).
- [ ] Step 3: Implement `key-security.ts`, `verify-key/route.ts`, and `my-keys/route.ts`.
- [ ] Step 4: Run `npx vitest run tests/api/codex-verify-key.test.ts` (verify passes).
- [ ] Step 5: Commit changes with message `feat(codex): add key verification, fingerprinting, and binding endpoints`.
