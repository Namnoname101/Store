# Báo Cáo Khảo Sát & Khắc Phục Triệt Để Lỗi Mất Chữ Ở Chế Độ Sáng (Light Mode)

- **Người thực hiện**: Survey Explorer 2
- **Thư mục làm việc**: `e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_2\`
- **Mục tiêu**: Điều tra toàn diện hệ thống giao diện, rà soát mọi trang/thành phần, xác định chính xác tất cả vị trí chữ bị mất hoặc kém tương phản ở Light Mode và đề xuất phương án sửa chữa chi tiết.

---

## 1. Observation (Dẫn chứng quan sát thực tế)

Qua rà soát toàn bộ cấu hình giao diện (`src/app/layout.tsx`, `tailwind.config.ts`, `globals.css`) và quét toàn diện 189 file mã nguồn giao diện trong `src/app` và `src/components`, chúng tôi ghi nhận cơ chế và các điểm lỗi cụ thể như sau:

### 1.1 Cơ chế Theme của hệ thống
- `tailwind.config.ts` thiết lập `darkMode: "class"`.
- `src/app/layout.tsx` (dòng 28):
  ```tsx
  <body className="font-sans min-h-screen bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-white ...">
  ```
- Khi ở chế độ Sáng (Light Mode), thẻ `<html>` **không có class `.dark`**.
  - Màu nền mặc định toàn trang là `bg-slate-50` (hoặc `bg-white` trên các container).
  - Màu chữ mặc định toàn trang là `text-slate-900`.
  - Mọi tiền tố `dark:` đều không có hiệu lực. Chỉ các class không có tiền tố mới áp dụng.

### 1.2 Nhóm Lỗi 1: Chữ Trắng Hoàn Toàn Trên Nền Sáng (Invisible White Text)
Các vị trí này khiến tiêu đề và văn bản biến mất 100% trong mắt người dùng ở Light Mode:

1. **`src/app/lookup/page.tsx`** (Trang Tra cứu đơn hàng):
   - **Dòng 120**: Tiêu đề trang chính nằm trực tiếp trên nền body `bg-slate-50` nhưng bị hardcode `text-white`:
     ```tsx
     <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
       Tra cứu đơn hàng
     </h1>
     ```
     -> Chữ trắng `#ffffff` trên nền `#f8fafc` khiến tiêu đề biến mất hoàn toàn.
   - **Dòng 174**: Tiêu đề khu vực kết quả tìm kiếm:
     ```tsx
     <h2 className="text-lg font-bold text-white flex items-center gap-2">
       <ShoppingBag className="h-5 w-5 text-indigo-400" />
       <span>Kết quả tra cứu ({orders.length})</span>
     </h2>
     ```
     -> Chữ trắng trên nền xám sáng, biến mất hoàn toàn.
   - **Dòng 297**: Tiêu đề khu vực lịch sử đơn hàng trên thiết bị:
     ```tsx
     <h2 className="text-base font-bold text-white flex items-center gap-2">
       <Clock className="h-4 w-4 text-indigo-400" />
       <span>Đơn hàng gần đây trên thiết bị này</span>
     </h2>
     ```
     -> Chữ trắng trên nền sáng, không đọc được.

2. **`src/app/checkout/[orderCode]/page.tsx`** (Trang Thanh toán khi lỗi/không tìm thấy đơn):
   - **Dòng 35**: Tiêu đề thông báo lỗi:
     ```tsx
     <h1 className="text-xl font-bold text-white mb-2">
       Không tìm thấy đơn hàng
     </h1>
     ```
     -> Nằm trực tiếp trên `bg-slate-50`, chữ trắng biến mất hoàn toàn, người dùng chỉ thấy màn hình trống trơn.

