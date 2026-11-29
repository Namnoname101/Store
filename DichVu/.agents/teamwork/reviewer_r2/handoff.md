> [!WARNING] **Skepticism Disclaimer**
> Automated tests across 4 suites (29 tests) and production build are fully green across repeated runs, but cross-browser cross-origin iframe security or corporate proxy caching on `/api/auth/me` remain dependent on real network infrastructure.

## 1. What the prior attempt got wrong

### Issue 1: Test pollution and collision caused by hardcoded entity keys in `tests/api/affiliate.test.ts`
- **Input:** Running test suite consecutively or after initial run (`npx vitest run tests/api/affiliate.test.ts`).
- **Expected:** Tests run idempotently and pass consistently.
- **Actual:** Test failed with `AssertionError: expected 'CTV_MY_CTV_1' to be 'CTV_MY_CTV'` (and subsequently `'CTV_MY_CTV_2'`, `'CTV_MY_CTV_3'`) and `Unique constraint failed on the fields: (affiliateCode)`.
- **Root Cause:** The test suite used static strings (`customCode: "MY_CTV"`, `affiliateCode: "CTV_FULL_TEST"`). The database contains real SQLite persistence; since the affiliate registration logic deliberately suffixes duplicate codes (`${baseCode}_${counter}`), each subsequent test run generated incremented codes (`CTV_MY_CTV_1`, `CTV_MY_CTV_2`, etc.), breaking the strict assertion `expect(data.affiliateCode).toBe("CTV_MY_CTV")`.

### Issue 2: Immediate unmount of registration feedback and disabled button state on `/ctv`
- **Input:** User submits registration form on `/ctv`.
- **Expected:** Success alert banner and submit button in `isRegistered` state ("Đăng ký thành công! Đang chuyển hướng...") remain visible for the 1.2s delay before navigation.
- **Actual:** In `handleRegister`, `setUser(prev => ({ ...prev, isAffiliate: true }))` immediately flipped `user.isAffiliate` to `true`. Because line 104 evaluated `if (isLoading || isRedirecting || user?.isAffiliate)`, the component immediately unmounted the entire form and replaced it with the generic loading spinner, hiding the success banner and disabled button text.
- **Root Cause:** Guard condition at line 104 did not exclude active registration in progress (`!isRegistered`).

### Issue 3: Stale state across tabs on `/ctv` and `/dashboard/affiliate`
- **Input:** User logs in, logs out, or activates affiliate status in a different browser tab while having `/ctv` or `/dashboard/affiliate` open.
- **Expected:** Pages re-fetch auth and affiliate state reactively via `auth-change` events.
- **Actual:** Only `Navbar.tsx` had the `auth-change` listener; `/ctv` and `/dashboard/affiliate` only checked on initial mount.
- **Root Cause:** Lack of `window.addEventListener("auth-change", ...)` on `/ctv` and `/dashboard/affiliate`.

---

## 2. What I changed

1. **`tests/api/affiliate.test.ts`**:
   - Replaced hardcoded affiliate codes and custom codes with unique dynamic codes per test execution (`Date.now()` + random suffix) to guarantee complete test isolation and idempotency across repeated and parallel test runs.
   - Added test case verifying idempotent re-registration for already active affiliates (returns `Tài khoản đã là CTV` with status 200).
   - Cleaned up orphaned test records in DB.

2. **`src/app/ctv/page.tsx`**:
   - Updated page guard to `if (isLoading || isRedirecting || (user?.isAffiliate && !isRegistered))` so that successful registration properly showcases the success alert and disabled button state during the 1.2s redirect delay without flashing the generic loading spinner prematurely.
   - Added `window.addEventListener("auth-change", checkAuth)` in `useEffect` so `/ctv` synchronizes immediately if the user's session changes.

3. **`src/app/dashboard/affiliate/page.tsx`**:
   - Added `window.addEventListener("auth-change", fetchData)` in `useEffect` for immediate synchronization if session credentials change.

4. **`tests/ui/ctv-flow-routing.test.ts`**:
   - Updated `evaluateCtvPageGuard` to model the `isRegistered` parameter and added a test case ensuring the registration form is retained with success feedback during the transition.

---

## 3. Verification Record

- **Deep Verification (ran actual tests):**
  - Ran `npx vitest run tests/services/affiliate.service.test.ts tests/api/auth.test.ts tests/api/affiliate.test.ts tests/ui/ctv-flow-routing.test.ts`:
    - Result: 4/4 test files passed, 29/29 tests passed in 3.76s.
  - Re-ran the same command to verify idempotency: 29/29 passed in 3.76s.
  - Ran `npm run build`: Next.js production build succeeded with exit code 0; all 32 routes compiled without type or syntax errors.
- **Shallow Verification (manual only):**
  - Inspected code diffs across all modified files (`git diff`).
  - Verified edge cases in `handleRegister` and route guard behavior.
- **Unverified aspects:**
  - Real browser multi-tab cookie expiration behavior when switching between regular customer and affiliate accounts in the same session.

---

## 4. Known Issues

- `Minor Robustness Risk` — If a user has an active session cookie that expires precisely while sitting idle on `/ctv` after having loaded the recognized account banner, submitting the form will trigger a 401 response and redirect them to `/login?callbackUrl=/ctv`.
- `Minor Robustness Risk` — If a user has an active session cookie that expires mid-navigation between `/ctv` and `/dashboard/affiliate`, Next.js client router will execute the 401 fallback redirect to `/login?callbackUrl=/dashboard/affiliate`.

---

## 5. Remaining risk & next step

- Task is complete. All requirements R1–R5 and acceptance criteria are satisfied, test suites pass 29/29 cleanly and repeatedly without flake or pollution, and `npm run build` succeeds cleanly. No further code changes are required.
