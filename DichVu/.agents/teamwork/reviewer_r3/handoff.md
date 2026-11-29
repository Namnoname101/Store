> [!WARNING] **Skepticism Disclaimer**
> All 32 automated tests across 4 test suites pass repeatedly and production build succeeds with exit code 0, but real-time multi-tab session changes still depend on client browser custom event delivery (`auth-change`).

## 1. What the prior attempt got wrong

### Issue 1: Bounce loop on `/dashboard/affiliate` via "Thể lệ & Bảng giá" button
- **Input:** An active CTV user on `/dashboard/affiliate` clicks the "Thể lệ & Bảng giá" link (`<Link href="/ctv">`).
- **Expected:** The user views the policy, tier benefits, and commission rate rules.
- **Actual:** Next.js router navigates to `/ctv`. In `src/app/ctv/page.tsx`, `checkAuth` unconditionally detects `user.isAffiliate === true` and executes `router.replace("/dashboard/affiliate")`. The user is immediately bounced right back to `/dashboard/affiliate`, rendering the button non-functional and the policy inaccessible to affiliates.
- **Root Cause:** `/ctv` unconditionally redirected all affiliate users to `/dashboard/affiliate`, while `/dashboard/affiliate` provided a direct link to `/ctv` under "Thể lệ & Bảng giá".

### Issue 2: Confusing contradictory UI state on `/ctv` upon session expiration
- **Input:** User with recognized account sits on `/ctv` until session cookie expires, then clicks "Kích Hoạt Tài Khoản CTV Ngay".
- **Expected:** The UI recognizes the user is unauthenticated and redirects or prompts to `/login?callbackUrl=/ctv`.
- **Actual:** `res.status === 401` was thrown as a generic error into `setError(err.message)`. The `user` state remained non-null (`Tài khoản nhận diện: username, Sẵn sàng kích hoạt`), but displayed an error banner "Vui lòng đăng nhập" or "Phiên đăng nhập không tồn tại hoặc đã hết hạn".
- **Root Cause:** `handleRegister` did not check `res.status === 401` to clear `user` state (`setUser(null)`) or redirect to `/login?callbackUrl=/ctv`.

### Issue 3: Inconsistent affiliate routing on user profile page (`ProfileClient.tsx`)
- **Input:** Non-affiliate customer clicks the affiliate link in their account profile page (`/profile`).
- **Expected:** Directed smoothly to `/ctv` to view benefits and register.
- **Actual:** The profile page had a hardcoded link to `/dashboard/affiliate`, which caused an unnecessary round-trip request to `/api/affiliate` followed by a client redirect back to `/ctv`.
- **Root Cause:** `src/components/ProfileClient.tsx` did not leverage `user.isAffiliate` returned by `/api/auth/me`.

---

## 2. What I changed

1. **`src/app/dashboard/affiliate/page.tsx`**:
   - Replaced `<Link href="/ctv">Thể lệ & Bảng giá</Link>` with `<button onClick={() => setIsPolicyModalOpen(true)}>`.
   - Added an embedded "Chính Sách & Bảng Tỷ Lệ Hoa Hồng CTV" modal (`isPolicyModalOpen`) displaying the category commission rates, tier thresholds (NEWBIE, PRO, MASTER), VietQR withdrawal conditions (from 50.000đ), and warranty rules directly inside the dashboard with zero-latency and no bounce loop.
   - Added a link inside the modal pointing to `/ctv?view=policy` for viewing public terms.

2. **`src/app/ctv/page.tsx`**:
   - Added `?view=policy` support: if `view=policy` is present in URL search parameters, `checkAuth` allows active affiliates to inspect public policy without triggering auto-redirect.
   - In `#register-form`, if `user?.isAffiliate`, replaced the redundant registration form with an active CTV badge showing their active affiliate code and a direct button "Đi Tới Bảng Quản Lý CTV".
   - In `handleRegister`, explicitly handled `res.status === 401` by clearing user state (`setUser(null)`) and redirecting to `/login?callbackUrl=/ctv`.
   - Used `router.replace("/dashboard/affiliate")` on post-registration redirect to keep browser history clean.

3. **`src/components/ProfileClient.tsx`**:
   - Updated affiliate link to conditionally direct to `/dashboard/affiliate` if `user.isAffiliate === true`, or `/ctv` if false.

4. **`tests/ui/ctv-flow-routing.test.ts`**:
   - Added test verifying `/ctv?view=policy` allows active affiliates to render page without redirect.
   - Added test suite for Profile page CTV link routing logic.

---

## 3. Verification Record

- **Deep Verification (ran actual tests):**
  - Ran `npx vitest run tests/services/affiliate.service.test.ts tests/api/auth.test.ts tests/api/affiliate.test.ts tests/ui/ctv-flow-routing.test.ts`:
    - Result: 4/4 test files passed, 32/32 tests passed in 1.84s.
  - Re-ran the same command: 32/32 passed in 1.66s (idempotency confirmed).
  - Ran `npm run build`: Production Next.js build compiled successfully (exit code 0); all 32 routes static/dynamic generated with 0 TypeScript/lint errors.
- **Shallow Verification (manual only):**
  - Inspected diff across all changed files (`git diff`).
  - Verified edge case logic for session token expiration and back-button navigation.
- **Unverified aspects:**
  - Real browser multi-tab cross-origin iframe storage partitioning across different third-party tracking configurations.

---

## 4. Known Issues

- `Minor Robustness Risk` — If a user has two browser tabs open and logs out in Tab B while Tab A is in the middle of submitting a withdrawal request on `/dashboard/affiliate`, the request will receive a 401 response and redirect Tab A to `/login?callbackUrl=/dashboard/affiliate`.

---

## 5. Remaining risk & next step

- Task is complete. All requirements R1–R5 and Acceptance Criteria are fulfilled. The bounce loop on `/dashboard/affiliate` and the 401 stale user state on `/ctv` have been resolved. The test suite now covers 32 unit and routing tests with 100% pass rate, and `npm run build` succeeds cleanly. No further changes needed.