3. **`src/app/order-success/[orderCode]/page.tsx`** (Trang Bàn giao đơn hàng - các màn hình cảnh báo):
   - **Dòng 50**:
     ```tsx
     <h1 className="text-xl font-bold text-white mb-2">Không tìm thấy đơn hàng</h1>
     ```
   - **Dòng 81**:
     ```tsx
     <h1 className="text-xl font-bold text-white mb-2">Liên kết đơn hàng đã hết hạn</h1>
     ```
   - **Dòng 103**:
     ```tsx
     <h1 className="text-xl font-bold text-white mb-2">Yêu cầu mã xác thực truy cập</h1>
     ```
     -> Cả 3 màn hình trạng thái này render trực tiếp trên `bg-slate-50`, tiêu đề `text-white` bị tàng hình.

4. **`src/app/topup/[depositCode]/page.tsx`** (Trang Quét mã VietQR Nạp tiền):
   - **Dòng 108**: Tiêu đề lỗi khi không tìm thấy lệnh nạp:
     ```tsx
     <div className="max-w-md mx-auto my-12 p-6 rounded-2xl border border-red-500/30 bg-red-500/10 text-center">
       <h2 className="text-lg font-bold text-white mb-2">Không tìm thấy lệnh nạp tiền</h2>
     ```
     -> `text-white` nằm trên nền hồng nhạt `bg-red-500/10`, tương phản cực kém, không đọc được.
   - **Dòng 177**: Tiêu đề trang quét mã thanh toán:
     ```tsx
     <h1 className="text-2xl font-bold text-white">Quét mã VietQR để nạp tiền</h1>
     ```
     -> Nằm trực tiếp trên `bg-slate-50`, tiêu đề biến mất hoàn toàn.

5. **`src/components/SecretDisplay.tsx`** (Thành phần hiển thị Key & Hướng dẫn sử dụng):
   - **Dòng 633 & 644**: Tiêu đề hướng dẫn khi chờ cấp phát đơn Claude & Codex:
     ```tsx
     <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
       <Sparkles className="h-4 w-4 text-indigo-400" />
       <span>Trong lúc đợi, bạn có thể xem trước hướng dẫn kết nối API Claude (Hỗ trợ 5 nền tảng):</span>
     </div>
     ```
     -> Nằm ngoài card, trực tiếp trên nền `bg-slate-50`. `text-slate-200` (`#e2e8f0`) trên nền `#f8fafc` tàng hình 100%.
   - **Dòng 958 & 976**: Tiêu đề hộp hướng dẫn cấu hình Codex & Claude API:
     ```tsx
     <h4 className="text-sm font-bold text-white flex items-center gap-2">
       <Sparkles className="h-4 w-4 text-emerald-400" />
       <span>{instructions.title || "Hướng dẫn cấu hình Codex AI"}</span>
     </h4>
     ```
     ```tsx
     <h4 className="text-sm font-bold text-white flex items-center gap-2">
       <Sparkles className="h-4 w-4 text-indigo-400" />
       <span>{instructions.title}</span>
     </h4>
     ```
     -> Nằm trực tiếp trên nền `bg-slate-50`, `text-white` làm mất chữ hoàn toàn.

---

### 1.3 Nhóm Lỗi 2: Mất Chữ Do Hiệu Ứng Di Chuột (Hover-induced Disappearance)
1. **`src/components/ProductPurchaseBox.tsx`** (Hộp mua hàng tại trang chi tiết sản phẩm):
   - **Dòng 654**: Nút chọn nhanh số lượng (1, 3, 5, 10):
     ```tsx
     className={`h-7 px-2 rounded-lg text-xs font-semibold border transition-all ${
       quantity === n
         ? "border-blue-500 bg-blue-500/10 text-blue-500"
         : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-white"
     }`}
     ```
     -> Ở Light Mode nút có nền sáng `bg-slate-50`. Khi khách hàng di chuột vào để chọn số lượng, class `hover:text-white` làm số lượng chuyển sang màu trắng trên nền sáng, khiến số bị biến mất ngay khi hover!
2. **`src/components/CheckoutClient.tsx`** (Thanh Breadcrumb trang thanh toán):
   - **Dòng 412**:
     ```tsx
     <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors">
       <ArrowLeft className="h-4 w-4" />
       <span>Về trang chủ</span>
     </Link>
     ```
     -> Trên nền sáng `bg-slate-50`, khi di chuột vào chữ "Về trang chủ", `hover:text-white` làm chữ biến thành màu trắng tàng hình.

