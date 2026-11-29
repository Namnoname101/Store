### Task 5: Codex Credit Storefront & Key Input Flow

**Files:**
- Create: `src/app/codex/page.tsx`
- Create: `src/components/CodexTopupClient.tsx`
- Create: `src/app/api/codex/checkout/route.ts`
- Modify: `src/components/Navbar.tsx` (add Codex Credit & Developer nav links)
- Test: `tests/ui/codex-storefront.test.ts`

**Interfaces:**
- Produces: `POST /api/codex/checkout` (input: `{ bindingId, packageId, email?, customerNote?, couponCode? }`, returns: `{ success, orderCode, vietQrUrl, totalAmount, expiresAt }`)
- Page: `/codex` rendering interactive `CodexTopupClient`

**Requirements & Rules:**
1. Packages:
   - $5 (125k VND, 2.5M quota)
   - $10 (245k VND, 5M quota - Popular badge)
   - $20 (485k VND, 10M quota)
   - $50 (1.200k VND, 25M quota)
   - $100 (2.350k VND, 50M quota)
2. API Key Management on UI:
   - Radio option: "Đã có API Key" vs "Tôi chưa có API Key".
   - If "Chưa có key": clear instructional modal/card with store support channels (Messenger, Zalo, Telegram).
   - If "Đã có key":
     * Key input field (`sk-...`).
     * "Kiểm tra API Key" button -> calls `POST /api/codex/verify-key`.
     * If user has existing keys (from `GET /api/codex/my-keys`), display quick selector dropdown/chips.
     * Displays verification badge: Masked Key, Quota before topup, Key name, active status.
3. Checkout Trigger:
   - Calls `POST /api/codex/checkout`.
   - On success: redirects or triggers VietQR payment view with instant QR code and copyable memo.
4. Better Design & White-Label:
   - High visual polish (Tailwind CSS, glassmorphism, responsive mobile + desktop).
   - Zero exposure of internal provider names ("modelapi.vn", "New API", etc.).
