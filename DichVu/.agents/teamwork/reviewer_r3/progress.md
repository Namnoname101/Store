# Reviewer Progress - Round 3

## Status
Review and fixes complete.

## Steps
- [x] Initialized progress file
- [x] Understand requirements independently
- [x] Inspect git diff and modified files
- [x] Run existing tests and verify prior claims (29/29 tests pass)
- [x] Attack edge cases and unverified areas:
  - Discovered bounce loop on `/dashboard/affiliate` when active CTV clicks "Thể lệ & Bảng giá" (`/ctv`).
  - Discovered session expiration (401) handling issue on `/ctv` registration form causing contradictory UI state.
  - Discovered un-routed affiliate link on user Profile page (`ProfileClient.tsx`).
- [x] Fixed all defects:
  - Converted "Thể lệ & Bảng giá" into an embedded Policy & Commission Rates modal on `/dashboard/affiliate` to prevent bounce loop.
  - Added `?view=policy` support on `/ctv` so active affiliates can inspect public terms without being redirected.
  - Recognized active affiliate status on `/ctv` and hid redundant registration form.
  - Handled 401 session expiration cleanly on `/ctv` registration form (`setUser(null)` and redirect to login).
  - Used `router.replace` after successful registration to maintain clean browser back-button history.
  - Routed Profile page CTV link conditionally (`/dashboard/affiliate` if affiliate, `/ctv` if not).
  - Expanded test coverage to 32 tests in `tests/ui/ctv-flow-routing.test.ts`.
- [x] Re-run all tests and verification commands:
  - All 4 test suites pass (32/32 tests pass repeatedly).
  - Production `npm run build` succeeds cleanly with exit code 0.
- [x] Prepare handoff report and send final message.