---

### 1.4 Nhóm Lỗi 3: Màu Chữ Độ Tương Phản Thấp / Khó Đọc Ở Light Mode (Contrast < 3:1)
1. **`src/components/CountdownTimer.tsx`** (Đồng hồ đếm ngược giữ đơn hàng 10 phút):
   - **Dòng 88**: `text-rose-400` trên nền `bg-rose-500/10` (chữ hồng nhạt trên nền hồng nhạt).
   - **Dòng 100**: `border-amber-500/40 bg-amber-500/10 text-amber-300` -> Chữ vàng nhạt `#fcd34d` trên nền vàng nhạt, độ tương phản ~1.3:1 (tiêu chuẩn WCAG AA là >= 4.5:1). Khách hàng gần như không đọc được thời gian còn lại.
   - **Dòng 101**: `border-indigo-500/30 bg-indigo-500/10 text-indigo-300` -> Chữ tím nhạt `#a5b4fc` trên nền sáng, độ tương phản ~1.4:1, rất mờ nhạt.
2. **`src/app/topup/[depositCode]/page.tsx`**:
   - **Dòng 266**: `border-amber-500/30 bg-amber-500/10 text-amber-300` -> Chữ vàng trên nền vàng nhạt.
   - **Dòng 271, 280**: `text-amber-200`, `text-amber-200/80` -> Mờ nhạt, khó đọc.
3. **`src/components/Navbar.tsx`**:
   - **Dòng 145, 156, 167, 178, 189, 200**: Dòng mô tả nhỏ trong menu Hướng Dẫn:
     `<span className="text-[10px] text-slate-400 font-normal">`
     Trong dropdown nền trắng `bg-white/95`, `text-slate-400` có độ tương phản chỉ ~2.9:1, hơi mờ đối với mắt người dùng.

---

### 1.5 Nhóm Lỗi 4: Mất Chữ Đen-Trên-Đen Trong Admin Dashboard (Black on Black in Admin)
- **`src/app/admin/layout.tsx`** (Dòng 146):
  ```tsx
  <div className="min-h-screen bg-[#070b14] text-white flex flex-col md:flex-row ...">
  ```
  Nhưng `AdminLayout` **quên không gán class `dark`** vào container của mình (`<div className="dark min-h-screen bg-[#070b14] ...">`).
- Hậu quả: Khi người dùng/admin đang bật Light Mode trên Storefront rồi vào trang Quản trị Cộng Tác Viên (`src/app/admin/affiliates/page.tsx`):
  - Dòng 95: `<h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">`
  - Dòng 117: `<div className="text-2xl font-black text-slate-900 dark:text-white">`
  - Dòng 193, 197, 204, 208, 306, 319, 325, 353, 357, 399, 409: Các số liệu và tên CTV dùng `text-slate-900 dark:text-white`.
  - Vì không có class `dark`, Tailwind áp dụng `text-slate-900` (đen xám)! Nhưng nền layout admin lại là `#070b14` (đen tối)!
  - **Kết quả**: Toàn bộ chữ và số liệu biến thành màu đen trên nền đen, mất hoàn toàn nội dung!

---

## 2. Logic Chain (Chuỗi suy luận từ dữ liệu tới giải pháp)

1. **Từ Quan sát 1.1**: Hệ thống sử dụng chế độ `darkMode: "class"`. Khi ở Light Mode, mọi phần tử không có class `.dark` bao bọc sẽ hiển thị màu của class gốc (không có tiền tố). Nền mặc định là `bg-slate-50`.
2. **Từ Quan sát 1.2**: Các trang `lookup`, `checkout`, `order-success`, `topup` và component `SecretDisplay` có nhiều thẻ `<h1>`, `<h2>`, `<h4>`, `<div>` dùng class `text-white` hoặc `text-slate-200` đơn lẻ mà không có nền tối bao bọc trực tiếp. Khi kết hợp với nền `bg-slate-50`, chữ trắng hiển thị trên nền sáng dẫn đến mất nội dung 100%.
   - **Suy luận giải pháp**: Cần thay thế toàn bộ các class đơn lẻ này bằng cặp màu điều kiện chuẩn: `text-slate-900 dark:text-white` (hoặc `text-zinc-900 dark:text-white`).
