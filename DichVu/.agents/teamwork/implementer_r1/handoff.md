> [!WARNING] **Skepticism Disclaimer**
> I am confident that the API, routing conditionals, and build pass without errors; however, client-side animation transitions and cookie timing under flaky mobile networks rely on browser state and should be checked with manual session toggling.

## 1. What I changed
- `src/app/api/auth/me/route.ts`: Added `isAffiliate: true` and `affiliateCode: true` to the Prisma `select` block so client auth state includes CTV fields.
- `src/components/Navbar.tsx`: Extended `user` state typing to include `isAffiliate` and `affiliateCode`. Dynamically routes CTV links to `/dashboard/affiliate` ("Bảng Quản Lý CTV" with "CTV" badge) when `user?.isAffiliate === true`, or `/ctv` ("Kiếm Tiền CTV (0đ Vốn)") for unauthenticated/non-affiliate users across both Desktop dropdown and Mobile drawer.
- `src/app/ctv/page.tsx`: Added an `isRedirecting` state and early loading spinner return to eliminate flash when active affiliates visit `/ctv`. Added account recognition banner (`user.username`, `user.email`) and smart code placeholder for logged-in non-affiliates to register without logging in again.
- `src/app/dashboard/affiliate/page.tsx`: Enforced secure redirection with `router.replace` — unauthenticated users are directed to `/login?callbackUrl=/dashboard/affiliate`, while logged-in users who are not affiliates are redirected to `/ctv`. Upgraded loading state UI.
- `tests/api/auth.test.ts`: Added assertions and test case validating that `GET /api/auth/me` returns `isAffiliate` and `affiliateCode` for both normal users (`false`/`null`) and affiliates (`true`/`CTV_...`).

## 2. Why
- Address the SSOT root cause where `/api/auth/me` omitted `isAffiliate` and `affiliateCode`, rendering the frontend unable to recognize affiliate status.
- Ensure seamless user experience across Navbar, Mobile Drawer, `/ctv`, and `/dashboard/affiliate` adhering to the user's role and authentication status without UI jitter or circular redirects.

## 3. Verification Record
- **Deep Verification (ran actual tests):**
  - Ran `npm test tests/api/auth.test.ts` (7/7 tests passed).
  - Ran `npm test tests/services/affiliate.service.test.ts` (4/4 tests passed).
  - Ran `npm run build` (Next.js production build completed with exit code 0; all 32 static and dynamic routes compiled successfully).
- **Shallow Verification (manual run only):**
  - Inspected generated route structures and git diff across all 5 files to verify syntax and formatting consistency.
- **Unverified aspects:**
  - Real browser multi-tab cookie expiration behavior when switching between regular customer and affiliate accounts in the same session.

## 4. Known Issues
- `Minor Robustness Risk` — If a user has an active session cookie that expires mid-navigation between `/ctv` and `/dashboard/affiliate`, Next.js client router will execute the 401 fallback redirect to `/login?callbackUrl=/dashboard/affiliate`.

## 5. Untested Edge Cases & Next Step
- Reviewer should test switching accounts (login -> logout -> login as CTV) in a real browser tab to verify Navbar state updates immediately without requiring a full hard refresh.
