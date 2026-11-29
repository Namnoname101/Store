# Implementer Progress: Phân luồng CTV / Affiliate

- [x] Inspect existing files:
  - `src/app/api/auth/me/route.ts`
  - `src/components/Navbar.tsx`
  - `src/app/ctv/page.tsx`
  - `src/app/dashboard/affiliate/page.tsx`
  - `tests/services/affiliate.service.test.ts`
- [x] Implement R1: Update `src/app/api/auth/me/route.ts` to select and return `isAffiliate` and `affiliateCode`.
- [x] Implement R2: Update `src/components/Navbar.tsx` to route affiliate links based on `user?.isAffiliate`.
- [x] Implement R3: Update `src/app/ctv/page.tsx` for flash-free redirect if CTV, and smooth registration if logged in but not CTV.
- [x] Implement R4: Update `src/app/dashboard/affiliate/page.tsx` for access protection and redirects.
- [x] Implement R5: Verification (Run `affiliate.service.test.ts`, `auth.test.ts`, and `npm run build`).
- [x] Complete final report in `handoff.md` and send completion message.