3. **Từ Quan sát 1.3**: Tại `ProductPurchaseBox.tsx:654` và `CheckoutClient.tsx:412`, tác giả đã viết `hover:text-white` thay vì `dark:hover:text-white hover:text-slate-900`.
   - **Suy luận giải pháp**: Đổi thành `hover:text-slate-900 dark:hover:text-white` và bổ sung nền hover tương ứng `hover:bg-slate-200 dark:hover:bg-slate-700`.
4. **Từ Quan sát 1.4**: Các badge cảnh báo và đồng hồ đếm ngược sử dụng các màu cấp 300/400 (như `text-amber-300`, `text-indigo-300`, `text-rose-400`) trên nền trong suốt 10% (`bg-amber-500/10`). Ở Dark Mode màu này rất đẹp, nhưng ở Light Mode thì bị lóa và không đạt chuẩn tương phản WCAG.
   - **Suy luận giải pháp**: Dùng cặp màu: ở Light Mode dùng màu đậm cấp 700/800 (`text-amber-800 dark:text-amber-300`, `text-indigo-700 dark:text-indigo-300`, `text-rose-700 dark:text-rose-400`).
5. **Từ Quan sát 1.5**: Giao diện Admin (`src/app/admin/layout.tsx`) được thiết kế riêng biệt với nền tối `#070b14` đặc trưng của studio MMO, nhưng do thiếu class `dark` tại container gốc của Admin, nên các trang con có class `dark:text-white text-slate-900` như `admin/affiliates` bị kích hoạt màu chữ đen trên nền đen.
   - **Suy luận giải pháp**: Thêm class `dark` vào thẻ bao bọc cấp cao nhất của `AdminLayout` (`<div className="dark min-h-screen bg-[#070b14] ...">`). Thao tác này ngay lập tức khóa an toàn toàn bộ khu vực Admin luôn hiển thị đúng chuẩn Dark Studio, loại bỏ triệt để lỗi đen-trên-đen mà không ảnh hưởng tới toggle của người dùng ngoài Storefront.

---

## 3. Caveats (Các điểm lưu ý & Phạm vi)

1. **Phần Chân trang (Footer)**: Component `src/components/Footer.tsx` được thiết kế có nền tối cố định `bg-[#070b14]` với chữ trắng `text-white` ở cả 2 chế độ (tương tự thiết kế của Stripe, Vercel, Supabase). Vì nền luôn tối nên chữ luôn đọc rõ ràng, không bị lỗi mất chữ.
2. **Các trang chuyên dụng CTV & Hướng dẫn**: Các trang `src/app/ctv/page.tsx`, `src/app/dashboard/affiliate/page.tsx`, `src/app/check-usage/page.tsx`, `src/app/preview/guide/page.tsx` tự bọc nền đen `bg-slate-950` bên ngoài, nên văn bản bên trong không bị mất chữ. Tuy nhiên để hoàn thiện UX, nên bổ sung class `dark` vào container của các trang này để đảm bảo các component con luôn ăn theo theme tối của trang đó.
3. **Phạm vi tác vụ**: Tác vụ này thuộc vai trò khảo sát read-only. Việc chỉnh sửa mã nguồn sẽ do agent triển khai (Implementer) thực hiện sau khi kế hoạch được phê duyệt.

---

## 4. Conclusion & Kế Hoạch Sửa Chữa Chi Tiết (Actionable Fix Blueprint)

Dưới đây là danh sách chi tiết các file và đoạn mã cụ thể cần thay thế:

### Sửa chữa 1: `src/app/lookup/page.tsx`
- **Dòng 120**:
  ```tsx
  // Trước:
  <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Tra cứu đơn hàng</h1>
  // Sau:
  <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Tra cứu đơn hàng</h1>
  ```
