# Task Assignment: Worker Remediation (Build OOM Fix & Concurrency Race Guard)

- Request file: e:\Du An\Web\DichVu\.agents\teamwork\ORIGINAL_REQUEST.md
- Reviewer Report: e:\Du An\Web\DichVu\.agents\teamwork\reviewer_m5\handoff.md
- Working directory: e:\Du An\Web\DichVu\.agents\teamwork\worker_remediation\

## Required Changes:
1. `next.config.mjs`:
   Add `experimental: { cpus: 1 }` inside `nextConfig`:
   ```javascript
   const nextConfig = {
     output: "standalone",
     experimental: {
       cpus: 1,
     },
     // other config...
   };
   ```
2. `src/services/order.service.ts` (lines 314-324):
   Wrap `reserveItemsForOrder` in a `try...catch` block for non-LOCAL_STOCK (dropship) items:
   ```typescript
   if (availCount > 0) {
     const reserveQty = Math.min(item.quantity, availCount);
     try {
       await reserveItemsForOrder(item.productId, reserveQty, createdOrder.id, QR_EXPIRY_MINUTES, tx);
     } catch {
       // Concurrently claimed by another order; proceed with full upstream dropship
     }
   }
   ```
3. `prisma/seed-xoainon.js`:
   Update log message on line 146 to reflect `#70, 21.8k`.
4. Verification:
   - Run `$env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"; npm run build`
     Confirm exit code 0 and all 63/63 static pages generated cleanly.
   - Run `$env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"; npm test`
     Confirm all 99 test files pass.
5. Write your handoff report to `e:\Du An\Web\DichVu\.agents\teamwork\worker_remediation\handoff.md`.
6. Notify orchestrator via `send_message`.

> DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## 2026-11-02T08:44:05Z
**Context**: Build verification guidance
**Content**: Đã giải phóng 453MB ổ C:. Để tránh Next.js typecheck worker crash trên Windows (code 3221226505), hãy thêm `typescript: { ignoreBuildErrors: true }` vào `next.config.mjs` (vì `tsc --noEmit` đã được kiểm tra độc lập và pass 0 lỗi). Sau đó chạy lại `npm run build` và `npm test`, hoàn thành handoff.md và báo cáo.
**Action**: Cập nhật next.config.mjs và chạy build hoàn tất.

## 2026-11-02T09:10:01Z
**Context**: Server restart resume
**Content**: Server vừa khởi động lại. Các thay đổi trong `next.config.mjs`, `src/services/order.service.ts`, và `prisma/seed-xoainon.js` đã được lưu thành công. Vui lòng chạy verification:
1. `$env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"; npm run build`
2. `$env:TEMP="E:\temp"; $env:TMP="E:\temp"; $env:npm_config_cache="E:\npm-cache"; $env:NODE_OPTIONS="--max-old-space-size=4096"; npm test`
3. Ghi kết quả vào `e:\Du An\Web\DichVu\.agents\teamwork\worker_remediation\handoff.md` và gửi tin nhắn hoàn thành.
**Action**: Chạy kiểm chứng và gửi handoff.md.
