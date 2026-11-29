## 2026-11-10T07:50:28Z
You are teamwork_victory_auditor.
Your working directory is: e:\Du An\Web\DichVu\.agents\teamwork\auditor
Please write your progress to e:\Du An\Web\DichVu\.agents\teamwork\auditor\progress.md and your structured audit verdict to e:\Du An\Web\DichVu\.agents\teamwork\auditor\audit_verdict.md.

Conduct a 3-phase audit (timeline, cheating detection, independent test execution) with zero shared context from the implementation swarm.

<original_task>
This is a single self-contained fix; keep it small and focused. Triển khai phân luồng thông minh và hoàn thiện trang riêng cho Cộng tác viên (CTV / Affiliate) trên website theo đúng trạng thái đăng nhập và vai trò người dùng.

Working directory: e:\Du An\Web\DichVu
Integrity mode: development

Reference material: C:/Users/lehop/.gemini/antigravity/brain/b5d38039-9fec-443b-a5bb-fb7c203c13d3/ctv-flow-plan.md

## Requirements

### R1. Bổ sung thông tin CTV vào API người dùng hiện tại (/api/auth/me)
Truy vấn người dùng trong `src/app/api/auth/me/route.ts` phải trả về đầy đủ các trường `isAffiliate` và `affiliateCode` để frontend nhận biết chính xác trạng thái CTV của người dùng đã xác thực.

### R2. Phân luồng điều hướng CTV trên Navbar và Mobile Menu
Trong `src/components/Navbar.tsx` (cả Desktop Dropdown và Mobile drawer), phân luồng liên kết CTV dựa trên trạng thái người dùng: nếu `user.isAffiliate === true` thì hiển thị mục dẫn thẳng tới `/dashboard/affiliate` ("Bảng Quản Lý CTV"); nếu chưa đăng nhập hoặc chưa là CTV thì liên kết dẫn tới `/ctv` ("Kiếm Tiền CTV (0đ Vốn)").

### R3. Điều hướng và nhận diện tài khoản tại trang CTV (/ctv)
Trong `src/app/ctv/page.tsx`, khi người dùng truy cập trang:
- Nếu người dùng đã là CTV (`user.isAffiliate === true`), tự động chuyển hướng ngay sang `/dashboard/affiliate`, có trạng thái loading nhẹ để tránh chớp nháy (flash) giao diện giới thiệu.
- Nếu người dùng đã đăng nhập nhưng chưa đăng ký CTV, hiển thị form đăng ký đã nhận diện sẵn thông tin tài khoản hiện tại để kích hoạt ngay mà không yêu cầu đăng nhập lại.
- Nếu người dùng chưa đăng nhập, hiển thị trang giới thiệu chính sách và hướng dẫn đăng ký CTV như hiện tại.

### R4. Bảo vệ truy cập và phân quyền tại trang Dashboard CTV (/dashboard/affiliate)
Trong `src/app/dashboard/affiliate/page.tsx`, kiểm tra chặt chẽ phiên đăng nhập và trạng thái CTV:
- Nếu chưa đăng nhập: chuyển hướng sang trang đăng nhập `/login?callbackUrl=/dashboard/affiliate`.
- Nếu đã đăng nhập nhưng chưa là CTV: chuyển hướng về `/ctv` để đăng ký.
- Nếu đã là CTV: hiển thị đầy đủ bảng điều khiển quản lý CTV (hoa hồng, cấp bậc, link/mã giới thiệu, rút tiền).

### R5. Đảm bảo chất lượng và kiểm thử tự động
Đảm bảo bộ kiểm thử `tests/services/affiliate.service.test.ts` chạy pass toàn bộ và lệnh `npm run build` hoàn tất thành công, không có bất kỳ lỗi TypeScript hay lỗi build nào.

## Acceptance Criteria

### Điều hướng và Phân luồng (Navigation & Routing)
- [ ] Khách chưa đăng nhập bấm vào liên kết CTV trên Navbar Desktop hoặc Drawer Mobile sẽ mở trang `/ctv`.
- [ ] Người dùng đã đăng nhập và có `isAffiliate === true` bấm vào liên kết CTV trên Navbar Desktop hoặc Drawer Mobile sẽ mở thẳng trang `/dashboard/affiliate`.
- [ ] Người dùng đã là CTV khi truy cập trực tiếp URL `/ctv` được tự động chuyển hướng ngay sang `/dashboard/affiliate` mà không bị giật/flash giao diện `/ctv`.
- [ ] Khách chưa đăng nhập khi truy cập trực tiếp `/dashboard/affiliate` bị chuyển hướng sang `/login?callbackUrl=/dashboard/affiliate`.
- [ ] Người dùng đã đăng nhập nhưng chưa là CTV khi truy cập `/dashboard/affiliate` bị chuyển hướng về `/ctv`.
- [ ] Người dùng đã đăng nhập nhưng chưa là CTV khi mở `/ctv` thấy form đăng ký nhận diện tài khoản sẵn sàng kích hoạt mà không bắt đăng nhập lại.

### API & Kiểm thử (API & Test Verification)
- [ ] API `GET /api/auth/me` trả về `isAffiliate` và `affiliateCode` trong dữ liệu user khi đã đăng nhập.
- [ ] Chạy lệnh `npm test tests/services/affiliate.service.test.ts` thành công (toàn bộ test cases pass).
- [ ] Chạy lệnh `npm run build` thành công, không có lỗi biên dịch hoặc lỗi type check.
</original_task>