- **Dòng 123**:
  ```tsx
  // Trước:
  <p className="mt-2 text-sm text-slate-400 max-w-lg mx-auto">
  // Sau:
  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
  ```
- **Dòng 174**:
  ```tsx
  // Trước:
  <h2 className="text-lg font-bold text-white flex items-center gap-2">
  // Sau:
  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
  ```
- **Dòng 297**:
  ```tsx
  // Trước:
  <h2 className="text-base font-bold text-white flex items-center gap-2">
  // Sau:
  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
  ```
- **Dòng 301**:
  ```tsx
  // Trước:
  <p className="text-xs text-slate-400 mt-0.5">
  // Sau:
  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
  ```

---

### Sửa chữa 2: `src/app/checkout/[orderCode]/page.tsx`
- **Dòng 35**:
  ```tsx
  // Trước:
  <h1 className="text-xl font-bold text-white mb-2">Không tìm thấy đơn hàng</h1>
  // Sau:
  <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Không tìm thấy đơn hàng</h1>
  ```
- **Dòng 38**:
  ```tsx
  // Trước:
  <p className="text-xs sm:text-sm text-slate-400 mb-6">
  // Sau:
  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-6">
  ```

---

### Sửa chữa 3: `src/app/order-success/[orderCode]/page.tsx`
- **Dòng 50, 81, 103**:
  ```tsx
  // Trước:
  <h1 className="text-xl font-bold text-white mb-2">...</h1>
  // Sau:
  <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">...</h1>
  ```
- **Dòng 53, 84, 106**:
  ```tsx
  // Trước:
  <p className="text-xs sm:text-sm text-slate-400 mb-6">...
  // Sau:
  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-6">...
  ```

---

### Sửa chữa 4: `src/app/topup/[depositCode]/page.tsx`
- **Dòng 108**:
  ```tsx
  // Trước:
  <h2 className="text-lg font-bold text-white mb-2">Không tìm thấy lệnh nạp tiền</h2>
  // Sau:
  <h2 className="text-lg font-bold text-rose-800 dark:text-white mb-2">Không tìm thấy lệnh nạp tiền</h2>
  ```
- **Dòng 109**:
  ```tsx
  // Trước:
  <p className="text-sm text-slate-400 mb-6">
  // Sau:
  <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
  ```
- **Dòng 177**:
  ```tsx
  // Trước:
  <h1 className="text-2xl font-bold text-white">Quét mã VietQR để nạp tiền</h1>
  // Sau:
  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Quét mã VietQR để nạp tiền</h1>
  ```
- **Dòng 178**:
  ```tsx
  // Trước:
  <p className="text-sm text-slate-400 mt-1">
  // Sau:
  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
  ```
- **Dòng 266**:
  ```tsx
  // Trước:
  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-300">
  // Sau:
  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300 font-medium">
  ```
- **Dòng 271 & 280**:
  ```tsx
  // Trước:
  className="flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-amber-200 hover:bg-amber-500/30"
  // Sau:
  className="flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-amber-800 dark:text-amber-200 hover:bg-amber-500/30 font-semibold"
  ```

---

### Sửa chữa 5: `src/components/SecretDisplay.tsx`
- **Dòng 633 & 644**:
  ```tsx
  // Trước:
  <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
  // Sau:
  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
  ```
- **Dòng 958 & 976**:
  ```tsx
  // Trước:
  <h4 className="text-sm font-bold text-white flex items-center gap-2">
  // Sau:
  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
  ```

---

### Sửa chữa 6: `src/components/ProductPurchaseBox.tsx`
- **Dòng 654**:
  ```tsx
  // Trước:
  : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-white"
  // Sau:
  : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700"
  ```

---

### Sửa chữa 7: `src/components/CheckoutClient.tsx`
- **Dòng 412**:
  ```tsx
  // Trước:
  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
  // Sau:
  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
  ```

---

### Sửa chữa 8: `src/components/CountdownTimer.tsx`
- **Dòng 88**:
  ```tsx
  // Trước:
  border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400
  // Sau:
  border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400
  ```
