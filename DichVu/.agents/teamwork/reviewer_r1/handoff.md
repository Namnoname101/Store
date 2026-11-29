> [!WARNING] **Skepticism Disclaimer**
> The routing logic, infinite loop prevention, and token-based API endpoints are verified by 27 automated tests and a successful production build; however, real-world multi-tab concurrency and browser-level cookie expiration mid-navigation still depend on browser session lifecycle.

## 1. What the prior attempt got wrong

### Issue 1: Infinite redirect loop between `/dashboard/affiliate` and `/ctv` on server/network errors
- **Input:** Verified affiliate user (`isAffiliate === true`) visits `/dashboard/affiliate` when `/api/affiliate` encounters a 500 error or failure.
- **Expected:** Stay on `/dashboard/affiliate` and present an error notification with a retry button.
- **Actual:** In `AffiliateDashboardPage.fetchData()`, the `if (!res.ok)` block checked `/api/auth/me` but lacked an early return for verified affiliates. Execution fell through to `const json = await res.json()`, evaluated `if (json.success && json.data)` as `false`, and hit `else { router.replace("/ctv"); return; }`. Upon reaching `/ctv`, `/ctv` verified `user.isAffiliate === true` and redirected back to `/dashboard/affiliate`, locking the browser in an infinite redirect loop (ERR_TOO_MANY_REDIRECTS).
- **Root Cause:** Erroneous fallback `router.replace("/ctv")` for affiliate users on `/dashboard/affiliate` and absence of a `loadError` state.

### Issue 2: Navbar state desynchronization during client-side navigation & CTV registration
- **Input:** User registers as CTV on `/ctv` and is redirected via `router.push("/dashboard/affiliate")`.
- **Expected:** Navbar Desktop dropdown and Mobile drawer immediately update to "Bảng Quản Lý CTV" (`/dashboard/affiliate`).
- **Actual:** `Navbar.tsx` had `useEffect(..., [])`, which only runs on initial mount. Next.js layout does not re-mount on client-side routing, meaning the Navbar retained `user.isAffiliate = false` (or stale session state). Clicking the CTV link in the Navbar sent the user back to `/ctv`, bouncing them back and forth.
- **Root Cause:** Navbar lacked `pathname` reactivity and `auth-change` event listeners to refresh `/api/auth/me` on client-side route transitions.

### Issue 3: Registration double-submission race condition during redirect delay
- **Input:** User clicks "Kích Hoạt Tài Khoản CTV Ngay" on `/ctv`. Registration succeeds and a 1200ms timeout begins before navigating.
- **Expected:** The submit button remains disabled and displays redirect progress.
- **Actual:** In `handleRegister`, `finally { setIsRegistering(false); }` ran immediately after scheduling `setTimeout`, re-enabling the button during the 1.2s window. Users could click the button multiple times, firing redundant POST requests.
- **Root Cause:** Absence of persistent `isRegistered` state locking the button until navigation concludes.

### Issue 4: Visual clutter and duplicate `CTV_` prefix risk in code input
- **Input:** User pastes or types `CTV_NAME` into the custom code field on `/ctv`.
- **Expected:** Duplicate `CTV_` is stripped since the static label already displays `CTV_`.
- **Actual:** Input accepted `CTV_NAME`, rendering as `CTV_CTV_NAME`.
- **Root Cause:** Input `onChange` lacked leading `CTV_` regex stripping.

### Issue 5: Non-existent or deleted session returned 500 instead of 401
- **Input:** Request to `GET /api/affiliate` or `POST /api/affiliate/register` with a JWT for a user ID deleted from the database.
- **Expected:** 401 Unauthorized redirecting user to log in again.
- **Actual:** Returned 500 "Lỗi tải thông tin CTV" / "Không tìm thấy người dùng".
- **Root Cause:** Missing catch handler for "Không tìm thấy người dùng" mapping to 401.

---

## 2. What I changed

1. **`src/app/dashboard/affiliate/page.tsx`**:
   - Added `loadError` state.
   - Refactored `fetchData` to eliminate erroneous fallback redirection to `/ctv` for authenticated affiliates. When `/api/affiliate` encounters an error, the verified affiliate remains on `/dashboard/affiliate` and sees a dedicated error card with a "Thử lại" (Retry) action.
   - Preserved secure redirections: unauthenticated visitors → `/login?callbackUrl=/dashboard/affiliate`, authenticated non-affiliates → `/ctv`.

2. **`src/components/Navbar.tsx`**:
   - Updated `useEffect` dependency array from `[]` to `[pathname]` so route changes automatically refresh user session.
   - Added `window.addEventListener("auth-change", checkAuth)` so authentication and affiliate role changes immediately reflect across Navbar Desktop and Mobile menus without requiring hard refresh.

3. **`src/app/ctv/page.tsx`**:
   - Added `isRegistered` state to disable submit button and display "Đăng ký thành công! Đang chuyển hướng..." throughout the 1.2s transition.
   - Dispatched `window.dispatchEvent(new Event("auth-change"))` upon successful registration.
   - Updated custom code `onChange` to automatically strip leading `CTV_` to prevent duplicate prefix formatting.

4. **`src/app/api/affiliate/route.ts` & `src/app/api/affiliate/register/route.ts`**:
   - Handled non-existent/deleted session users by returning HTTP 401 instead of 500.

5. **`tests/api/affiliate.test.ts` & `tests/ui/ctv-flow-routing.test.ts`**:
   - Added 16 new automated test cases covering unauthenticated, non-affiliate, affiliate, ghost user, registration, Navbar routing, and infinite loop prevention.

---

## 3. Verification Record

- **Deep Verification (ran actual tests):**
  - Ran `npx vitest run tests/services/affiliate.service.test.ts tests/api/auth.test.ts tests/api/affiliate.test.ts tests/ui/ctv-flow-routing.test.ts`: 4 test files passed, 27/27 tests passed in 5.69s.
  - Ran `npm run build`: Next.js 14 production build completed with exit code 0; all 32 routes compiled without type or syntax errors.
- **Shallow Verification (manual only):**
  - Inspected code diffs across all modified files to ensure strict TypeScript cleanliness, null checks, and Tailwind CSS consistency.
- **Unverified aspects:**
  - Multi-tab browser session synchronization when a user is simultaneously active in two separate browser tabs with differing network latencies.

---

## 4. Known Issues

- `Minor Robustness Risk` — If a user has an active session cookie that expires precisely while sitting idle on `/ctv` after having loaded the recognized account banner, submitting the form will trigger a 401 response and redirect them to `/login?callbackUrl=/ctv`.

---

## 5. Remaining risk & next step

- The task is complete. All 5 requirements (R1 to R5) and acceptance criteria are satisfied, the infinite redirect loop flaw has been eliminated, Navbar stays synchronized during client routing, and all automated test suites plus `npm run build` pass with zero errors.