- **Dòng 100**:
  ```tsx
  // Trước:
  border-amber-500/40 bg-amber-500/10 text-amber-300 animate-pulse
  // Sau:
  border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 animate-pulse
  ```
- **Dòng 101**:
  ```tsx
  // Trước:
  border-indigo-500/30 bg-indigo-500/10 text-indigo-300
  // Sau:
  border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300
  ```

---

### Sửa chữa 9: `src/components/Navbar.tsx`
- **Dòng 145, 156, 167, 178, 189, 200**:
  ```tsx
  // Trước:
  <span className="text-[10px] text-slate-400 font-normal">
  // Sau:
  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
  ```

---

### Sửa chữa 10: `src/app/admin/layout.tsx`
- **Dòng 146**:
  ```tsx
  // Trước:
  return (
    <div className="min-h-screen bg-[#070b14] text-white flex flex-col md:flex-row antialiased selection:bg-blue-600 selection:text-white">
  // Sau:
  return (
    <div className="dark min-h-screen bg-[#070b14] text-white flex flex-col md:flex-row antialiased selection:bg-blue-600 selection:text-white">
  ```
  *(Việc thêm `dark` vào container của Admin đảm bảo toàn bộ các component và trang con trong admin như `admin/affiliates` luôn render chuẩn theme Dark, loại bỏ 100% lỗi chữ đen trên nền đen).*

---

## 5. Verification Method (Phương pháp kiểm chứng độc lập)

1. **Kiểm tra cú pháp & build**:
   ```powershell
   npm run build
   ```
   Xác nhận bản build Next.js thành công không có lỗi TypeScript hoặc JSX styling.

2. **Chạy bộ kiểm thử tự động**:
   ```powershell
   npm test
   ```
   Xác nhận toàn bộ các bài test Vitest hiện có vẫn vượt qua bình thường.

3. **Kiểm tra trực quan trên trình duyệt (Visual Inspection)**:
   - Mở website tại `http://localhost:3000` với theme Sáng (Light Mode - kiểm tra thẻ `<html>` không có class `.dark`).
   - Truy cập lần lượt các trang:
     1. `/lookup`: Xác nhận tiêu đề "Tra cứu đơn hàng", tiêu đề kết quả tìm kiếm và tiêu đề lịch sử hiển thị rõ nét màu đen xám (`#0f172a`), không còn bị tàng hình màu trắng.
     2. `/products/[slug]`: Di chuột lên các nút chọn số lượng 1, 3, 5, 10 trong hộp mua hàng; xác nhận số vẫn hiển thị rõ ràng, không bị biến thành màu trắng tàng hình.
     3. `/checkout/ORDxxxxxx`: Xác nhận đồng hồ đếm ngược hiển thị chữ màu xanh tím đậm (`text-indigo-700`) hoặc hổ phách đậm (`text-amber-800`), tương phản cao rõ nét. Khi hover nút "Về trang chủ", chữ đổi sang màu đen xám dễ nhìn.
     4. `/order-success/ORDxxxxxx`: Xác nhận các tiêu đề hướng dẫn cấu hình Claude/Codex API và thông báo trong lúc chờ bàn giao hiển thị chữ đen đậm rõ nét.
     5. `/topup/DEPxxxxxx`: Xác nhận tiêu đề "Quét mã VietQR để nạp tiền" hiển thị rõ ràng.
     6. `/admin/affiliates`: Xác nhận số liệu và tiêu đề hiển thị chữ trắng sáng trên nền đen của studio admin, không bị đen-trên-đen.

4. **Điều kiện vô hiệu hóa (Invalidation Conditions)**:
   - Nếu còn bất kỳ phần tử chữ nào có màu `#ffffff` hoặc `#e2e8f0` nằm trực tiếp trên nền `#f8fafc` hoặc `#ffffff` mà không có wrapper màu tối.
   - Nếu tỷ lệ tương phản chữ/nền nhỏ hơn 4.5:1 (chuẩn WCAG AA).
