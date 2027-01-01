import { parseSecretItem, type ParsedSecretCredential } from "@/lib/secret-delivery-parser";

export type GuideStep =
  | string
  | {
      text: string;
      image?: string; // Link ảnh minh họa (link web hoặc /images/...)
      caption?: string; // Chú thích ảnh
    };

export interface InstructionGuide {
  title: string;
  steps: GuideStep[];
  note?: string;
  codeSnippet?: string;
  docsUrl?: string;
  images?: { url: string; title?: string }[];
}

/**
 * Từ điển hướng dẫn sử dụng riêng cho từng gói / sản phẩm.
 * Bạn có thể thêm bất kỳ slug hoặc mã sản phẩm nào vào đây.
 */
export const PRODUCT_GUIDES: Record<string, InstructionGuide> = {
  // ==========================================
  // 1. CÁC GÓI TELEGRAM
  // ==========================================
  telegram: {
    title: "Hướng dẫn nhận & kích hoạt dịch vụ Telegram",
    steps: [
      "Kiểm tra định dạng thông tin bàn giao ở trên (Link mời / Session / Tdata / Bot Token).",
      "Với link mời hoặc bot: Bấm vào link và bấm 'Start' hoặc 'Join Channel/Group'.",
      {
        text: "Với tài khoản Tdata: Tải Telegram Portable trên máy tính, giải nén và chép thư mục tdata vào thư mục Telegram.",
        image: "https://images.unsplash.com/photo-1618401471353-b98aedd04e11?auto=format&fit=crop&w=1200&q=80",
        caption: "Minh họa: Mở thư mục Telegram Desktop và dán thư mục tdata",
      },
      "Với tài khoản Session: Đăng nhập qua công cụ hoặc trình duyệt theo hướng dẫn riêng đính kèm.",
      "Nếu cần nhận mã OTP hoặc hỗ trợ kích hoạt, liên hệ hỗ trợ để được xử lý ngay trong 5 phút.",
    ],
    note: "Khuyến nghị không đăng xuất đột ngột trên nhiều thiết bị trong 24 giờ đầu để tránh checkpoint của Telegram.",
  },

  // ==========================================
  // 2. CÁC GÓI CODEX API
  // ==========================================
    "codex-credit-10usd": {
    title: "Hướng dẫn kích hoạt Codex API & ChatGPT bằng DaiTruong-helper (1-Click)",
    steps: [
      {
        text: "Bước 1 (Dành cho người mới): Cài đặt ứng dụng ChatGPT Desktop hoặc OpenAI Codex từ website chính thức của OpenAI (https://openai.com/chatgpt/download/) nếu máy bạn chưa cài.",
        caption: "Bước 1: Tải và cài đặt phần mềm chính thức từ OpenAI",
      },
      {
        text: "Bước 2: Tải trực tiếp file DaiTruong-helper.exe (Windows) hoặc DaiTruong-helper.command (macOS) tại trang cửa hàng và mở lên (không cần cài đặt).",
        image: "/images/guides/codex/step-1-open.png",
        caption: "Bước 2: Khởi chạy DaiTruong-helper.exe trên máy tính",
      },
      {
        text: "Bước 3: Dán mã API Key (sk-...) được bàn giao ở trên vào ô nhập. Hệ thống tự động xác thực và hiển thị số dư Quota khả dụng.",
        image: "/images/guides/codex/step-2-key.png",
        caption: "Bước 3: Dán mã API Key, hệ thống tự động xác thực số dư Quota",
      },
      {
        text: "Bước 4: Bấm nút 'Kích hoạt Codex'. Tool sẽ tự động thiết lập 100% tệp cấu hình config.toml và auth.json chuẩn xác vào thư mục %USERPROFILE%\\.codex trong 1 giây.",
        image: "/images/guides/codex/step-3-activate.png",
        caption: "Bước 4: Bấm 'Kích hoạt Codex' để tự động cấu hình toàn bộ hệ thống",
      },
      {
        text: "Bước 5: Bấm nút 'Mở ứng dụng' để khởi chạy ngay ChatGPT Desktop / Codex và bắt đầu lập trình AI tốc độ cao.",
        image: "/images/guides/codex/step-4-chatgpt.png",
        caption: "Bước 5: Bấm 'Mở ứng dụng' để bắt đầu sử dụng ngay lập tức",
      },
      "Tùy chọn cấu hình thủ công cho Cursor / VS Code / Cline: Chọn OpenAI Compatible > Điền Base URL: https://daitruongstore.fly.dev/v1 và dán API Key.",
      "Tra cứu hạn mức & lịch sử request thực tế thời gian thực tại: /developer/usage",
    ],
    note: "Hạn mức 5.000.000 quota points bảo lưu vĩnh viễn, tối ưu cho lập trình và ứng dụng ChatGPT qua các mô hình GPT-6 series (Astra, Sol, Luna), OpenAI o3 & o3-mini, o1 & o1-pro, GPT-4.5 High-EQ.",
    docsUrl: "/huong-dan/codex",
  },
    "codex-credit-50usd": {
    title: "Hướng dẫn kích hoạt Codex API & ChatGPT bằng DaiTruong-helper (1-Click)",
    steps: [
      {
        text: "Bước 1 (Dành cho người mới): Cài đặt ứng dụng ChatGPT Desktop hoặc OpenAI Codex từ website chính thức của OpenAI (https://openai.com/chatgpt/download/) nếu máy bạn chưa cài.",
        caption: "Bước 1: Tải và cài đặt phần mềm chính thức từ OpenAI",
      },
      {
        text: "Bước 2: Tải trực tiếp file DaiTruong-helper.exe (Windows) hoặc DaiTruong-helper.command (macOS) tại trang cửa hàng và mở lên (không cần cài đặt).",
        image: "/images/guides/codex/step-1-open.png",
        caption: "Bước 2: Khởi chạy DaiTruong-helper.exe trên máy tính",
      },
      {
        text: "Bước 3: Dán mã API Key (sk-...) được bàn giao ở trên vào ô nhập. Hệ thống tự động xác thực và hiển thị số dư Quota khả dụng.",
        image: "/images/guides/codex/step-2-key.png",
        caption: "Bước 3: Dán mã API Key, hệ thống tự động xác thực số dư Quota",
      },
      {
        text: "Bước 4: Bấm nút 'Kích hoạt Codex'. Tool sẽ tự động thiết lập 100% tệp cấu hình config.toml và auth.json chuẩn xác vào thư mục %USERPROFILE%\\.codex trong 1 giây.",
        image: "/images/guides/codex/step-3-activate.png",
        caption: "Bước 4: Bấm 'Kích hoạt Codex' để tự động cấu hình toàn bộ hệ thống",
      },
      {
        text: "Bước 5: Bấm nút 'Mở ứng dụng' để khởi chạy ngay ChatGPT Desktop / Codex và bắt đầu lập trình AI tốc độ cao.",
        image: "/images/guides/codex/step-4-chatgpt.png",
        caption: "Bước 5: Bấm 'Mở ứng dụng' để bắt đầu sử dụng ngay lập tức",
      },
      "Tùy chọn cấu hình thủ công cho Cursor / VS Code / Cline: Chọn OpenAI Compatible > Điền Base URL: https://daitruongstore.fly.dev/v1 và dán API Key.",
      "Tra cứu hạn mức & lịch sử request thực tế thời gian thực tại: /developer/usage",
    ],
    note: "Hạn mức 25.000.000 quota points bảo lưu vĩnh viễn, tối ưu cho lập trình và ứng dụng ChatGPT qua các mô hình GPT-6 series (Astra, Sol, Luna), OpenAI o3 & o3-mini, o1 & o1-pro, GPT-4.5 High-EQ.",
    docsUrl: "/huong-dan/codex",
  },

  // ==========================================
  // 3. CÁC GÓI CLAUDE API & CLAUDE CODE
  // ==========================================
  "claude-api": {
    title: "Hướng dẫn cấu hình API Claude (Hỗ trợ cả 5 nền tảng)",
    steps: [
      "Sao chép Claude API Key / Token ở trên (bắt đầu bằng 'sk-...'). Mã này dùng chung được cho cả 5 công cụ bên dưới.",
      {
        text: "1. VS Code & Claude Code CLI: Cài npm install -g @anthropic-ai/claude-code, cấu hình file settings.json với Base URL https://daitruongstore.fly.dev/gw.",
        caption: "Tự động hóa lập trình trực tiếp trong Terminal của VS Code",
      },
      {
        text: "2. Claude AI Desktop (1-Click DaiTruong-helper v3.0): Tải DaiTruong-helper.exe (Windows) hoặc DaiTruong-helper.command (macOS) > Chọn tab Claude Desktop > Dán API Key > Bấm Kích hoạt. Tool tự động kiểm tra hạn mức, cấu hình và tự mở khóa tính năng Import chat từ Claude.ai. Xem hướng dẫn tại /huong-dan/api-claude.",
        caption: "Ứng dụng desktop chính thức của Claude trên PC/Mac",
      },
      {
        text: "3. OpenClaw Agent: Khởi tạo openclaw onboard --install-daemon, dán cấu hình vào ~/.openclaw/openclaw.json để chạy Claude Opus 5.5 & Sonnet 5.5 (Thế hệ Claude 5.5 & 5.6).",
        caption: "Framework AI Agent chạy ngầm đa nhiệm",
      },
      {
        text: "4. Open Design Gateway (Thiết kế Web): Truy cập design.gwai.cloud > Nhập Username, Password và dán API Key để tạo giao diện website trực tiếp trên trình duyệt.",
        caption: "Sinh code và thiết kế giao diện bằng Claude trên web",
      },
      {
        text: "5. Cursor & Windsurf: Settings > Models > Override Base URL theo đường dẫn được cấp trong đơn hàng > Dán API Key.",
        caption: "Soạn thảo code AI với Composer và Autocomplete mượt mà",
      },
    ],
    note: "Xem trung tâm hướng dẫn trực quan đầy đủ với bộ cấu hình tự động 1-Click tại đường dẫn /huong-dan/api-claude. Tuyệt đối không chia sẻ hoặc commit API Key lên GitHub công khai.",
    docsUrl: "/huong-dan/api-claude",
  },

  // ==========================================
  // 4. CÁC GÓI CURSOR PRO
  // ==========================================
  "cursor-pro": {
    title: "Hướng dẫn kích hoạt & Đăng nhập Cursor Pro",
    steps: [
      "Mở phần mềm Cursor trên máy tính (cursor.com).",
      "Bấm vào biểu tượng Cài đặt bánh răng (Settings) góc trên bên phải.",
      "Đăng nhập tài khoản được cấp hoặc dán API Key vào mục Models tương ứng.",
      "Tận hưởng tính năng Cursor Composer và Tab Autocomplete không giới hạn.",
    ],
    note: "Không chia sẻ tài khoản cho người khác để tránh bị khóa giới hạn thiết bị.",
  },

  // ==========================================
  // 5. CÁC GÓI KEY WINDOWS / OFFICE
  // ==========================================
  "windows-11-pro": {
    title: "Hướng dẫn kích hoạt Key Windows 11 Pro",
    steps: [
      "Bấm phím Windows, mở Cài đặt (Settings) > Chọn System > Activation.",
      "Chọn 'Change product key' (Thay đổi khóa sản phẩm).",
      "Dán mã bản quyền 25 ký tự được cấp ở trên vào ô và bấm 'Next' > 'Activate'.",
      "Khởi động lại máy tính nếu được yêu cầu để hoàn tất cập nhật tính năng Pro.",
    ],
    note: "Key bản quyền kỹ thuật số chính hãng vĩnh viễn gắn liền với mainboard máy tính.",
  },
  "office-365": {
    title: "Hướng dẫn đăng nhập & Cài đặt Office 365",
    steps: [
      "Truy cập trang chủ chính thức: https://portal.office.com",
      "Đăng nhập bằng tài khoản và mật khẩu được cung cấp ở trên.",
      "Đổi mật khẩu mới ở lần đăng nhập đầu tiên theo yêu cầu của Microsoft.",
      "Bấm nút 'Cài đặt ứng dụng' (Install apps) để tải bộ Office đầy đủ về máy tính.",
    ],
    note: "Lưu kỹ mật khẩu mới đã đổi để sử dụng cho các lần đăng nhập sau.",
  },

  // ==========================================
  // 6. CÁC GÓI CAPCUT PRO
  // ==========================================
  capcut: {
    title: "Hướng dẫn đăng nhập & Sử dụng CapCut Pro",
    steps: [
      "Mở ứng dụng CapCut trên máy tính (PC/Mac), điện thoại (iOS/Android) hoặc truy cập https://www.capcut.com",
      "Bấm 'Đăng nhập' (Sign In) > Chọn phương thức 'Đăng nhập bằng Email' (Sign in with Email / Tiếp tục với Email).",
      "Nhập Email và Mật khẩu được cung cấp ở trên để vào tài khoản.",
      "Kiểm tra biểu tượng 'Pro' trên hồ sơ tài khoản: bạn đã có thể xuất video 4K, dùng hiệu ứng Pro, xóa phông nền AI, tạo phụ đề tự động và lưu trữ đám mây.",
    ],
    note: "Tài khoản bảo hành Full thời hạn (BHF). Tuyệt đối không thay đổi email, mật khẩu hoặc liên kết tài khoản để đảm bảo quyền lợi bảo hành.",
  },

  // ==========================================
  // 7. CÁC GÓI MEITU VIP
  // ==========================================
  meitu: {
    title: "Hướng dẫn đăng nhập & Sử dụng Meitu VIP",
    steps: [
      "Bước 1: Mở ứng dụng Meitu trên điện thoại (iOS / Android) -> vào mục 'Tôi' (Me / Hồ sơ) -> chọn 'Đăng nhập bằng số điện thoại / mật khẩu'.",
      "Bước 2: Chọn đúng mã vùng điện thoại (+86, +852...) đi kèm trong tài khoản được bàn giao, sau đó nhập Số điện thoại và Mật khẩu để đăng nhập.",
      "Bước 3: Sau khi vào VIP, giữ đăng nhập cố định trên 01 thiết bị duy nhất để tận hưởng trọn bộ bộ lọc VIP, làm nét ảnh AI, xóa vật thể và xuất video HD/4K.",
    ],
    note: "LƯU Ý BẢO HÀNH MEITU VIP: Vui lòng đăng nhập ngay sau khi nhận, chỉ sử dụng cố định trên 01 thiết bị, KHÔNG đổi mật khẩu và KHÔNG đăng xuất để tránh mất phiên VIP.",
  },

  // ==========================================
  // 8. CÁC GÓI GEMINI PRO & GOOGLE DRIVE 5TB 18 THÁNG
  // ==========================================
  "gemini-advanced-18-thang": {
    title: "Hướng dẫn kích hoạt Gói Gemini Pro & Google Drive 5TB 18 Tháng",
    steps: [
      "Sao chép (copy) đường link kích hoạt nhận được sau khi thanh toán thành công (link có dạng https://gemini.serviceactivation.in/... hoặc geminiactivation.com).",
      "Mở trình duyệt trên máy tính hoặc điện thoại, đảm bảo đang đăng nhập sẵn tài khoản Google (Gmail) chính chủ bạn muốn nâng cấp.",
      "Dán (paste) đường link vào thanh địa chỉ của trình duyệt rồi nhấn Enter / Truy cập.",
      "Tại giao diện kích hoạt Google One, nhấn nút 'Chấp nhận ưu đãi' (Claim Offer) để hoàn tất nhận gói 18 tháng trực tiếp vào tài khoản.",
      "Kiểm tra dung lượng 5TB tại one.google.com và truy cập gemini.google.com để sử dụng mô hình Gemini 4 Argon & Gemini 3.8 Flash (2M Context) với đầy đủ tính năng AI tiên tiến nhất.",
      "Tùy chọn: Vào Google One bật tính năng 'Chia sẻ với gia đình' (Family Sharing) để mời thêm tối đa 5 thành viên khác cùng dùng chung bộ nhớ 5TB.",
    ],
    note: "⚠️ LƯU Ý QUAN TRỌNG: Link chỉ có hiệu lực kích hoạt trong vòng 12 giờ kể từ thời điểm giao đơn. Sau 12 giờ link sẽ tự động hết hạn, shop xin phép từ chối xử lý và không hỗ trợ các trường hợp kích hoạt trễ. Quý khách vui lòng kích hoạt ngay khi nhận link.",
  },

  "up-gemini-pro-5tb-12-thang-chinh-chu-kbh": {
    title: "Hướng dẫn nghiệm thu Gói Gemini Pro & Google One 5TB 12 Tháng Chính Chủ",
    steps: [
      "Quản trị viên đã đăng nhập và nâng cấp trực tiếp gói 5TB vào tài khoản của bạn.",
      "Truy cập https://drive.google.com/settings/storage để kiểm tra dung lượng 5.000GB (5TB) đã kích hoạt thành công.",
      "Truy cập https://gemini.google.com để sử dụng Gemini Pro cùng mô hình Gemini 4 Argon & Gemini 3.8 Flash trong Google Antigravity & AI Studio.",
      "Tùy chọn tạo nhóm gia đình: Truy cập https://myaccount.google.com/family/details để mời tối đa 5 Gmail khác cùng hưởng quyền lợi 5TB.",
      "Bảo mật tài khoản: Nếu bạn cung cấp Gmail chính, hãy truy cập https://myaccount.google.com/signinoptions/password để đổi lại mật khẩu ngay lập tức.",
    ],
    note: "Gói KBH (Không bảo hành sau khi quý khách đã nghiệm thu thành công dung lượng 5TB).",
  },

  "gemini-pro-5tb-1-nam-slot-chinh-chu": {
    title: "Hướng dẫn kích hoạt Slot Gemini Pro & Google One 5TB 1 Năm Chính Chủ",
    steps: [
      "Nhập chính xác địa chỉ Gmail chính chủ bạn muốn nâng cấp ở khung đặt hàng (không cần mật khẩu, không bắt buộc trùng email đăng ký tài khoản).",
      "Sau khi thanh toán, hệ thống tự động gửi lời mời tham gia nhóm Google One Family 5TB về Gmail bạn đã nhập (hoặc cấp đường link kích hoạt trực tiếp trên màn hình đơn hàng) trong khoảng 15 – 60 phút.",
      "Mở hộp thư Gmail của bạn (kiểm tra cả mục Quảng cáo / Thư rác), tìm thư mời từ Google Families và bấm 'Chấp nhận lời mời' (Accept Invitation).",
      "Truy cập https://gemini.google.com và https://one.google.com để kiểm tra 5TB lưu trữ cùng mô hình Gemini 4 Argon & Gemini 3.8 Flash.",
    ],
    note: "Bảo hành 3 tháng 1 đổi 1 chu đáo. Lưu ý: trong 12 tháng qua Gmail của bạn chưa từng đổi nhóm Google Family quá 1 lần để tránh bị Google giới hạn nhận lời mời.",
  },

  "tai-khoan-gemini-pro-argon-4-chu-family-3-thang": {
    title: "Hướng dẫn đăng nhập Tài khoản Gemini Pro 5TB (Chủ Family Mời 5 Gmail)",
    steps: [
      "Mở trình duyệt ẩn danh (Incognito) hoặc hồ sơ Chrome mới, truy cập https://accounts.google.com",
      "Đăng nhập bằng thông tin tài khoản được cấp (Gmail | Mật khẩu).",
      "Nếu Google yêu cầu xác minh 2 bước (2FA), hãy copy mã 2FA 16 ký tự và dán vào 2fa.live để lấy mã OTP 6 số điền vào.",
      "Nếu Google hỏi Mail khôi phục, chọn 'Xác nhận email khôi phục' và điền địa chỉ Mail khôi phục được cấp kèm theo.",
      "Truy cập https://gemini.google.com để sử dụng Gemini Pro & Gemini 4 Argon trong Google Antigravity & AI Studio.",
      "Chia sẻ cho người thân: Truy cập https://myaccount.google.com/family/details, bạn là Family Manager, bấm 'Mời thành viên' và nhập tối đa 5 Gmail cá nhân để cùng dùng chung quyền lợi 5TB.",
    ],
    note: "Bảo hành 1 tuần 1 đổi 1. Tài khoản của shop cấp, bạn là chủ Family có quyền add thêm tối đa 5 người.",
  },

  // ==========================================
  // YOUTUBE PREMIUM
  // ==========================================
  "youtube-premium-1-thang": {
    title: "Hướng dẫn kích hoạt YouTube Premium 1 Tháng (Email Chính Chủ)",
    steps: [
      "Mở hộp thư Gmail của bạn (kiểm tra cả hộp thư chính, mục Quảng cáo và Thư rác).",
      "Tìm email từ Google Families hoặc YouTube với tiêu đề 'Lời mời tham gia nhóm gia đình' (Invitation to join family).",
      "Nhấp vào nút 'Chấp nhận lời mời' (Accept Invitation) trong email.",
      "Google sẽ chuyển sang màn hình xác nhận tham gia nhóm gia đình, bạn bấm Tiếp tục để hoàn tất.",
      "Mở YouTube hoặc app YouTube Music, kiểm tra logo YouTube đã chuyển thành Premium. Tận hưởng xem video không quảng cáo và nghe nhạc tắt màn hình!",
    ],
    note: "Bảo hành 1 đổi 1 suốt 30 ngày sử dụng. Quý khách lưu ý trong 12 tháng qua Gmail chưa đổi nhóm gia đình Google quá 1 lần.",
  },

  "youtube-premium-1-nam": {
    title: "Hướng dẫn kích hoạt YouTube Premium 1 Năm (Email Chính Chủ)",
    steps: [
      "Mở hộp thư Gmail của bạn (kiểm tra cả hộp thư chính, mục Quảng cáo và Thư rác).",
      "Tìm email từ Google Families hoặc YouTube với tiêu đề 'Lời mời tham gia nhóm gia đình' (Invitation to join family).",
      "Nhấp vào nút 'Chấp nhận lời mời' (Accept Invitation) trong email.",
      "Google sẽ chuyển sang màn hình xác nhận tham gia nhóm gia đình, bạn bấm Tiếp tục để hoàn tất.",
      "Mở YouTube hoặc app YouTube Music, kiểm tra logo YouTube đã chuyển thành Premium. Tận hưởng xem video không quảng cáo và nghe nhạc tắt màn hình!",
    ],
    note: "Bảo hành 1 đổi 1 suốt 12 tháng sử dụng. Quý khách lưu ý trong 12 tháng qua Gmail chưa đổi nhóm gia đình Google quá 1 lần.",
  },

  "youtube-premium-6-thang": {
    title: "Hướng dẫn kích hoạt YouTube Premium 6 Tháng (Email Chính Chủ)",
    steps: [
      "Mở hộp thư Gmail của bạn (kiểm tra cả hộp thư chính, mục Quảng cáo và Thư rác).",
      "Tìm email từ Google Families hoặc YouTube với tiêu đề 'Lời mời tham gia nhóm gia đình' (Invitation to join family).",
      "Nhấp vào nút 'Chấp nhận lời mời' (Accept Invitation) trong email.",
      "Google sẽ chuyển sang màn hình xác nhận tham gia nhóm gia đình, bạn bấm Tiếp tục để hoàn tất.",
      "Mở YouTube hoặc app YouTube Music, kiểm tra logo YouTube đã chuyển thành Premium. Tận hưởng xem video không quảng cáo và nghe nhạc tắt màn hình!",
    ],
    note: "Bảo hành 1 đổi 1 suốt 6 tháng sử dụng. Quý khách lưu ý trong 12 tháng qua Gmail chưa đổi nhóm gia đình Google quá 1 lần.",
  },

  // ==========================================
  // 10. XINGTU (TỈNH TÚ) VIP
  // ==========================================
  "xingtu-vip-30-ngay": {
    title: "Hướng dẫn đăng nhập & kích hoạt Xingtu (醒图) VIP",
    steps: [
      "Tải ứng dụng Xingtu (醒图) trên App Store (cần chuyển vùng Trung Quốc nếu dùng iOS) hoặc cài file APK / CH Play trên Android.",
      "Mở app Xingtu > Chọn màn hình đăng nhập > Chạm vào mã vùng +86 rồi đổi sang +1 (Hoa Kỳ / US).",
      "Mở link OTP nhận được tại đơn hàng > Bấm sao chép số điện thoại (+1...) rồi dán vào ô đăng nhập của app.",
      "Tích chọn đồng ý điều khoản dịch vụ > Bấm 'Gửi mã xác minh' (Get Code).",
      "Quay lại trang link OTP, bấm làm mới (F5) trình duyệt để lấy mã 4-6 số > Nhập mã vào app để đăng nhập thành công VIP.",
    ],
    note: "Tài khoản bảo hành Full thời hạn (1 đổi 1 nếu mất VIP). QUY ĐỊNH BẮT BUỘC: Chỉ dùng trên 1 máy duy nhất. Tuyệt đối không đăng nhập máy thứ 2, không đăng xuất, không xóa app để duy trì quyền lợi bảo hành.",
  },

  // ==========================================
  // 11. QUIZLET PLUS TEACHER
  // ==========================================
  "quizlet-plus-1-thang": {
    title: "Hướng dẫn đăng nhập & sử dụng Quizlet Plus (Gói Teacher)",
    steps: [
      "Truy cập website chính thức https://quizlet.com/ hoặc mở ứng dụng Quizlet trên iOS / Android.",
      "Đăng nhập bằng thông tin Email và Mật khẩu được cung cấp ở trên.",
      "Kiểm tra huy hiệu Plus/Teacher: Tận hưởng học tập 100% không quảng cáo, mở khóa toàn bộ chế độ Learn, Test thông minh.",
      "Thoải mái tạo bộ thẻ ghi nhớ (Flashcard) không giới hạn, tạo lớp học và giao bài ôn tập cho học viên.",
    ],
    note: "Bảo hành Full 30 ngày 1 đổi 1. Vui lòng không chia sẻ tài khoản cho người khác để tránh checkpoint bảo mật.",
  },

  // ==========================================
  // 12. PHOTOROOM MAX 7 NGÀY
  // ==========================================
  "photoroom-max-7-ngay": {
    title: "Hướng dẫn đăng nhập & kích hoạt Photoroom Max",
    steps: [
      "Truy cập https://www.photoroom.com/ hoặc tải ứng dụng Photoroom trên điện thoại.",
      "Đăng nhập bằng Email và Mật khẩu được cung cấp ở trên.",
      "Trải nghiệm full tính năng gói Max: Tự động xóa phông nền AI siêu nét chuẩn từng sợi tóc, tạo nền studio sản phẩm chuyên nghiệp cho Shopee, TikTok Shop, Lazada.",
      "Xuất ảnh chất lượng cao 4K không dính watermark (logo).",
    ],
    note: "Bảo hành Full 7 ngày 1 đổi 1 nếu phát sinh lỗi trong quá trình sử dụng.",
  },

  // ==========================================
  // 9. CÁC GÓI ADOBE CREATIVE CLOUD ALL APPS
  // ==========================================
  "adobe-full-apps-1-thang": {
    title: "Hướng dẫn đăng nhập & kích hoạt Adobe Full Apps 1 Tháng",
    steps: [
      "Truy cập ứng dụng Adobe Creative Cloud Desktop trên máy tính hoặc vào https://creativecloud.adobe.com/.",
      "Đăng nhập bằng thông tin Email và Mật khẩu được cung cấp ở trên.",
      "Tài khoản sử dụng được đồng thời trên 2 thiết bị (Windows, macOS, iPad).",
      "Tải và cài đặt thoải mái hơn 20+ ứng dụng chính hãng: Photoshop, Illustrator, Premiere Pro, After Effects, Acrobat Pro, Lightroom...",
      "Sử dụng đầy đủ tính năng AI (Generative Fill, Firefly) và cập nhật phiên bản mới nhất từ Adobe.",
    ],
    note: "Tài khoản cấp sẵn bảo hành Full 30 ngày (1 đổi 1 nếu lỗi). Vui lòng KHÔNG thay đổi email đăng nhập của tài khoản để duy trì chế độ bảo hành.",
  },

  // ==========================================
  // 14. CHATGPT PLUS 1 THÁNG (TIẾT KIỆM - BH 24H)
  // ==========================================
  "chatgpt-plus-1-thang": {
    title: "Hướng dẫn đăng nhập & Quy định sử dụng ChatGPT Plus (Gói Tiết Kiệm - BH 24H)",
    steps: [
      {
        text: "Bước 1: Truy cập website chính thức https://chatgpt.com hoặc mở ứng dụng ChatGPT chính thức trên iOS / Android / macOS / Windows.",
        caption: "Bước 1: Mở trình duyệt và truy cập trang chính thức của OpenAI",
      },
      {
        text: "Bước 2: Bấm nút 'Log in' và nhập thông tin Email | Mật khẩu được cung cấp ở bảng bàn giao phía trên. Nếu hệ thống yêu cầu mã xác thực 2FA: Sao chép mã 2FA Secret được cấp ở trên, mở https://2fa.live và dán vào để lấy mã OTP 6 số đăng nhập.",
        caption: "Bước 2: Đăng nhập tài khoản & lấy mã OTP 2FA nếu cần",
      },
      {
        text: "Bước 3: Sau khi đăng nhập, kiểm tra huy hiệu 'ChatGPT Plus' ở góc trái hoặc vào Settings > Subscription để xác nhận gói hoạt động.",
        caption: "Bước 3: Xác nhận trạng thái Plus bản quyền",
      },
      {
        text: "Bước 4: Trải nghiệm toàn bộ mô hình Frontier AI: GPT-6 series (Astra, Sol, Luna), OpenAI o3, o1, GPT-4.5 High-EQ, tạo ảnh DALL·E 3, Canvas và Advanced Voice.",
        caption: "Bước 4: Sử dụng đầy đủ tính năng cao cấp của OpenAI",
      },
    ],
    note: "QUY ĐỊNH BẢO HÀNH (GÓI TIẾT KIỆM): Bảo hành đăng nhập & kiểm tra Plus chuẩn trong 24H đầu (1 đổi 1 ngay nếu sai pass hoặc không có Plus). Sau 24H hết thời hạn bảo hành đăng nhập (không bảo hành tụt Plus hoặc đợt quét tài khoản từ OpenAI sau 24h). Quý khách cần bảo hành trọn vẹn 30 ngày vui lòng chọn gói Full 30 Ngày.",
    docsUrl: "https://help.openai.com",
  },

  // ==========================================
  // 15. CHATGPT PLUS 1 THÁNG BHF (BẢO HÀNH FULL 30 NGÀY)
  // ==========================================
  "chatgpt-plus-1-thang-bhf": {
    title: "Hướng dẫn đăng nhập & Quy định sử dụng ChatGPT Plus (Bảo Hành Full 30 Ngày - BHF)",
    steps: [
      {
        text: "Bước 1: Truy cập website chính thức https://chatgpt.com hoặc mở ứng dụng ChatGPT chính thức trên iOS / Android / macOS / Windows.",
        caption: "Bước 1: Mở trình duyệt và truy cập trang chính thức của OpenAI",
      },
      {
        text: "Bước 2: Bấm nút 'Log in' và nhập thông tin Email | Mật khẩu được cung cấp ở bảng bàn giao phía trên. Nếu hệ thống yêu cầu mã xác thực 2FA: Sao chép mã 2FA Secret được cấp ở trên, mở https://2fa.live và dán vào để lấy mã OTP 6 số đăng nhập.",
        caption: "Bước 2: Đăng nhập tài khoản & lấy mã OTP 2FA nếu cần",
      },
      {
        text: "Bước 3: Sau khi đăng nhập, kiểm tra huy hiệu 'ChatGPT Plus' ở góc trái hoặc vào Settings > Subscription để xác nhận gói hoạt động.",
        caption: "Bước 3: Xác nhận trạng thái Plus bản quyền",
      },
      {
        text: "Bước 4: Trải nghiệm toàn bộ mô hình Frontier AI: GPT-6 series (Astra, Sol, Luna), OpenAI o3, o1, GPT-4.5 High-EQ, tạo ảnh DALL·E 3, Canvas và Advanced Voice.",
        caption: "Bước 4: Sử dụng đầy đủ tính năng cao cấp của OpenAI",
      },
    ],
    note: "ĐIỀU KIỆN BẢO HÀNH CAO CẤP (BHF 30 NGÀY): Bảo hành 1 ĐỔI 1 trọn vẹn 30 ngày nếu tài khoản mất gói Plus hoặc lỗi trong suốt thời gian sử dụng. TỪ CHỐI BẢO HÀNH nếu: tự ý đổi Email tài khoản; tự ý bấm hủy gói (Cancel Subscription) trong phần Billing; vi phạm chính sách OpenAI (spam bot, tạo nội dung NSFW/18+, bạo lực khiến OpenAI đình chỉ/khóa nick); hoặc dùng kèm tool ngoài (9Router, proxy/bot xoay Codex).",
    docsUrl: "https://help.openai.com",
  },

  "chatgpt-plus-1-thang-bh7d": {
    title: "Hướng dẫn đăng nhập ChatGPT Plus 1 Tháng Riêng Tư (Bảo Hành 7 Ngày)",
    steps: [
      "Bước 1: Truy cập https://chatgpt.com hoặc mở app ChatGPT chính thức rồi chọn 'Log in'.",
      "Bước 2: Nhập Email và Mật khẩu trong ô bàn giao phía trên; nếu hệ thống hỏi mã 2FA 6 số, sao chép chuỗi 2FA Secret và dán vào https://2fa.live để lấy mã OTP.",
      "Bước 3: Kiểm tra huy hiệu 'ChatGPT Plus' ở góc trái màn hình để trải nghiệm đầy đủ GPT-6 series (Astra, Sol, Luna), OpenAI o3, o1, GPT-4.5 High-EQ, Canvas và Advanced Voice.",
    ],
    note: "CHÍNH SÁCH BẢO HÀNH 7 NGÀY: Bảo hành 1 đổi 1 trong 7 ngày đầu nếu tài khoản mất gói Plus hoặc lỗi đăng nhập. Khuyến nghị giữ nguyên cài đặt bảo mật mặc định để không bị yêu cầu xác minh email ngoài ý muốn và không dùng tool/bot bên thứ 3.",
    docsUrl: "https://chatgpt.com",
  },

  "chatgpt-plus-1-thang-kbh": {
    title: "Hướng dẫn đăng nhập ChatGPT Plus 1 Tháng Trải Nghiệm (Gói Không Bảo Hành - KBH)",
    steps: [
      "Bước 1: Truy cập https://chatgpt.com hoặc mở app ChatGPT chính thức, bấm 'Log in' và nhập trực tiếp Email | Mật khẩu ở khung bàn giao (TUYỆT ĐỐI KHÔNG bấm 'Continue with Google' hoặc Apple).",
      "Bước 2: Nếu hệ thống yêu cầu mã OTP 6 số, sao chép chuỗi 2FA Secret được cấp ở trên, mở https://2fa.live dán vào để lấy mã đăng nhập ngay.",
      "Bước 3: Sau khi vào được tài khoản, kiểm tra huy hiệu 'ChatGPT Plus' ở góc trái để sử dụng GPT-6 series (Astra, Sol, Luna), GPT-5 Reasoning, OpenAI o3/o1 và GPT-4.5 High-EQ.",
      "Bước 4: Khuyến nghị vào Settings > Security thêm Passkey cá nhân để tiện đăng nhập lại về sau và sao lưu các đoạn chat quan trọng.",
    ],
    note: "LƯU Ý GÓI TRẢI NGHIỆM (KBH - KHÔNG BẢO HÀNH): Hỗ trợ kiểm tra & bao đăng nhập đúng tài khoản có ChatGPT Plus trong 1–2 giờ đầu kể từ khi nhận đơn. Sau khi đăng nhập thành công không bảo hành trường hợp tụt Plus giữa kỳ hoặc khóa tài khoản do tự đổi thông tin/vi phạm chính sách OpenAI; nếu cần dùng ổn định lâu dài nên chọn gói ChatGPT Plus BHF 30 Ngày.",
    docsUrl: "https://chatgpt.com",
  },

  "slot-chatgpt-business-1-thang": {
    title: "Hướng dẫn tham gia Slot ChatGPT Business X2 Quota Chính Chủ (BHF 30 Ngày)",
    steps: [
      "Bước 1: Không cần cung cấp mật khẩu — sau khi thanh toán, hệ thống tự động gửi lời mời (Auto Add) tham gia Workspace ChatGPT Business tới đúng địa chỉ Email bạn đã điền khi đặt hàng.",
      "Bước 2: Mở hộp thư Email của bạn (kiểm tra cả mục Quảng cáo / Spam), tìm thư tiêu đề 'Invitation to join ChatGPT Business' và bấm nút 'Join workspace'.",
      "Bước 3: Đăng nhập https://chatgpt.com bằng chính Email cá nhân của bạn -> bấm biểu tượng góc trên bên trái để chuyển sang Workspace 'Business' -> sử dụng X2 Quota GPT-6 series, OpenAI o3/o1, GPT-4.5 High-EQ với dữ liệu riêng tư không bị dùng huấn luyện AI.",
    ],
    note: "BẢO HÀNH FULL 30 NGÀY (BHF): Bảo hành 1 đổi 1 / cấp lại slot trọn vẹn suốt 30 ngày sử dụng. Toàn bộ lịch sử chat và dữ liệu thuộc tài khoản chính chủ của bạn.",
    docsUrl: "https://chatgpt.com",
  },

  "slot-chatgpt-business-1-thang-bh24h": {
    title: "Hướng dẫn tham gia Slot ChatGPT Business X2 Quota Chính Chủ (Tiết Kiệm - BH 24H)",
    steps: [
      "Bước 1: Không cần cung cấp mật khẩu — hệ thống tự động gửi lời mời tham gia Workspace ChatGPT Business về đúng địa chỉ Email bạn nhập lúc đặt hàng.",
      "Bước 2: Mở hộp thư Email (kiểm tra cả Spam / Quảng cáo), tìm thư 'Invitation to join ChatGPT Business' và bấm 'Join workspace'.",
      "Bước 3: Truy cập https://chatgpt.com bằng Email cá nhân của bạn, chọn chuyển sang Workspace Business ở góc trên bên trái để dùng X2 Quota toàn bộ model cao cấp.",
    ],
    note: "BẢO HÀNH TIẾT KIỆM 24H: Hỗ trợ kiểm tra, gửi lại lời mời hoặc đổi slot trong 24 giờ đầu kể từ khi nhận đơn. Nếu cần bảo hành trọn vẹn 30 ngày, bạn có thể chọn gói Slot ChatGPT Business BHF 30 Ngày.",
    docsUrl: "https://chatgpt.com",
  },

  "chatgpt-business-admin-5-slot-1-thang": {
    title: "Hướng dẫn quản trị Tài Khoản Admin ChatGPT Business 5 Slot X2 Quota (1 Tháng)",
    steps: [
      "Bước 1: Truy cập https://chatgpt.com và đăng nhập bằng Email | Mật khẩu | 2FA (lấy mã 6 số tại https://2fa.live) được bàn giao ở trên.",
      "Bước 2: Ngay sau khi đăng nhập thành công, vào Settings -> Security để chủ động đổi Mật khẩu và cập nhật 2FA cá nhân nhằm bảo vệ toàn quyền quản trị Workspace.",
      "Bước 3: Bấm vào biểu tượng Workspace ở góc trái -> chọn 'Manage workspace' -> mục 'Members' -> bấm 'Invite members' để nhập Email và mời tối đa 4 thành viên khác (tổng 5 slot chính chủ dùng X2 Quota).",
    ],
    note: "BẢO HÀNH 24H ĐẦU: Bảo hành đăng nhập chuẩn quyền Admin Workspace 5 Slot trong 24 giờ đầu kể từ lúc nhận đơn. Vui lòng đổi mật khẩu và 2FA ngay sau khi nhận tài khoản để tự bảo quản tuyệt đối.",
    docsUrl: "https://chatgpt.com",
  },

  // ==========================================
  // 16. KEY HMA VPN BẢN QUYỀN 1 THÁNG
  // ==========================================
  "key-hma-vpn-1-thang": {
    title: "Hướng dẫn kích hoạt License Key HMA VPN (HideMyAss)",
    steps: [
      {
        text: "Bước 1: Tải và cài đặt ứng dụng HMA VPN chính thức tại https://www.hidemyass.com/installation-files (hỗ trợ Windows, Android, macOS).",
        caption: "Bước 1: Tải ứng dụng HMA VPN chính hãng",
      },
      {
        text: "Bước 2: Mở ứng dụng HMA VPN > Chọn biểu tượng Cài đặt / Tài khoản (Account) > Chọn 'Enter License Key' (Nhập khóa bản quyền).",
        caption: "Bước 2: Chọn mục nhập License Key trong phần mềm",
      },
      {
        text: "Bước 3: Sao chép mã Key được cấp ở trên và dán vào ô kích hoạt > Bấm 'Activate' để hoàn tất.",
        caption: "Bước 3: Kích hoạt thành công bản quyền 5 thiết bị",
      },
      {
        text: "Bước 4: Chọn máy chủ tại hơn 190+ quốc gia và bấm 'Connect' để fake IP tốc độ cao 20Gbps, vượt tường lửa và bảo mật tuyệt đối.",
        caption: "Bước 4: Kết nối máy chủ và trải nghiệm",
      },
    ],
    note: "BẢN QUYỀN CHÍNH HÃNG: Hỗ trợ tối đa 5 thiết bị đồng thời. Bảo hành 1 đổi 1 trong suốt thời hạn sử dụng nếu key phát sinh lỗi kích hoạt.",
    docsUrl: "https://support.hidemyass.com",
  },

  // ==========================================
  // 17. ADOBE EXPRESS PREMIUM 12 THÁNG
  // ==========================================
  "adobe-express-12-thang": {
    title: "Hướng dẫn kích hoạt & sử dụng Adobe Express Premium 12 Tháng",
    steps: [
      {
        text: "Bước 1: Truy cập trang chủ Adobe Express tại https://new.express.adobe.com/ hoặc tải app Adobe Express trên iOS / Android.",
        caption: "Bước 1: Mở trình duyệt truy cập Adobe Express",
      },
      {
        text: "Bước 2: Đăng nhập bằng tài khoản Adobe cá nhân của bạn (hoặc tạo tài khoản Adobe mới miễn phí nếu chưa có).",
        caption: "Bước 2: Đăng nhập tài khoản Adobe",
      },
      {
        text: "Bước 3: Mở đường link kích hoạt / nhập mã ưu đãi được bàn giao ở trên để nhận trọn vẹn 12 tháng Adobe Express Premium.",
        caption: "Bước 3: Nhận gói thành viên Premium 12 tháng",
      },
      {
        text: "Bước 4: Trải nghiệm full tính năng: Tạo ảnh Adobe Firefly Generative AI, xóa phông 1-click chuẩn 4K, 200M+ ảnh stock không bản quyền và 20.000+ Adobe Fonts.",
        caption: "Bước 4: Thiết kế đồ họa và sáng tạo nội dung",
      },
    ],
    note: "LƯU Ý KÍCH HOẠT: Nếu gặp thông báo hạn chế quốc gia, hãy bật VPN sang khu vực Ấn Độ (India) và bấm nhận ưu đãi. Sau khi gói kích hoạt thành công, bạn tắt VPN và sử dụng bình thường bằng IP Việt Nam.",
    docsUrl: "https://helpx.adobe.com/express.html",
  },

  // ==========================================
  // 18. SUNO AI PRO 1 THÁNG (2.500 CREDITS)
  // ==========================================
  "suno-ai-pro-1-thang": {
    title: "Hướng dẫn đăng nhập & sử dụng Suno AI Pro 1 Tháng (2.500 Credits)",
    steps: [
      {
        text: "Bước 1: Truy cập trang tạo nhạc chính thức tại https://suno.com và bấm nút 'Sign In' ở góc trái.",
        caption: "Bước 1: Truy cập Suno AI chính hãng",
      },
      {
        text: "Bước 2: Đăng nhập bằng thông tin Email | Mật khẩu được cung cấp ở trên.",
        caption: "Bước 2: Đăng nhập tài khoản được cấp",
      },
      {
        text: "Bước 3: Kiểm tra số dư 2.500 Credits ở góc trái màn hình (được tạo ~500 bài hát chất lượng phòng thu).",
        caption: "Bước 3: Xác nhận gói Pro bản quyền & 2.500 credits",
      },
      {
        text: "Bước 4: Vào mục 'Create' để soạn lời bài hát, chọn phong cách âm nhạc (Pop, Ballad, Rap, Rock, EDM, Lo-fi...) và tạo bài hát AI hoàn chỉnh với đầy đủ quyền sở hữu thương mại (Commercial rights).",
        caption: "Bước 4: Bắt đầu sáng tạo nhạc bản quyền",
      },
    ],
    note: "QUY ĐỊNH BẢO HÀNH: Bảo hành đăng nhập thành công và chuẩn xác số dư 2.500 credits ban đầu trong 24 giờ. Vui lòng không thay đổi email gốc của tài khoản.",
    docsUrl: "https://suno.com",
  },
  // ==========================================
  // 19. TÀI KHOẢN GEMINI PRO 5TB ARGON 4 (CHỦ FAMILY)
  // ==========================================
  "gemini-pro-argon-4-family-5tb": {
    title: "Hướng dẫn đăng nhập & sử dụng Tài khoản Gemini Pro 5TB (Chủ Family)",
    steps: [
      {
        text: "Bước 1: Mở trình duyệt ẩn danh (Incognito) hoặc hồ sơ Chrome mới, truy cập https://accounts.google.com",
        caption: "Bước 1: Mở trang đăng nhập tài khoản Google",
      },
      {
        text: "Bước 2: Nhập thông tin Email và Mật khẩu được cấp ở trên để tiến hành đăng nhập.",
        caption: "Bước 2: Điền Email và Password được bàn giao",
      },
      {
        text: "Bước 3: Tại màn hình xác thực 2 bước (2FA), sao chép chuỗi mã 2FA Secret Key được cấp, dán vào trang web https://2fa.live (hoặc ứng dụng Google Authenticator) để lấy mã số 6 chữ số và xác nhận đăng nhập.",
        caption: "Bước 3: Xác thực 2FA nhanh chóng qua 2fa.live",
      },
      {
        text: "Bước 4: Truy cập https://gemini.google.com để bắt đầu sử dụng Gemini Pro và trải nghiệm mô hình Gemini 4 Argon trong Google Antigravity & AI Studio.",
        caption: "Bước 4: Trải nghiệm Gemini 4 Argon & Gemini 3.8 Flash",
      },
      {
        text: "Bước 5 (Chia sẻ Family): Truy cập https://myaccount.google.com/family/details. Bạn là Chủ nhóm (Family Manager), hãy bấm 'Mời thành viên' và nhập Gmail cá nhân của bạn (tối đa 5 người) để cùng hưởng 5TB lưu trữ Google One.",
        caption: "Bước 5: Mời tối đa 5 tài khoản Gmail vào Family dùng chung 5TB",
      },
    ],
    note: "QUY ĐỊNH BẢO HÀNH (GÓI TRẢI NGHIỆM - KBH): Bảo hành đăng nhập thành công và chuẩn xác thông tin tài khoản trong 2 giờ đầu (1 đổi 1 ngay nếu sai mật khẩu hoặc lỗi 2FA lúc nhận). Sau khi đăng nhập thành công: KHÔNG BẢO HÀNH THỜI GIAN SỬ DỤNG theo đúng cam kết gói trải nghiệm. LƯU Ý: Gmail này bị khóa hộp thư đến (không nhận được email/OTP bên ngoài) và chỉ dùng cho các dịch vụ Google (Gemini, Drive 5TB, Antigravity, NotebookLM). Khuyến cáo không lưu trữ tài liệu kinh doanh quan trọng duy nhất.",
    docsUrl: "https://gemini.google.com",
  },

  // ==========================================
  // 21. TÀI KHOẢN CHATGPT FREE VERIFY PHONE (CODEX / CURSOR / API)
  // ==========================================
  "chatgpt-free-verify-phone": {
    title: "Hướng dẫn sử dụng Tài khoản ChatGPT Free Đã Kích Hoạt Phone (Codex / Cursor / API)",
    steps: [
      {
        text: "Bước 1: Truy cập https://chatgpt.com và chọn 'Log in'. Nhập Email và Mật khẩu được cấp ở trên (Đăng nhập bằng form Email & Pass, không bấm Tiếp tục với Google).",
        caption: "Bước 1: Đăng nhập tài khoản ChatGPT Free",
      },
      {
        text: "Bước 2: Tài khoản đã được kích hoạt sẵn số điện thoại quốc tế (SMS Verified), bạn có thể bắt đầu chat ngay mà không lo bị chặn checkpoint đòi SĐT.",
        caption: "Bước 2: Tài khoản đã kích hoạt SMS sẵn sàng sử dụng",
      },
      {
        text: "Bước 3 (Dành cho Developer / Coder): Truy cập https://platform.openai.com để tạo API Key hoặc trích xuất Session Token / Refresh Token.",
        caption: "Bước 3: Lấy Token cho các công cụ lập trình AI",
      },
      {
        text: "Bước 4: Tích hợp ngay vào Cursor, VS Code (Roo Code, Cline, Continue), Aider hoặc OpenAI Codex để lập trình AI mượt mà.",
        caption: "Bước 4: Sử dụng trong môi trường phát triển mã nguồn",
      },
    ],
    note: "QUY ĐỊNH BẢO HÀNH: Bảo hành đăng nhập thành công lần đầu và tài khoản đã kích hoạt phone chuẩn 100% (1 đổi 1 ngay nếu sai mật khẩu hoặc lỗi lúc nhận). ĐÂY LÀ TÀI KHOẢN FREE ĐÃ VERIFY SMS (không phải gói trả phí Plus). TỪ CHỐI BẢO HÀNH sau khi đã đăng nhập thành công nếu khách hàng vi phạm chính sách của OpenAI hoặc tự ý thay đổi email tài khoản.",
    docsUrl: "https://platform.openai.com",
  },

  // ==========================================
  // 22. CAPCUT PRO 7 NGÀY (BHF 7 NGÀY)
  // ==========================================
  "capcut-pro-7-ngay": {
    title: "Hướng dẫn đăng nhập & Quy định CapCut Pro 7 Ngày (BHF 7 Ngày)",
    steps: [
      {
        text: "Bước 1: Mở ứng dụng CapCut trên máy tính (PC / Mac) hoặc điện thoại (iOS / Android).",
        caption: "Bước 1: Khởi động phần mềm CapCut",
      },
      {
        text: "Bước 2: Bấm nút 'Đăng nhập' (Sign In) > Chọn phương thức 'Đăng nhập bằng Email' (Sign in with Email).",
        caption: "Bước 2: Chọn đăng nhập bằng tài khoản Email",
      },
      {
        text: "Bước 3: Nhập Email và Mật khẩu được cung cấp ở bảng bàn giao phía trên.",
        caption: "Bước 3: Điền đúng thông tin tài khoản được cấp",
      },
      {
        text: "Bước 4: Kiểm tra biểu tượng 'Pro' trên hồ sơ tài khoản: Xuất video 4K sắc nét, sử dụng kho hiệu ứng Pro, xóa phông nền AI và tạo phụ đề tự động.",
        caption: "Bước 4: Tận hưởng trọn bộ tính năng CapCut Pro",
      },
    ],
    note: "QUY ĐỊNH BẮT BUỘC SỬ DỤNG: Bảo hành 1 ĐỔI 1 trong 7 ngày nếu tài khoản mất Pro. BẮT BUỘC CHỈ SỬ DỤNG TRÊN 1 THIẾT BỊ DUY NHẤT. TUYỆT ĐỐI KHÔNG ĐĂNG XUẤT (LOGOUT), KHÔNG XÓA APP ĐỂ TRÁNH MẤT PRO. Nếu vi phạm quy định đăng nhập nhiều máy hoặc logout, hệ thống sẽ từ chối bảo hành.",
    docsUrl: "https://www.capcut.com",
  },

  // ==========================================
  // 23. CAPCUT PRO 30 NGÀY (FULL DATE - BHF)
  // ==========================================
  "capcut-pro-30-ngay": {
    title: "Hướng dẫn đăng nhập & Quy định CapCut Pro 30 Ngày (Full Date - BHF)",
    steps: [
      {
        text: "Bước 1: Mở ứng dụng CapCut trên máy tính (PC / Mac) hoặc điện thoại (iOS / Android).",
        caption: "Bước 1: Mở ứng dụng CapCut chính hãng",
      },
      {
        text: "Bước 2: Chọn 'Đăng nhập' > Chọn 'Đăng nhập bằng Email' và điền Email | Mật khẩu được cấp.",
        caption: "Bước 2: Đăng nhập tài khoản CapCut Pro 30 ngày",
      },
      {
        text: "Bước 3: Kiểm tra thời hạn 30 ngày trong phần quản lý tài khoản và sử dụng full tính năng Pro, kho mẫu và âm thanh bản quyền.",
        caption: "Bước 3: Sử dụng đầy đủ tính năng CapCut Pro Full Date",
      },
    ],
    note: "QUY ĐỊNH BẢO HÀNH: Bảo hành 1 ĐỔI 1 trọn vẹn 30 ngày nếu tài khoản bị mất Pro trong thời gian sử dụng. Khách hàng sử dụng trên 1 thiết bị cá nhân, không chia sẻ cho nhiều người và không thay đổi thông tin email tài khoản.",
    docsUrl: "https://www.capcut.com",
  },

  // ==========================================
  // 24. DUOLINGO SUPER 12 THÁNG
  // ==========================================
  "duolingo-super-12-thang": {
    title: "Hướng dẫn kích hoạt & Sử dụng Duolingo Super 12 Tháng",
    steps: [
      {
        text: "Bước 1: Tải ứng dụng Duolingo trên điện thoại hoặc truy cập website https://www.duolingo.com.",
        caption: "Bước 1: Truy cập nền tảng học ngoại ngữ Duolingo",
      },
      {
        text: "Bước 2: Đăng nhập bằng tài khoản được cấp hoặc mở đường link tham gia nhóm Family được bàn giao ở trên.",
        caption: "Bước 2: Đăng nhập hoặc kích hoạt gói Super",
      },
      {
        text: "Bước 3: Xác nhận biểu tượng Super: Học tập không giới hạn trái tim (Unlimited Hearts), không có quảng cáo làm phiền, mở khóa bài kiểm tra cấp độ và luyện phát âm thông minh.",
        caption: "Bước 3: Trải nghiệm học ngoại ngữ Super 12 tháng",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành link kích hoạt 1 đổi 1 trong 24 giờ kể từ khi nhận đơn nếu link lỗi. Vui lòng kích hoạt ngay sau khi nhận (kích hoạt lên Super thành công là hoàn tất đơn).",
    docsUrl: "https://www.duolingo.com",
  },

  // ==========================================
  // 25. FIGMA PRO EDUCATION 2 NĂM
  // ==========================================
  "figma-pro-education-2-nam": {
    title: "Hướng dẫn đăng nhập & Sử dụng Figma Pro Education 2 Năm",
    steps: [
      {
        text: "Bước 1: Truy cập https://www.figma.com và bấm nút 'Log in'.",
        caption: "Bước 1: Truy cập Figma chính hãng",
      },
      {
        text: "Bước 2: Nhập thông tin Email và Password tài khoản Figma Pro Education được bàn giao ở trên.",
        caption: "Bước 2: Đăng nhập tài khoản được cấp",
      },
      {
        text: "Bước 3: Vào Workspace Team Education Pro được cấp sẵn: Thoải mái tạo không giới hạn dự án (Unlimited Files), lịch sử phiên bản vĩnh viễn, chia sẻ quyền Dev Mode và sử dụng Figma AI.",
        caption: "Bước 3: Thiết kế UI/UX chuyên nghiệp với Figma Pro",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành đăng nhập thành công và tài khoản có sẵn chuẩn gói Figma Pro Education 2 năm trong 24 giờ đầu kể từ khi nhận đơn. Vui lòng không thay đổi email tài khoản.",
    docsUrl: "https://help.figma.com",
  },

  // ==========================================
  // 26. MICROSOFT OFFICE 365 PLUS 1 NĂM
  // ==========================================
  "office-365-1-nam": {
    title: "Hướng dẫn đăng nhập & Kích hoạt Microsoft Office 365 Plus (1 Năm)",
    steps: [
      {
        text: "Bước 1: Truy cập cổng quản trị chính thức của Microsoft tại https://portal.office.com",
        caption: "Bước 1: Mở trang đăng nhập Microsoft 365",
      },
      {
        text: "Bước 2: Nhập Email và Password tạm thời được cung cấp ở trên.",
        caption: "Bước 2: Đăng nhập với tài khoản được bàn giao",
      },
      {
        text: "Bước 3: Hệ thống Microsoft sẽ yêu cầu cập nhật mật khẩu mới ngay lần đầu đăng nhập. Hãy nhập mật khẩu riêng của bạn để bảo mật tối đa.",
        caption: "Bước 3: Đổi mật khẩu cá nhân an toàn",
      },
      {
        text: "Bước 4: Bấm 'Cài đặt ứng dụng' (Install Office) để tải bộ ứng dụng Office bản quyền (Word, Excel, PowerPoint, Outlook...) hỗ trợ tối đa 5 thiết bị (PC, Mac, iPhone, Android) và nhận 1TB lưu trữ OneDrive.",
        caption: "Bước 4: Cài đặt trọn bộ Office bản quyền",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành đăng nhập và kích hoạt bản quyền Office 365 thành công trong 24 giờ đầu kể từ khi nhận đơn. Khách hàng sở hữu tài khoản riêng tư và tự đặt mật khẩu riêng ở lần đăng nhập đầu tiên.",
    docsUrl: "https://support.microsoft.com/office",
  },

  // ==========================================
  // 27. CANVA PRO 1 THÁNG
  // ==========================================
  "canva-pro-1-thang": {
    title: "Hướng dẫn đăng nhập & Kích hoạt Canva Pro 1 Tháng",
    steps: [
      {
        text: "Bước 1: Truy cập https://www.canva.com hoặc mở ứng dụng Canva trên điện thoại / máy tính.",
        caption: "Bước 1: Truy cập Canva",
      },
      {
        text: "Bước 2: Đăng nhập bằng tài khoản được cấp hoặc mở link tham gia đội nhóm Pro được bàn giao.",
        caption: "Bước 2: Kích hoạt quyền Pro trên tài khoản",
      },
      {
        text: "Bước 3: Xác nhận biểu tượng vương miện Pro: Sử dụng kho 100M+ hình ảnh, đồ họa cao cấp, tính năng Magic Studio AI, xóa phông 1-click và xuất file chất lượng cao.",
        caption: "Bước 3: Thiết kế không giới hạn với Canva Pro",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành đăng nhập và kích hoạt đầy đủ tính năng Canva Pro trong 24 giờ đầu kể từ khi nhận đơn.",
    docsUrl: "https://www.canva.com",
  },

  // ==========================================
  // 28. MEITU VIP+ RIÊNG TƯ (7 NGÀY - BHF)
  // ==========================================
  "meitu-vip-7-ngay": {
    title: "Hướng dẫn sử dụng Meitu VIP+ Riêng Tư (7 Ngày - BHF)",
    steps: [
      {
        text: "Bước 1: Mở ứng dụng Meitu trên điện thoại (iOS / Android).",
        caption: "Bước 1: Khởi động ứng dụng Meitu",
      },
      {
        text: "Bước 2: Vào mục 'Tôi' (Me) > Chọn 'Đăng nhập' bằng Tài khoản & Mật khẩu được cấp ở trên.",
        caption: "Bước 2: Đăng nhập tài khoản Meitu VIP+",
      },
      {
        text: "Bước 3: Sử dụng các tính năng cao cấp: Làm nét ảnh AI, xóa vật thể AI, chỉnh sửa video HD và bộ lọc màu độc quyền.",
        caption: "Bước 3: Chỉnh sửa ảnh và video chuyên nghiệp",
      },
    ],
    note: "QUY ĐỊNH BẮT BUỘC SỬ DỤNG: BẮT BUỘC chỉ sử dụng trên 1 máy duy nhất. Tuyệt đối không đăng xuất, không đăng nhập máy thứ 2, không xóa app để đảm bảo quyền lợi bảo hành 7 ngày.",
    docsUrl: "https://www.meitu.com",
  },

  "meitu-vip-1-thang": {
    title: "Hướng dẫn sử dụng Meitu VIP+ 1 Tháng (30 Ngày Riêng Tư - BHF)",
    steps: [
      {
        text: "Bước 1: Mở ứng dụng Meitu (iOS / Android) và vào mục 'Tôi' (Me) > 'Đăng nhập' ngay sau khi nhận đơn.",
        caption: "Bước 1: Mở màn hình đăng nhập Meitu",
      },
      {
        text: "Bước 2: Nếu tài khoản cấp dưới dạng SĐT | Mật khẩu, nhớ bấm đổi mã vùng (+86 / +852...) khớp với đầu số shop gửi trước khi nhập mật khẩu; nếu là Email | Mật khẩu thì đăng nhập trực tiếp bằng Email (nếu báo sai, hãy xóa khoảng trắng thừa và nhập tay).",
        caption: "Bước 2: Đăng nhập đúng định dạng được cấp",
      },
      {
        text: "Bước 3: Trải nghiệm trọn bộ Filter VIP, AI làm nét, xóa vật thể, xuất ảnh/video HD 4K không logo.",
        caption: "Bước 3: Sử dụng full tính năng VIP+ 30 ngày",
      },
    ],
    note: "QUY ĐỊNH BẢO HÀNH FULL 30 NGÀY: Chỉ đăng nhập 01 lần trên 01 thiết bị cố định. Tuyệt đối không đổi thiết bị, không đăng xuất, không chia sẻ hay đổi thông tin tài khoản để được bảo hành 1 đổi 1 suốt 30 ngày.",
    docsUrl: "https://www.meitu.com",
  },

  "meitu-vip-1-nam": {
    title: "Hướng dẫn sử dụng Meitu VIP 1 Năm (Tối đa 3 Thiết Bị - BHF)",
    steps: [
      {
        text: "Bước 1: Mở ứng dụng Meitu trên điện thoại (iOS / Android), iPad hoặc máy tính (PC / Mac) và chọn mục Đăng nhập.",
        caption: "Bước 1: Mở ứng dụng Meitu trên thiết bị cần dùng",
      },
      {
        text: "Bước 2: Sử dụng thông tin bàn giao (định dạng Hotmail | Mật khẩu | Mail Meitu) để đăng nhập bằng tài khoản Meitu. Sau khi đăng nhập lần đầu, gói VIP có thể mất vài phút để đồng bộ hiển thị.",
        caption: "Bước 2: Đăng nhập và chờ đồng bộ gói VIP",
      },
      {
        text: "Bước 3: Dùng ổn định trên tối đa 3 thiết bị cùng gói 1 năm (Filter VIP, xóa vật thể AI, retouch da, xuất HD/4K không logo).",
        caption: "Bước 3: Trải nghiệm Meitu VIP 1 năm trên tối đa 3 máy",
      },
    ],
    note: "QUY ĐỊNH BẢO HÀNH FULL 1 NĂM: Không đăng nhập quá 3 thiết bị (mỗi lần đăng nhập mới được tính 1 thiết bị). Tuyệt đối không đổi mật khẩu hoặc đổi email gốc để giữ trọn quyền lợi bảo hành 1 đổi 1 suốt 12 tháng.",
    docsUrl: "https://www.meitu.com",
  },

  // ==========================================
  // 29. WINK VIP+ RIÊNG TƯ (7 NGÀY - BHF)
  // ==========================================
  "wink-vip-plus-7-ngay": {
    title: "Hướng dẫn đăng nhập Wink VIP+ Riêng Tư (7 Ngày - BHF)",
    steps: [
      {
        text: "Bước 1: Mở app Wink trên điện thoại (iOS / Android).",
        caption: "Bước 1: Khởi động app Wink",
      },
      {
        text: "Bước 2: Đăng nhập bằng tài khoản và mật khẩu được cấp ở trên.",
        caption: "Bước 2: Đăng nhập tài khoản VIP+",
      },
      {
        text: "Bước 3: Sử dụng trọn vẹn các công cụ phục hồi video AI chất lượng 4K, làm mịn da AI, chống rung và bộ lọc điện ảnh.",
        caption: "Bước 3: Nâng cấp chất lượng video với Wink AI",
      },
    ],
    note: "BẢO HÀNH 7 NGÀY: Sử dụng trên 1 thiết bị cá nhân duy nhất, không thay đổi thông tin tài khoản để duy trì quyền lợi bảo hành.",
    docsUrl: "https://www.meitu.com/wink",
  },

  "wink-vip-plus-30-ngay": {
    title: "Hướng dẫn đăng nhập Wink VIP+ 30 Ngày (Riêng Tư iOS - BHF)",
    steps: [
      {
        text: "Bước 1: Mở app Wink trên thiết bị iOS (iPhone / iPad — gói 30 ngày chỉ hỗ trợ iOS) ngay sau khi nhận đơn.",
        caption: "Bước 1: Khởi động app Wink trên iOS",
      },
      {
        text: "Bước 2: Chọn đăng nhập bằng SĐT và Mật khẩu được cấp (nhớ đổi mã vùng mặc định +86 / +852 khớp với đầu số shop gửi; nếu báo lỗi hãy xóa khoảng trắng thừa và nhập tay).",
        caption: "Bước 2: Đăng nhập SĐT + chọn đúng mã vùng",
      },
      {
        text: "Bước 3: Trải nghiệm full công cụ làm nét video 4K AI, xóa vật thể nâng cao và hiệu ứng chuyển cảnh VIP suốt 30 ngày.",
        caption: "Bước 3: Chỉnh sửa video AI với Wink VIP+",
      },
    ],
    note: "QUY ĐỊNH BẢO HÀNH FULL 30 NGÀY (CHỈ DÀNH CHO iOS): Chỉ đăng nhập 01 lần trên 01 thiết bị iOS cố định. Không đăng xuất, không đổi thiết bị khác trong suốt thời hạn sử dụng.",
    docsUrl: "https://www.meitu.com/wink",
  },

  "capcut-pro-6-thang": {
    title: "Hướng dẫn đăng nhập CapCut Pro Cá Nhân 6 Tháng (2 Thiết Bị - BHF)",
    steps: [
      {
        text: "Bước 1: Sao lưu toàn bộ dự án đang làm dở (nếu có), xóa bộ nhớ cache hoặc gỡ cài đặt rồi cài lại CapCut bản mới nhất để tránh lỗi đồng bộ đăng nhập.",
        caption: "Bước 1: Chuẩn bị ứng dụng CapCut sạch & mới nhất",
      },
      {
        text: "Bước 2: Chọn đăng nhập bằng Email & Mật khẩu được cấp. Nếu đơn hàng kèm link đổi mail, hãy đổi email bảo mật ngay trong vòng 48 giờ đầu.",
        caption: "Bước 2: Đăng nhập & cập nhật mail bảo mật qua link kèm đơn",
      },
      {
        text: "Bước 3: Sử dụng ổn định trên tối đa 2 thiết bị (1 Điện thoại + 1 PC/Mac), full hiệu ứng Pro, xóa phông AI, phụ đề tự động và xuất video 4K.",
        caption: "Bước 3: Dùng trên tối đa 1 điện thoại + 1 máy tính",
      },
    ],
    note: "BẢO HÀNH FULL 6 THÁNG: Chỉ dùng tối đa 2 thiết bị (1 ĐT + 1 PC), không login ra vào thường xuyên nhiều máy lạ để tránh hệ thống CapCut quét giới hạn thiết bị.",
    docsUrl: "https://www.capcut.com",
  },

  "key-windows-10-11-pro": {
    title: "Hướng dẫn kích hoạt Key Windows 10 / 11 Pro Retail Vĩnh Viễn",
    steps: [
      {
        text: "Bước 1: Kiểm tra phiên bản Windows hiện tại trong Settings > System > About (Nếu đang ở bản Home: vào Settings > System > Activation > Change product key, nhập trước key nâng cấp lên Pro: XPN43-XP7KQ-KMH2P-Q3P93-2WF9G rồi khởi động lại máy).",
        caption: "Bước 1: Đảm bảo máy đang ở Windows 10/11 Pro (hoặc nâng cấp từ Home)",
      },
      {
        text: "Bước 2: Mở Settings > System > Activation > Change product key, dán chính xác mã Key 25 ký tự (XXXXX-XXXXX-XXXXX-XXXXX) vừa mua ở bảng bàn giao.",
        caption: "Bước 2: Nhập Key bản quyền 25 ký tự",
      },
      {
        text: "Bước 3: Nhấn Next > Activate để Microsoft xác thực bản quyền Retail Online vĩnh viễn cho máy tính của bạn.",
        caption: "Bước 3: Hoàn tất kích hoạt bản quyền vĩnh viễn",
      },
    ],
    note: "BẢO HÀNH KÍCH HOẠT 7 NGÀY: Key Retail kích hoạt trực tuyến 100 năm vĩnh viễn trên 1 PC/Laptop. Không lưu trữ key quá 7 ngày chưa nhập.",
    docsUrl: "https://www.microsoft.com/en-us/software-download/windows11",
  },

  "office-365-2-nam": {
    title: "Hướng dẫn đăng nhập & cài đặt Microsoft Office 365 (2 Năm - BHF)",
    steps: [
      "Bước 1: Truy cập https://portal.office.com hoặc mở ứng dụng Word, Excel, PowerPoint trên Windows / macOS / iPad / iOS / Android.",
      "Bước 2: Đăng nhập bằng Email | Mật khẩu được cấp (tài khoản hỗ trợ dùng đồng thời tối đa 5 thiết bị).",
      "Bước 3: Bấm Install apps để tải và sử dụng trọn bộ Word, Excel, PowerPoint, Outlook, OneNote, Teams luôn cập nhật mới nhất suốt 24 tháng.",
    ],
    note: "BẢO HÀNH FULL 2 NĂM (1 ĐỔI 1): Không chia sẻ công khai quá 5 thiết bị. Lưu lại thông tin đăng nhập cẩn thận để tiện sử dụng và bảo hành.",
    docsUrl: "https://portal.office.com",
  },

  "office-365-vinh-vien-5-thiet-bi": {
    title: "Hướng dẫn sử dụng Microsoft Office 365 (5 Thiết Bị - BH 2 Năm)",
    steps: [
      "Bước 1: Truy cập https://portal.office.com hoặc app Microsoft 365 trên Windows, macOS, Android, iOS, iPad.",
      "Bước 2: Đăng nhập bằng Email | Mật khẩu riêng tư được giao tự động sau thanh toán (nên lưu kỹ mật khẩu, shop không bảo hành trường hợp quên mật khẩu).",
      "Bước 3: Cài đặt và kích hoạt Word, Excel, PowerPoint bản quyền đồng thời trên tối đa 5 thiết bị.",
    ],
    note: "LƯU Ý & BẢO HÀNH 2 NĂM: Không khuyến nghị lưu dữ liệu quan trọng lên OneDrive 100GB để tránh rủi ro chính sách vùng của Microsoft; vui lòng ghi nhớ mật khẩu để giữ quyền bảo hành 2 năm.",
    docsUrl: "https://portal.office.com",
  },

  "canva-pro-12-thang-slot": {
    title: "Hướng dẫn nhận & kích hoạt Slot Canva Pro 12 Tháng Chính Chủ",
    steps: [
      "Bước 1: Kiểm tra hộp thư Email / Gmail bạn đã điền khi đặt hàng (kiểm tra cả mục Quảng cáo / Spam nếu chưa thấy).",
      "Bước 2: Mở email mời tham gia Team Canva Pro và bấm nút Tham gia lớp học / đội nhóm (Join Team).",
      "Bước 3: Truy cập https://www.canva.com bằng đúng Email đó, mở menu đổi Team sang Team Pro vừa nhận để sử dụng trọn bộ 12 tháng.",
    ],
    note: "BẢO HÀNH FULL 12 THÁNG: Chỉ cần điền đúng Email tài khoản Canva của bạn ở khung đặt hàng (không cần mật khẩu). Hỗ trợ bảo hành chuyển Team mới miễn phí suốt 1 năm.",
    docsUrl: "https://www.canva.com",
  },

  "adobe-all-apps-slot-1-thang": {
    title: "Hướng dẫn nhận Slot Adobe All Apps 1 Tháng Chính Chủ & Tự Bảo Hành",
    steps: [
      "Bước 1: Kiểm tra hộp thư Email bạn đã điền khi đặt mua để nhận lời mời vào Team Adobe All Apps (có thể mất vài phút để hệ thống thêm Email vào Team).",
      "Bước 2: Đăng nhập https://creativecloud.adobe.com hoặc Creative Cloud Desktop bằng đúng Email vừa nhập, chọn đúng Profile / Organization mới được mời để dùng full 20+ app (Photoshop, Premiere, After Effects, Illustrator...) kèm AI Credit.",
      "Bước 3: Nếu gặp tình trạng mất gói giữa kỳ, truy cập ngay https://daitruongstore.fly.dev/lookup > nhập Email của bạn > bấm 'Press here to change to active organization' rồi đăng xuất/đăng nhập lại để nhận Team mới tức thì.",
    ],
    note: "BẢO HÀNH FULL 30 NGÀY CHỦ ĐỘNG 24/7: Bạn có thể gia hạn giữ nguyên dữ liệu Cloud hoặc tự chuyển Team mới ngay tại cổng tự bảo hành ado-besoft.com.",
    docsUrl: "https://creativecloud.adobe.com",
  },

  // ==========================================
  // 30. TÀI KHOẢN MUSE AI (31 TỶ TOKEN KBH)
  // ==========================================
  "muse-ai-31-ty-token": {
    title: "Hướng dẫn đăng nhập & Sử dụng Tài khoản MUSE AI (31 Tỷ Token)",
    steps: [
      {
        text: "Bước 1: Truy cập trang web chính thức của Muse AI và chọn 'Log in'.",
        caption: "Bước 1: Mở trang đăng nhập Muse AI",
      },
      {
        text: "Bước 2: Nhập thông tin Email, Mật khẩu và mã bí mật 2FA (dán chuỗi 2FA vào https://2fa.live để lấy mã số 6 chữ số).",
        caption: "Bước 2: Đăng nhập và xác thực 2FA",
      },
      {
        text: "Bước 3: Kiểm tra số dư 31 tỷ token khả dụng trong tài khoản để phục vụ tạo video, phân tích và lưu trữ AI.",
        caption: "Bước 3: Bắt đầu khai thác kho tài nguyên Muse AI",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH (GÓI KBH): Bảo hành đăng nhập thành công và chuẩn xác số dư 31 tỷ token ban đầu lúc nhận. Sau khi đăng nhập thành công: KHÔNG BẢO HÀNH THỜI GIAN SỬ DỤNG đối với gói trải nghiệm giá rẻ.",
    docsUrl: "https://muse.ai",
  },
  // ==========================================
  // 31. NORDVPN PREMIUM 3 THÁNG
  // ==========================================
  "nordvpn-premium-3-thang": {
    title: "Hướng dẫn đăng nhập & Sử dụng NordVPN Premium",
    steps: [
      {
        text: "Bước 1: Tải ứng dụng NordVPN chính thức trên máy tính (Windows / macOS) hoặc điện thoại (iOS / Android) tại https://nordvpn.com/download/",
        caption: "Bước 1: Cài đặt phần mềm NordVPN chính hãng",
      },
      {
        text: "Bước 2: Truy cập https://my.nordaccount.com/activate/, đăng nhập tài khoản Nord cá nhân của bạn rồi dán Mã kích hoạt (Code) nhận được trong đơn để nâng gói Basic 3 tháng chính chủ.",
        caption: "Bước 2: Nhập Code kích hoạt tại my.nordaccount.com/activate/",
      },
      {
        text: "Bước 3: Chọn quốc gia muốn kết nối trên bản đồ và bấm 'Quick Connect' để đổi IP tốc độ cao và bảo mật kết nối.",
        caption: "Bước 3: Kết nối VPN tốc độ cao tại hơn 111 quốc gia",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành kích hoạt và đăng nhập thành công trong 24 giờ đầu kể từ khi nhận đơn (vui lòng kích hoạt ngay sau khi nhận, không hỗ trợ lưu trữ/giữ code).",
    docsUrl: "https://nordvpn.com",
  },

  // ==========================================
  // 32. DỊCH VỤ TĂNG TƯƠNG TÁC MẠNG XÃ HỘI (TIKTOK / FACEBOOK)
  // ==========================================
  "smm-service": {
    title: "Hướng dẫn đặt đơn & theo dõi tiến độ Tăng tương tác MXH",
    steps: [
      "Bước 1: Mở video, bài viết, trang cá nhân, Fanpage hoặc Group TikTok / Facebook của bạn, kiểm tra chắc chắn đã bật chế độ Công khai (Public).",
      "Bước 2: Sao chép đường dẫn (Copy Link) chính xác và dán vào ô 'Đường link' ở khung đặt hàng kèm số lượng cần tăng.",
      "Bước 3: Sau khi quét VietQR thanh toán, hệ thống tự động đẩy đơn lên máy chủ xử lý ngay lập tức và cập nhật tiến độ trực tiếp theo thời gian thực trên trang đơn hàng.",
    ],
    note: "Trong quá trình đơn đang chạy, vui lòng không ẩn bài viết/video, không chuyển sang Riêng tư, không đổi Username và không đặt chồng nhiều đơn cùng lúc cho cùng 1 link.",
  },

  "muse-ai-2-ty-token": {
    title: "Hướng dẫn đăng nhập & Sử dụng Tài khoản MUSE AI (2 Tỷ Token)",
    steps: [
      "Bước 1: Truy cập trang chủ chính thức https://muse.ai và chọn 'Log in / Sign in'.",
      "Bước 2: Nhập địa chỉ Email được cấp ở trên và bấm 'Next'. Tại màn hình yêu cầu mã OTP, bấm chọn dòng chữ 'Use password instead' ở phía dưới.",
      "Bước 3: Nhập Mật khẩu được bàn giao để hoàn tất đăng nhập và sử dụng ngay 2 tỷ token không giới hạn ngày hết hạn.",
    ],
    note: "CHÍNH SÁCH BẢO HÀNH (GÓI KBH): Bảo hành đăng nhập thành công và đủ 2 tỷ token trong 1 giờ kể từ khi nhận đơn. Vui lòng sử dụng IP mạng sạch (không bật VPN khi đăng nhập để tránh bị khóa checkpoint).",
    docsUrl: "https://muse.ai",
  },

  "gemini-ai-plus-400gb-6-thang-chinh-chu": {
    title: "Hướng dẫn kích hoạt Gói Gemini AI Plus & Google Drive 400GB 6 Tháng Chính Chủ",
    steps: [
      "Bước 1: Mở trình duyệt trên điện thoại hoặc máy tính đang đăng nhập sẵn tài khoản Google (Gmail) chính chủ bạn muốn nâng cấp.",
      "Bước 2: Bấm nút 'Mở Link Kích Hoạt' (hoặc sao chép đường link nhận được tại đơn hàng dán vào thanh địa chỉ trình duyệt).",
      "Bước 3: Tại giao diện Google One hiện ra, nhấn nút 'Chấp nhận ưu đãi' (Claim Offer) để nhận ngay 400GB lưu trữ và gói Gemini AI Plus thời hạn 6 tháng (hỗ trợ Google Antigravity, Gemini 4 Argon & 3.8 Flash, chia sẻ Family tối đa 5 thành viên).",
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành link kích hoạt sống 100% trong 24 giờ kể từ khi nhận đơn. Mỗi link chỉ sử dụng 1 lần duy nhất cho 1 tài khoản (kích hoạt thành công lên gói là hoàn tất đơn).",
    docsUrl: "https://one.google.com",
  },

  "grok-premium-cursor-ai": {
    title: "Hướng dẫn đăng nhập & sử dụng Combo Grok Premium + Cursor AI",
    steps: [
      "Bước 1: Truy cập https://grok.com hoặc https://cursor.com trên trình duyệt máy tính.",
      "Bước 2: Chọn 'Sign In' và đăng nhập bằng thông tin Email | Mật khẩu được bàn giao trong đơn hàng.",
      "Bước 3: Sử dụng các tính năng truy vấn AI thời gian thực, tạo ảnh/video và hỗ trợ lập trình trong thời hạn gói.",
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành đăng nhập 1 đổi 1 trong 24 giờ đầu kể từ khi nhận đơn. Tuyệt đối không bấm hủy gói đăng ký (Cancel Subscription) trong phần cài đặt tài khoản.",
    docsUrl: "https://grok.com",
  },

  "canva-pro-admin-100-slots-1-thang": {
    title: "Hướng dẫn đăng nhập & mời thành viên Canva Pro Admin Business (100 Slots - BHF)",
    steps: [
      "Bước 1: Truy cập https://www.canva.com và đăng nhập bằng Email | Mật khẩu tài khoản Admin Chủ Team được bàn giao.",
      "Bước 2: Để mời thành viên khác vào dùng Canva Pro: Bấm vào biểu tượng Cài đặt (Settings) ở góc trên bên phải > Chọn mục 'Mọi người' (People / Team Members).",
      "Bước 3: Nhập danh sách địa chỉ Email của bạn bè / khách hàng hoặc lấy link mời (tối đa 100 thành viên) để cấp quyền Canva Pro cho cả nhóm.",
    ],
    note: "CHÍNH SÁCH BẢO HÀNH (BHF 30 NGÀY): Bảo hành 1 đổi 1 trọn vẹn suốt 30 ngày nếu đội nhóm gặp sự cố mất quyền Pro.",
    docsUrl: "https://www.canva.com",
  },

  "netflix-premium-4k-1-thang": {
    title: "Hướng dẫn đăng nhập Slot Netflix Premium 4K HDR (Hồ Sơ Riêng - BHF 30 Ngày)",
    steps: [
      "Bước 1: Mở ứng dụng Netflix trên Smart TV, Máy tính, Điện thoại hoặc truy cập https://www.netflix.com rồi nhấn Sign in (Đăng nhập).",
      "Bước 2: Nhập Email được bàn giao trong đơn hàng và bấm Continue (Tiếp tục). Nếu hệ thống mặc định hỏi mã đăng nhập mà tài khoản ghi 'login pass', bấm 'Get help' (Nhận trợ giúp) -> chọn 'Use password instead' (Sử dụng mật khẩu thay thế) rồi nhập Mật khẩu.",
      "Bước 3: Nếu Netflix yêu cầu mã xác minh (code) hoặc tài khoản ghi 'login with code', mở link Tool lấy mã được đính kèm ngay trong ô thông tin đơn hàng để nhận mã OTP 1 chạm.",
      "Bước 4: Chọn đúng số Slot / Hồ sơ (Profile) và nhập mã PIN được ghi kèm trong đơn hàng để xem phim chuẩn 4K Ultra HD.",
    ],
    note: "CHÍNH SÁCH BẢO HÀNH (BHF 30 NGÀY): Bảo hành 1 đổi 1 suốt 30 ngày. Vui lòng chỉ sử dụng đúng Profile/PIN được cấp, không đổi mật khẩu tài khoản và không chỉnh sửa hồ sơ của thành viên khác.",
    docsUrl: "https://www.netflix.com",
  },

  "youtube-premium-3-thang": {
    title: "Hướng dẫn kích hoạt YouTube Premium 3 Tháng (Email Chính Chủ - BHF)",
    steps: [
      "Bước 1: Mở hộp thư Gmail của bạn (kiểm tra cả hộp thư chính, mục Quảng cáo và Thư rác).",
      "Bước 2: Tìm email từ Google Families với tiêu đề 'Lời mời tham gia nhóm gia đình' (Invitation to join family) và bấm nút 'Chấp nhận lời mời'.",
      "Bước 3: Mở ứng dụng YouTube & YouTube Music, xác nhận biểu tượng Premium đã kích hoạt để xem video không quảng cáo và phát nhạc tắt màn hình.",
    ],
    note: "CHÍNH SÁCH BẢO HÀNH (BHF 90 NGÀY): Bảo hành 1 đổi 1 trọn vẹn suốt 90 ngày (3 tháng) sử dụng. Lưu ý Gmail của bạn chưa đổi nhóm gia đình Google quá 1 lần trong 12 tháng qua.",
    docsUrl: "https://www.youtube.com/premium",
  },

  "wink-vip-90-ngay-bhf": {
    title: "Hướng dẫn đăng nhập Wink VIP+ 90 Ngày (3 Tháng Riêng Tư - BHF)",
    steps: [
      "Bước 1: Mở ứng dụng Wink trên điện thoại (iOS / Android).",
      "Bước 2: Vào mục Hồ sơ > Chọn Đăng nhập bằng Email và Mật khẩu được cấp trong đơn hàng.",
      "Bước 3: Sử dụng toàn bộ tính năng làm nét video AI 4K Ultra HD, khử mờ, chống rung và làm đẹp chân dung video liên tục trong 90 ngày.",
    ],
    note: "CHÍNH SÁCH BẢO HÀNH (BHF 90 NGÀY): Bảo hành 1 đổi 1 trọn vẹn suốt 90 ngày sử dụng. Quy định bắt buộc: Chỉ đăng nhập trên 1 thiết bị duy nhất, không đăng xuất (Logout) và không xóa app.",
    docsUrl: "https://www.meitu.com/wink",
  },

  "locket-gold": {
    title: "Hướng dẫn cài đặt Locket Gold iOS DNS & Lưu ý bắt buộc trước khi sử dụng",
    steps: [
      "Bước 1 (Chuẩn bị trên iPhone / iPad): Gỡ sạch toàn bộ cấu hình DNS cũ hoặc DNS khác đang có trên máy (Cài đặt > Cài đặt chung > Quản lý VPN & Thiết bị) và đảm bảo KHÔNG BẬT VPN.",
      "Bước 2 (Tải & Cài hồ sơ DNS): Mở link hồ sơ DNS (.mobileconfig) nhận được trong đơn hàng bằng trình duyệt Safari trên iOS → chọn Cho phép → vào Cài đặt > Đã tải về hồ sơ > Cài đặt.",
      "Bước 3 (Bật tin cậy chứng nhận): Vào Cài đặt > Cài đặt chung > Giới thiệu > Cài đặt tin cậy chứng nhận → Bật công tắc tin cậy đầy đủ cho mục 'Locket Private CA'.",
      "Bước 4 (Kích hoạt tính năng): Tắt hẳn ứng dụng Locket (vuốt bỏ chạy nền) rồi mở lại. Nếu mới cài chưa thấy tính năng, hãy Đăng xuất → Đăng nhập lại Locket kết hợp bật/tắt Chế độ máy bay.",
    ],
    note: "LƯU Ý BẮT BUỘC TỪ HỆ THỐNG: (1) Chỉ hỗ trợ thiết bị iOS — cài duy nhất 1 hồ sơ DNS, không cài app thứ 3, không đụng iCloud. (2) KHÔNG BẬT VPN khi dùng (bật VPN sẽ mất Gold và không chạy được tính năng AI). (3) Trọn bộ tính năng: Locket Gold (không huy hiệu), không quảng cáo, Photobooth + ghép nền Thứ 2 → Chủ Nhật & khung ngày lễ, quay video 60s, đăng video 10s/6MB từ thư viện có Mic + âm thanh, Ghi chú AI, Caption theo giờ/Gen Z, ghim Note riêng từng nick, và Filter AI đã được shop kích hoạt sẵn tự động (cài DNS xong dùng ngay, không cần tự tạo key Cloudflare). (4) CHÍNH SÁCH GÓI (KBH): Không áp dụng bảo hành do mức phí siêu rẻ chỉ phục vụ duy trì server & nâng cấp tính năng lâu dài.",
    docsUrl: "https://locketcamera.com",
  },

  // ==========================================
  // BATCH 2: VOICE AI, VIDEO AI, WORKSPACE & DEVELOPER APIs
  // ==========================================
  "elevenlabs-redeem-100k-credit": {
    title: "Hướng dẫn kích hoạt Code ElevenLabs 100K Credit tại GenVoice.pro",
    steps: [
      {
        text: "Bước 1: Truy cập cổng quy đổi chính thức tại https://genvoice.pro/ và đăng ký / đăng nhập tài khoản cá nhân của bạn.",
        caption: "Bước 1: Mở trang GenVoice.pro và đăng nhập tài khoản",
      },
      {
        text: "Bước 2: Vào mục Nạp Credit / Redeem Code, dán chính xác mã Redeem 100K Credit nhận được sau khi thanh toán thành công.",
        caption: "Bước 2: Nhập mã Code kích hoạt 100K Credit",
      },
      {
        text: "Bước 3: Sử dụng ngay không giới hạn thời hạn (trừ dần theo Credit), hỗ trợ clone giọng nói ElevenLabs, lồng tiếng MiniMax và model CapCut miễn phí kèm theo; có thể chia sẻ dùng chung không giới hạn thiết bị.",
        caption: "Bước 3: Tạo giọng đọc AI chuyên nghiệp không hết hạn theo tháng",
      },
    ],
    note: "CHÍNH SÁCH & QUYỀN LỢI: Không giới hạn thiết bị & thời hạn tháng (chỉ trừ theo Credit), được sử dụng song song MiniMax Speech và model CapCut miễn phí trên GenVoice.pro. Bảo hành kích hoạt đủ Credit & lỗi hệ thống.",
    docsUrl: "https://genvoice.pro/",
  },

  "elevenlabs-redeem-131k-credit": {
    title: "Hướng dẫn nạp Code ElevenLabs 131K Credit tại Vibi.pro (Không hết hạn)",
    steps: [
      {
        text: "Bước 1: Truy cập website https://vibi.pro và đăng nhập hoặc tạo tài khoản Vibi.pro của riêng bạn.",
        caption: "Bước 1: Mở trang quản lý Vibi.pro",
      },
      {
        text: "Bước 2: Mở mục Redeem / Nhập Code, dán mã Code 131K Credit nhận được tại bảng bàn giao đơn hàng và bấm xác nhận nạp.",
        caption: "Bước 2: Quy đổi mã Code thành 131.000 Credit",
      },
      {
        text: "Bước 3: Toàn bộ 131K Credit được cộng trực tiếp vào tài khoản, không giới hạn ngày hết hạn (Credit vĩnh viễn cho tới khi dùng hết) để tạo Text-to-Speech, Voice Cloning và Dubbing chất lượng cao.",
        caption: "Bước 3: Sử dụng Credit vĩnh viễn theo tiến độ dự án",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Hỗ trợ kích hoạt trọn 131K Credit chuẩn xác (hiện có các gói ElevenLabs v2/v3, MiniMax, Hailuo...). Bảo hành lỗi mã Code khi nạp, sai số lượng Credit lúc kích hoạt hoặc sự cố từ hệ thống Vibi.pro.",
    docsUrl: "https://vibi.pro",
  },

  "elevenlabs-redeem-300k-credit": {
    title: "Hướng dẫn nạp Code ElevenLabs 300K Credit tại Vibi.pro (Không hết hạn)",
    steps: [
      {
        text: "Bước 1: Truy cập website https://vibi.pro và đăng nhập hoặc tạo tài khoản Vibi.pro của riêng bạn.",
        caption: "Bước 1: Mở trang quản lý Vibi.pro",
      },
      {
        text: "Bước 2: Mở mục Redeem / Nhập Code, dán mã Code 300K Credit nhận được tại bảng bàn giao đơn hàng và bấm xác nhận nạp.",
        caption: "Bước 2: Quy đổi mã Code thành 300.000 Credit",
      },
      {
        text: "Bước 3: Toàn bộ 300K Credit được cộng vào ví của bạn, dùng không giới hạn ngày hết hạn cho thu âm podcast, review phim, video TikTok/YouTube và lồng tiếng đa ngôn ngữ.",
        caption: "Bước 3: Sản xuất voice AI quy mô lớn",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Credit không hết hạn theo tháng. Bảo hành lỗi mã Code khi nạp, sai số lượng Credit hoặc sự cố hệ thống Vibi.pro.",
    docsUrl: "https://vibi.pro",
  },

  "elevenlabs-redeem-1m-credit": {
    title: "Hướng dẫn nạp Code ElevenLabs 1 Triệu Credit tại Vibi.pro (Không hết hạn)",
    steps: [
      {
        text: "Bước 1: Truy cập website https://vibi.pro và đăng nhập vào tài khoản studio / cá nhân của bạn.",
        caption: "Bước 1: Truy cập cổng Vibi.pro",
      },
      {
        text: "Bước 2: Vào mục Nhập Code (Redeem Code), dán mã Code 1.000.000 Credit nhận được trong đơn hàng.",
        caption: "Bước 2: Nạp 1.000.000 Credit tức thì",
      },
      {
        text: "Bước 3: Khai thác gói dung lượng Studio 1M Credit không hết hạn cho team sản xuất nội dung, kênh YouTube Faceless, sách nói và lồng tiếng số lượng lớn.",
        caption: "Bước 3: Sẵn sàng sản xuất nội dung AI không giới hạn",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành kích hoạt đủ 1.000.000 Credit không hết hạn, xử lý nhanh lỗi code khi nhập hoặc sự cố hệ thống Vibi.pro.",
    docsUrl: "https://vibi.pro",
  },

  "minimax-redeem-100k-credit": {
    title: "Hướng dẫn kích hoạt Code MiniMax 100K Credit tại GenVoice.pro",
    steps: [
      {
        text: "Bước 1: Truy cập website https://genvoice.pro/ và đăng nhập hoặc tạo tài khoản mới.",
        caption: "Bước 1: Mở GenVoice.pro",
      },
      {
        text: "Bước 2: Vào mục Redeem Code, dán mã Code MiniMax 100K Credit được giao tự động sau thanh toán.",
        caption: "Bước 2: Nhập mã Redeem 100K Credit",
      },
      {
        text: "Bước 3: Sử dụng ngay giọng đọc MiniMax Speech tiếng Việt / đa ngôn ngữ tự nhiên kèm quyền dùng chung ElevenLabs và model CapCut miễn phí, không giới hạn thiết bị và không lo hết hạn theo tháng.",
        caption: "Bước 3: Tạo giọng nói tự nhiên & chia sẻ linh hoạt",
      },
    ],
    note: "CHÍNH SÁCH & QUYỀN LỢI: Tài nguyên trừ theo Credit, không hết hạn theo tháng, chia sẻ dùng được trên nhiều thiết bị; tích hợp thêm ElevenLabs và model CapCut miễn phí trên GenVoice.pro.",
    docsUrl: "https://genvoice.pro/",
  },

  "higgsfield-genjutsu-1-thang": {
    title: "Hướng dẫn đăng nhập & dùng Higgsfield AI Genjutsu (Motion / Swap)",
    steps: [
      {
        text: "Bước 1: Truy cập link https://higgsfield.ai/ai/video?model=genjutsu (khuyến nghị mở trình duyệt sạch hoặc ẩn danh).",
        caption: "Bước 1: Mở trang Higgsfield AI model Genjutsu",
      },
      {
        text: "Bước 2: Đăng nhập theo thông tin TK | MK được bàn giao ở trên. Khi hệ thống gửi mã xác minh OTP về email, bấm mở Liên kết OTP kèm theo (tại smail1s.com hoặc dongvanfb.net) để lấy mã 6 số nhập vào.",
        caption: "Bước 2: Đăng nhập & lấy mã OTP qua link webmail kèm đơn",
      },
      {
        text: "Bước 3: Tải ảnh/video nhân vật lên mô hình Genjutsu để tạo Motion / Swap (hỗ trợ 480p hoặc 720p, tối đa 30 giây/video). Thời gian máy chủ render mỗi video thường mất khoảng 20 phút.",
        caption: "Bước 3: Xuất video AI Motion / Swap thời lượng tới 30s",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Tài khoản gói Free mở khóa tạo 1 video Motion / Swap model Genjutsu (480p/720p, tối đa 30s, render ~20 phút). Bảo hành đăng nhập & kiểm tra quyền tạo video trong 24 giờ đầu kể từ khi nhận đơn.",
    docsUrl: "https://higgsfield.ai/ai/video?model=genjutsu",
  },

  "zoom-pro-28-ngay-bhf": {
    title: "Hướng dẫn đăng nhập Zoom Pro 28 Ngày (100 Thành Viên • BHF)",
    steps: [
      {
        text: "Bước 1: Mở ứng dụng Zoom Workplace trên máy tính / điện thoại hoặc truy cập https://zoom.us/signin.",
        caption: "Bước 1: Mở ứng dụng hoặc trang đăng nhập Zoom",
      },
      {
        text: "Bước 2: Nhập Email | Mật khẩu được giao trong đơn (định dạng Email|Pass|Web mail). Nếu Zoom hỏi bật bảo mật 2FA, bạn chọn 'Bỏ qua' (Skip) để vào thẳng phòng họp.",
        caption: "Bước 2: Đăng nhập tài khoản Zoom Pro",
      },
      {
        text: "Bước 3: Nếu Zoom gửi mã xác nhận OTP về hộp thư Web mail: mở link Web mail kèm đơn. Lưu ý đặc biệt: nếu danh sách hộp thư bên ngoài chỉ hiển thị dòng '333333', hãy bấm CLICK THẲNG VÀO BÊN TRONG bức thư đó để xem mã OTP 6 số thật sự.",
        caption: "Bước 3: Lấy mã OTP thật trong Web mail nếu được hỏi",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH (BHF 28 NGÀY): Mở họp lên tới 100 thành viên, giới hạn mỗi phiên họp 30 giờ liên tục. Bảo hành 1 đổi 1 trọn vẹn suốt 28 ngày sử dụng. Vui lòng không đổi email hoặc mật khẩu tài khoản gốc.",
    docsUrl: "https://zoom.us/signin",
  },

  "ilovepdf-premium-1-nam": {
    title: "Hướng dẫn đăng nhập & sử dụng iLovePDF Premium 1 Năm",
    steps: [
      {
        text: "Bước 1: Truy cập trang chủ chính thức https://www.ilovepdf.com/ hoặc mở ứng dụng iLovePDF Desktop / Mobile.",
        caption: "Bước 1: Mở trang chủ iLovePDF",
      },
      {
        text: "Bước 2: Bấm 'Log in' và nhập Email | Mật khẩu tài khoản Premium 1 năm được bàn giao trong đơn hàng.",
        caption: "Bước 2: Đăng nhập tài khoản Premium",
      },
      {
        text: "Bước 3: Sử dụng không giới hạn toàn bộ công cụ PDF bản quyền: Nén, Gộp, Tách, Chuyển đổi PDF sang Word/Excel/PPT, OCR nhận dạng văn bản, Ký số và xử lý hàng loạt không quảng cáo.",
        caption: "Bước 3: Xử lý tài liệu PDF tốc độ cao suốt 12 tháng",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH: Bảo hành đăng nhập và kích hoạt gói iLovePDF Premium chuẩn 1 năm trong 24 giờ đầu kể từ khi nhận đơn. Không chia sẻ công khai quá nhiều thiết bị.",
    docsUrl: "https://www.ilovepdf.com/",
  },

  "grammarly-ai-pro-1-thang-bhf": {
    title: "Hướng dẫn đăng nhập Grammarly AI Pro 1 Tháng (BHF 30 Ngày)",
    steps: [
      {
        text: "Bước 1: Truy cập https://app.grammarly.com/ hoặc cài đặt tiện ích Grammarly Extension trên Chrome / Word / macOS / Windows.",
        caption: "Bước 1: Mở Grammarly App hoặc cài Extension",
      },
      {
        text: "Bước 2: Đăng nhập bằng Email | Mật khẩu được cấp ở trên (nếu có kèm link lấy mã xác minh email, mở link để nhận code đăng nhập).",
        caption: "Bước 2: Đăng nhập tài khoản Grammarly AI Pro",
      },
      {
        text: "Bước 3: Kiểm tra trạng thái gói Pro: sử dụng kiểm tra ngữ pháp, gợi ý viết lại câu bằng Grammarly AI, kiểm tra đạo văn (Plagiarism Checker) và AI Detector không giới hạn trong 30 ngày.",
        caption: "Bước 3: Tận hưởng trợ lý viết tiếng Anh chuẩn bản ngữ",
      },
    ],
    note: "CHÍNH SÁCH BẢO HÀNH (BHF 30 NGÀY): Bảo hành 1 đổi 1 trọn vẹn suốt 30 ngày nếu mất gói Pro. Tuyệt đối không đổi mật khẩu hoặc thay đổi email gốc của tài khoản.",
    docsUrl: "https://app.grammarly.com/",
  },

  "api-deepseek-10-1-thang-bhf": {
    title: "Hướng dẫn nạp Code CDK & tạo API Key DeepSeek V4.1 tại Vibi.top ($10 • BHF)",
    steps: [
      {
        text: "Bước 1: Truy cập cổng API chính thức tại https://vibi.top và đăng nhập hoặc đăng ký một tài khoản Vibi.top cá nhân.",
        caption: "Bước 1: Truy cập vibi.top và đăng nhập tài khoản",
      },
      {
        text: "Bước 2: Vào mục Wallet (Ví) > chọn Redeem Code, dán chính xác mã CDK $10 nhận được từ đơn hàng để cộng $10 Credit vào tài khoản.",
        caption: "Bước 2: Nạp mã CDK vào Wallet > Redeem Code",
      },
      {
        text: "Bước 3: Chuyển sang mục Token / API Keys > bấm Create Key để tạo mã sk-... của riêng bạn.",
        caption: "Bước 3: Tạo API Key sử dụng cho app & IDE",
      },
      {
        text: "Bước 4: Cấu hình Base URL: https://vibi.top/v1 (chuẩn OpenAI SDK). Chạy mượt DeepSeek V4.1 Flash cùng hệ sinh thái đa mô hình: Claude Opus 5.5/5, Sonnet 5, GPT-6 Astra/Sol, Qwen 3.8 Flash, GLM 5.3 Flash, GPT Image 2/2.5 (ước tính $1 ~ 1-2M tokens).",
        caption: "Bước 4: Kết nối Base URL https://vibi.top/v1 và bắt đầu gọi API",
      },
    ],
    note: "BẢO HÀNH FULL 1 THÁNG (BHF): Tài nguyên $10 Credit có hạn mức sử dụng trong 1 tháng trên https://vibi.top, bảo hành trọn vẹn 30 ngày. Xem thêm hướng dẫn cấu hình chi tiết tại https://vibi.top/docs-setup/vi.",
    docsUrl: "https://vibi.top/docs-setup/vi",
  },

  "api-deepseek-100-1-thang-bhf": {
    title: "Hướng dẫn nạp Code CDK & tạo API Key DeepSeek V4.1 tại Vibi.top ($100 • BHF)",
    steps: [
      {
        text: "Bước 1: Truy cập cổng API chính thức tại https://vibi.top và đăng nhập vào tài khoản cá nhân của bạn.",
        caption: "Bước 1: Mở vibi.top",
      },
      {
        text: "Bước 2: Mở Wallet (Ví) > Redeem Code, dán mã CDK $100 được giao tự động sau thanh toán để nhận $100 hạn mức.",
        caption: "Bước 2: Quy đổi mã CDK $100 tức thì",
      },
      {
        text: "Bước 3: Vào mục API Keys tạo mã sk-... riêng và điền Base URL: https://vibi.top/v1 vào Cursor, Cline, Roo Code, OpenClaw hoặc script Python/TS.",
        caption: "Bước 3: Tạo API Key & kết nối Endpoint vibi.top/v1",
      },
      {
        text: "Bước 4: Thoải mái chạy khối lượng lớn DeepSeek V4.1 Flash, Claude Opus 5.5, GPT-6 Astra/Sol, Qwen 3.8 Flash, GLM 5.3 Flash, GPT Image 2/2.5 (~100-200M tokens trong gói 1 tháng).",
        caption: "Bước 4: Gọi đa mô hình AI hiệu năng cao quy mô lớn",
      },
    ],
    note: "BẢO HÀNH FULL 1 THÁNG (BHF): Hạn mức $100 sử dụng trong 1 tháng, bảo hành 1 đổi 1 suốt 30 ngày. Chi tiết thiết lập công cụ xem tại https://vibi.top/docs-setup/vi.",
    docsUrl: "https://vibi.top/docs-setup/vi",
  },

  "api-grok-50-1-thang-bhf": {
    title: "Hướng dẫn sử dụng API Key Grok xAI $50 tại Vibi.top (Dùng Ngay • BHF)",
    steps: [
      {
        text: "Bước 1: Sao chép trực tiếp mã API Key (sk-...) được hệ thống bàn giao tự động ngay sau khi thanh toán — KHÔNG cần thao tác nhập code web.",
        caption: "Bước 1: Nhận trực tiếp API Key xAI sẵn sàng sử dụng",
      },
      {
        text: "Bước 2: Cấu hình Base URL: https://vibi.top/v1 (OpenAI Compatible) và dán API Key vào phần mềm của bạn (Cursor, Cline, Roo Code, Chatbox, Python/NodeJS).",
        caption: "Bước 2: Điền Base URL https://vibi.top/v1 + API Key",
      },
      {
        text: "Bước 3: Gọi ngay các model xAI mới nhất: grok-4.3, grok-4.5, grok-4.6, grok-4.7 và grok-build-0.1 với $50 Credit dùng trong 1 tháng.",
        caption: "Bước 3: Chạy Grok 4.3 – 4.7 tốc độ cao",
      },
      {
        text: "Bước 4: Tra cứu số dư $50 và lịch sử tiêu thụ token theo thời gian thực tại https://vibi.top/docs-setup/vi/usage (không chia sẻ Key lên repo công khai).",
        caption: "Bước 4: Kiểm tra quota trực tuyến tại vibi.top/docs-setup/vi/usage",
      },
    ],
    note: "BẢO HÀNH FULL 1 THÁNG (BHF): API Key giao thẳng $50 Credit, dùng trong 30 ngày, bảo hành trọn vẹn suốt 1 tháng (1 đổi 1 nếu lỗi Key). Tuyệt đối bảo mật không public API Key.",
    docsUrl: "https://vibi.top/docs-setup/vi/usage",
  },

  "api-grok-100-1-thang-bhf": {
    title: "Hướng dẫn sử dụng API Key Grok xAI $100 tại Vibi.top (Dùng Ngay • BHF)",
    steps: [
      {
        text: "Bước 1: Sao chép trực tiếp mã API Key (sk-...) được giao ngay trên màn hình đơn hàng — dùng thẳng qua OpenAI Compatible SDK, không cần bước redeem web.",
        caption: "Bước 1: Copy API Key Grok xAI $100",
      },
      {
        text: "Bước 2: Điền Base URL: https://vibi.top/v1 và dán API Key vào IDE lập trình hoặc backend AI của bạn.",
        caption: "Bước 2: Kết nối Endpoint https://vibi.top/v1",
      },
      {
        text: "Bước 3: Chọn model grok-4.3, grok-4.5, grok-4.6, grok-4.7 hoặc grok-build-0.1 để suy luận và lập trình Agent ở quy mô lớn.",
        caption: "Bước 3: Vận hành các mô hình xAI thế hệ mới",
      },
      {
        text: "Bước 4: Theo dõi số dư $100 và nhật ký request bất cứ lúc nào tại https://vibi.top/docs-setup/vi/usage.",
        caption: "Bước 4: Giám sát hạn mức sử dụng theo thời gian thực",
      },
    ],
    note: "BẢO HÀNH FULL 1 THÁNG (BHF): API Key cấp thẳng $100 Credit hạn 30 ngày, bảo hành Full 1 tháng. Không để lộ API Key lên GitHub/Client công khai.",
    docsUrl: "https://vibi.top/docs-setup/vi/usage",
  },

  "spotify-premium-3-thang-bhf": {
    title: "Hướng dẫn đăng nhập & bảo quản Tài khoản Spotify Premium 3 Tháng (BHF)",
    steps: [
      "Bước 1: Sao chép thông tin bàn giao theo định dạng Email | Mật khẩu Spotify | Mật khẩu Hotmail hiển thị ở trên.",
      "Bước 2: Mở ứng dụng Spotify trên điện thoại, máy tính hoặc https://open.spotify.com và đăng nhập trực tiếp bằng Email + Mật khẩu Spotify (không cần bật VPN, không cần gắn thẻ).",
      "Bước 3: Để bảo quản tài khoản riêng tư lâu dài, bạn có thể vào mục Hồ sơ (Account Overview) trên web Spotify và đổi sang email/mật khẩu cá nhân của bạn (dùng hộp thư Hotmail kèm theo nếu cần xác nhận đổi mail).",
      "Bước 4: Thưởng thức nhạc chất lượng cao không quảng cáo và tải playlist Offline trọn vẹn 3 tháng.",
    ],
    note: "BẢO HÀNH FULL 3 THÁNG (BHF): 1 đổi 1 nếu mất gói Premium trong suốt thời gian sử dụng.",
  },

  "spotify-premium-3-thang-link": {
    title: "Hướng dẫn kích hoạt Link Spotify Premium 3 Tháng (Cần VPN Mexico & Thẻ 0đ)",
    steps: [
      "Bước 1: Chuẩn bị 1 tài khoản Spotify mới tạo (hoặc tài khoản chưa từng dùng Premium / bản dùng thử trước đó).",
      "Bước 2: Bật ứng dụng VPN ổn định (như NordVPN, Surfshark, ProtonVPN...) và kết nối sang máy chủ Mexico (MX) trước khi mở link.",
      "Bước 3: Mở trình duyệt Chrome, dán Link kích hoạt được cấp ở trên vào thanh địa chỉ, đăng nhập tài khoản Spotify và hoàn tất bước thêm phương thức thanh toán (0đ) theo màn hình.",
      "Bước 4: Sau khi tài khoản báo nâng cấp Premium 3 tháng thành công, bạn có thể tắt VPN và nghe nhạc bình thường tại Việt Nam.",
    ],
    note: "LƯU Ý QUAN TRỌNG: Bắt buộc bật VPN Mexico trước khi bấm link. Một số thẻ nội địa VN có thể bị cổng thanh toán từ chối (khuyến nghị dùng thẻ Visa/MasterCard quốc tế hoặc chọn gói Spotify 3 Tháng Cấp Sẵn BHF nếu muốn đăng nhập dùng ngay không cần VPN/thẻ).",
  },

  "grok-plus-1-thang": {
    title: "Hướng dẫn đăng nhập & sử dụng Tài khoản Grok Plus xAI 1 Tháng",
    steps: [
      "Bước 1: Truy cập https://grok.com hoặc ứng dụng Grok trên điện thoại (iOS / Android).",
      "Bước 2: Chọn đăng nhập bằng Email và nhập chính xác Email | Mật khẩu được hệ thống cấp ở trên.",
      "Bước 3: Bạn được phép đổi mật khẩu riêng để bảo mật, nhưng giữ nguyên email gốc và không liên kết/gỡ tài khoản X.",
      "Bước 4: Bắt đầu sử dụng Grok Chat, DeepSearch, Voice và tạo ảnh Imagine ngay lập tức.",
    ],
    note: "Bảo hành đăng nhập và quyền lợi gói Grok Plus 1 đổi 1 trong 7 ngày đầu. Chỉ dùng trực tiếp trên Grok Web/App (không bảo hành khi gắn vào phần mềm/bot bên thứ 3).",
  },

  "gemini-pro-3-thang-chinh-chu": {
    title: "Hướng dẫn kích hoạt Mã CDK Gemini Pro & 2TB 3 Tháng Chính Chủ",
    steps: [
      "Bước 1: Sao chép mã CDK Key vừa được bàn giao ở trên (nên kích hoạt ngay trong vòng 24 giờ sau khi nhận).",
      "Bước 2: Truy cập cổng kích hoạt chính thức: https://redeem.serviceactivation.in/ và đọc kỹ hướng dẫn trên trang.",
      "Bước 3: Chuẩn bị Gmail cần nâng cấp (định dạng Gmail | Mật khẩu | 2FA) và nhập cùng mã CDK Key để hệ thống tự động nâng lên Chủ nhóm Google Family 2TB + Gemini 4 Argon / 3.8 Flash.",
      "Bước 4: Sau khi kích hoạt thành công, KHÔNG tự ý đóng hồ sơ thanh toán Google (Google Payments Profile) để tránh mất gói. Nếu muốn mời thêm thành viên Family, nên dùng ổn định vài ngày rồi mới thêm.",
    ],
    note: "Bảo hành kích hoạt mã CDK thành công trong 24 giờ kể từ khi nhận đơn. Chỉ hỗ trợ kiểm tra/đổi mã với Key chưa được kích hoạt.",
    docsUrl: "https://redeem.serviceactivation.in/",
  },

  "canva-pro-edu-1-nam-slot": {
    title: "Hướng dẫn nhận lời mời nâng cấp Slot Canva Pro Edu 1 Năm Chính Chủ",
    steps: [
      "Bước 1: Hệ thống đã tự động ghi nhận địa chỉ Email Canva bạn nhập khi đặt hàng và đẩy lệnh mời trực tiếp lên máy chủ.",
      "Bước 2: Mở hộp thư Gmail của bạn (kiểm tra cả mục Hộp thư đến, Quảng cáo và Spam) để tìm thư mời tham gia đội nhóm Canva Pro Education (thường về sau 5 – 30 phút).",
      "Bước 3: Bấm nút 'Chấp nhận lời mời' (Join Team) và đăng nhập tại https://www.canva.com — sau đó chuyển sang không gian đội nhóm (Team) ở góc trên để mở khóa 100% tính năng Pro.",
    ],
    note: "BẢO HÀNH FULL 12 THÁNG (BHF): Mọi thiết kế của bạn được lưu riêng trên tài khoản Canva cá nhân; nếu đội nhóm gặp sự cố trong năm, shop hỗ trợ cấp lại slot mới miễn phí.",
  },

  "linkedin-premium-career-3-thang": {
    title: "Hướng dẫn kích hoạt Link LinkedIn Premium Career 3 Tháng Chính Chủ",
    steps: [
      "Bước 1: Đăng nhập sẵn vào tài khoản LinkedIn cá nhân của bạn trên trình duyệt (yêu cầu tài khoản đã tạo từ 1 tháng trở lên và chưa từng nâng cấp Premium trước đó).",
      "Bước 2: Bấm vào Link khuyến mãi được cấp ở trên (hoặc dán link vào thanh địa chỉ trình duyệt đang đăng nhập LinkedIn).",
      "Bước 3: Xác nhận kích hoạt gói LinkedIn Premium Career 3 tháng và liên kết phương thức thanh toán xác minh (0đ) theo yêu cầu của LinkedIn.",
      "Bước 4: Mở khóa ngay tính năng InMail, xem người đã truy cập hồ sơ và 21.000+ khóa học trên LinkedIn Learning.",
    ],
    note: "Bảo hành link kích hoạt sống 100% trong 24 giờ kể từ lúc nhận. Lưu ý tắt tự động gia hạn (Cancel Renewal) trước khi hết 3 tháng nếu không muốn bị trừ phí ở chu kỳ tiếp theo.",
  },

  "autodesk-1-app-3-nam": {
    title: "Hướng dẫn tải phần mềm sau khi nâng cấp Bản quyền Autodesk 3 Năm",
    steps: [
      "Bước 1: Hệ thống đã tự động gửi địa chỉ Email Autodesk bạn cung cấp khi thanh toán để kích hoạt bản quyền chính chủ 3 năm.",
      "Bước 2: Chờ khoảng 10 – 30 phút để hệ thống hoàn tất cấp phép, sau đó kiểm tra hộp thư Email (kể cả Spam) và bấm nút 'Get Software' nếu có thư xác nhận từ Autodesk.",
      "Bước 3: Đăng nhập tài khoản của bạn tại cổng chính thức: https://manage.autodesk.com/products/all để tải trực tiếp AutoCAD, Revit, 3ds Max, Maya, Civil 3D, Fusion 360... bản gốc không crack.",
    ],
    note: "BẢO HÀNH 1 NĂM (12 THÁNG): Hỗ trợ 1 đổi 1 bản quyền nếu tài khoản mất giấy phép trong năm đầu sử dụng. Liên hệ Hỗ trợ Telegram nếu sau 60 phút chưa thấy mục Products & Services.",
    docsUrl: "https://manage.autodesk.com/products/all",
  },

  "coursera-premium-12-thang": {
    title: "Hướng dẫn đăng nhập & bảo mật Tài khoản Coursera Premium 12 Tháng",
    steps: [
      "Bước 1: Sao chép thông tin bàn giao theo định dạng Email | Mật khẩu | Mã 2FA hiển thị ở trên.",
      "Bước 2: Đăng nhập vào Coursera bằng Email + Mật khẩu được cấp. Khi được hỏi mã xác thực 6 số (2FA), mở https://2fa.live/, dán chuỗi mã 2FA (phần thứ 3) và bấm Submit để lấy 6 chữ số.",
      "Bước 3: Ngay sau khi vào được tài khoản, hãy đổi sang mật khẩu riêng của bạn, liên kết thêm Gmail cá nhân và lưu lại cẩn thận (không thay đổi Email chính của tài khoản).",
      "Bước 4: Chọn bất kỳ khóa học / chứng chỉ chuyên ngành nào trong kho 7.000+ khóa học của Google, IBM, Meta, Stanford... và bấm Enroll miễn phí.",
    ],
    note: "QUAN TRỌNG: Hộp thư email gốc của tài khoản không thể truy cập nhận OTP khôi phục, vì vậy hãy lưu kỹ mật khẩu mới sau khi đổi. Bảo hành đăng nhập & gói Org+ Premium trong 7 ngày đầu.",
  },

  "zoom-pro-14-ngay-bhf": {
    title: "Hướng dẫn đăng nhập & quy định giữ bản quyền Zoom Pro 14 Ngày (BHF)",
    steps: [
      "Bước 1: Mở ứng dụng Zoom Workplace hoặc truy cập https://zoom.us/signin và đăng nhập bằng Email | Mật khẩu được bàn giao ở trên.",
      "Bước 2: Bắt đầu tạo phòng họp 100 người tham gia không giới hạn 40 phút ngay lập tức.",
      "Bước 3: Tuyệt đối KHÔNG đổi mật khẩu tài khoản và KHÔNG bật xác minh 2 bước (2FA / mã OTP dùng một lần) để hệ thống duy trì bản quyền ổn định trọn gói.",
    ],
    note: "BẢO HÀNH FULL 14 NGÀY (BHF): Nếu khách tự ý đổi mật khẩu hoặc bật 2FA/OTP làm gián đoạn gia hạn hệ thống, gói sẽ không đủ điều kiện bảo hành.",
  },

};

/**
 * Hàm phân giải thông minh: Tìm hướng dẫn phù hợp nhất cho sản phẩm
 */
function getGuideStepText(step: GuideStep): string {
  return typeof step === "object" && step !== null ? step.text : String(step);
}

/**
 * Dynamically adapts static product usage instructions to the exact delivery payload
 * actually received from the supplier (`Password + Web OTP`, `Passwordless Web OTP`,
 * `2FA`, `Full Mail`, `Profile/PIN`, `Cookie/Token`, or `Claim Link`).
 */
export function adaptGuideToDeliveredSecret(
  baseGuide: InstructionGuide,
  parsed: ParsedSecretCredential
): InstructionGuide {
  if (!parsed || !parsed.raw) return baseGuide;

  const getCombinedText = (list: GuideStep[]) =>
    list.map(getGuideStepText).join("\n").toLowerCase();

  const initialCombined = getCombinedText(baseGuide.steps);

  // Case 1: Supplier switched delivery to a direct Claim / Invite Link instead of username|password
  if (
    !parsed.isAccount &&
    parsed.deliveryMode === "CLAIM_LINK" &&
    parsed.claimUrl &&
    !initialCombined.includes("liên kết") &&
    !initialCombined.includes("mở link") &&
    !initialCombined.includes("lời mời") &&
    !initialCombined.includes("dns")
  ) {
    return {
      ...baseGuide,
      title: baseGuide.title.includes("Liên kết")
        ? baseGuide.title
        : "Hướng dẫn kích hoạt qua Liên kết (Tự động)",
      steps: [
        "Bước 1: Đăng nhập sẵn tài khoản cá nhân của bạn trên trình duyệt web.",
        `Bước 2: Bấm nút "Mở link" ở khung bàn giao phía trên (${parsed.claimUrl}) để mở liên kết kích hoạt / lời mời.`,
        "Bước 3: Xác nhận kích hoạt gói trên màn hình hiện ra để hoàn tất.",
      ],
    };
  }

  if (!parsed.isAccount) {
    return baseGuide;
  }

  let steps: GuideStep[] = [...baseGuide.steps];
  let note = baseGuide.note;

  // Case 2: Passwordless Web OTP delivery (Email + Web OTP link, no password)
  if (!parsed.password && parsed.webOtpUrl) {
    steps = steps.map((step) => {
      const txt = getGuideStepText(step);
      const replaceStep = (nextText: string): GuideStep =>
        typeof step === "object" && step !== null ? { ...step, text: nextText } : nextText;

      if (/use password instead/i.test(txt) || /nhập mật khẩu|email \| mật khẩu/i.test(txt)) {
        return replaceStep(
          `Đăng nhập qua Web OTP: Nhập Email được cấp, bấm gửi mã OTP về email rồi nhấn nút "Mở Web OTP" ở khung bàn giao phía trên (${parsed.webOtpUrl}) để mở hộp thư lấy mã xác nhận (gói này đăng nhập bằng mã OTP).`
        );
      }
      if (/nhập mật khẩu để hoàn tất/i.test(txt)) {
        return replaceStep(
          "Nhập mã OTP vừa lấy từ hộp thư Webmail để hoàn tất đăng nhập và sử dụng ngay."
        );
      }
      return step;
    });
  }

  // Case 3: Password + Web OTP delivery (e.g. Muse AI / AI accounts with Webmail OTP link attached)
  if (parsed.password && parsed.webOtpUrl) {
    steps = steps.map((step) => {
      const txt = getGuideStepText(step);
      const replaceStep = (nextText: string): GuideStep =>
        typeof step === "object" && step !== null ? { ...step, text: nextText } : nextText;

      if (/use password instead/i.test(txt)) {
        return replaceStep(
          `Bước 2: Nhập địa chỉ Email được cấp ở trên và bấm 'Next'. Bạn có thể bấm 'Use password instead' để đăng nhập bằng Mật khẩu được bàn giao, HOẶC bấm nút "Mở Web OTP" phía trên (${parsed.webOtpUrl}) để lấy mã OTP trực tiếp từ hộp thư.`
        );
      }
      return step;
    });

    if (
      !/web\s*otp|webmail|hộp\s*thư|liên kết otp|tool\s*lấy\s*mã/i.test(getCombinedText(steps))
    ) {
      steps.push(
        `Lấy mã xác minh qua Web OTP: Khi ứng dụng gửi mã OTP về email, bấm nút "Mở Web OTP" ở khung bàn giao phía trên (${parsed.webOtpUrl}) để đọc hộp thư và lấy mã ngay.`
      );
    }

    if (note && /bị khóa hộp thư|không nhận được email\/otp/i.test(note)) {
      note = `${note} (Lưu ý: Đơn này đã kèm sẵn liên kết Web OTP riêng ở phía trên để bạn chủ động nhận mã khi cần.)`;
    }
  }

  // Case 4: Dynamic 2FA addition
  if (parsed.twoFactor && !/2fa/i.test(getCombinedText(steps))) {
    steps.push(
      "Xác thực bảo mật 2FA: Sao chép Mã bảo mật 2FA ở khung phía trên, mở https://2fa.live và dán vào để lấy mã OTP 6 số đăng nhập."
    );
  }

  // Case 5: Dynamic Full Mail / Mail Password addition
  if (
    parsed.fullMailToken &&
    !/dongvanfb|chuỗi đọc otp|đọc hộp thư otp/i.test(getCombinedText(steps))
  ) {
    steps.push(
      'Đọc OTP hộp thư gốc tự động: Sao chép "Chuỗi đọc OTP Mail" phía trên rồi dán vào https://dongvanfb.net/read_mail_box khi cần lấy mã xác minh email.'
    );
  } else if (
    parsed.mailPassword &&
    !parsed.webOtpUrl &&
    !/email gốc|mật khẩu mail|webmail/i.test(getCombinedText(steps))
  ) {
    steps.push(
      'Đăng nhập hộp thư gốc nhận OTP: Dùng "Mật khẩu Email gốc" kèm theo ở trên nếu ứng dụng gửi mã xác minh về email.'
    );
  }

  // Case 6: Dynamic Profile / PIN addition
  if (
    (parsed.profile || parsed.pin) &&
    !/\bpin\b|\bprofile\b|hồ\s*sơ/i.test(getCombinedText(steps))
  ) {
    steps.push(
      `Chọn đúng ${parsed.profile ? `Hồ sơ (${parsed.profile})` : "hồ sơ được cấp"}${
        parsed.pin ? ` và nhập Mã PIN (${parsed.pin})` : ""
      } khi mở ứng dụng để đảm bảo sử dụng ổn định.`
    );
  }

  // Case 7: Dynamic Cookie / Token addition
  if (parsed.cookieOrToken && !/cookie|token/i.test(getCombinedText(steps))) {
    steps.push(
      'Dữ liệu Token / Cookie kèm theo: Sao chép chuỗi Token / Cookie ở ô bàn giao phía trên nếu đăng nhập theo phiên làm việc.'
    );
  }

  return {
    ...baseGuide,
    steps,
    note,
  };
}

function resolveBaseProductInstruction(params: {
  slug?: string;
  title?: string;
  type?: string;
  rawSecret?: string;
}): InstructionGuide {
  const cleanSlug = (params.slug || "").toLowerCase().trim();
  const cleanTitle = (params.title || "").toLowerCase().trim();
  const rawSecret = (params.rawSecret || "").trim();
  const type = params.type || "LICENSE_KEY";

  // 1. Kiểm tra khớp chính xác slug trong bảng PRODUCT_GUIDES
  if (cleanSlug && PRODUCT_GUIDES[cleanSlug]) {
    return PRODUCT_GUIDES[cleanSlug];
  }

  // 2. Kiểm tra từ khóa trong slug hoặc title
  // 2.1 Telegram (Chặn các gói Buff/Tăng tương tác Telegram đi nhầm sang hướng dẫn tài khoản Telegram Premium)
  if (
    (cleanSlug.includes("tele") || cleanTitle.includes("tele") || cleanTitle.includes("telegram")) &&
    !cleanSlug.startsWith("tang-") &&
    !cleanTitle.includes("member") &&
    !cleanTitle.includes("view")
  ) {
    return PRODUCT_GUIDES["telegram"];
  }

  // 2.2 Codex / ModelAPI
  if (
    cleanSlug.includes("codex") ||
    cleanTitle.includes("codex") ||
    cleanTitle.includes("modelapi") ||
    (rawSecret.startsWith("sk-") && !cleanTitle.includes("claude"))
  ) {
    return PRODUCT_GUIDES["codex-credit-10usd"];
  }

  // 2.3 Claude API
  if (cleanSlug.includes("claude") || cleanTitle.includes("claude")) {
    return PRODUCT_GUIDES["claude-api"];
  }

  // 2.4 Cursor
  if (cleanSlug.includes("cursor") || cleanTitle.includes("cursor")) {
    return PRODUCT_GUIDES["cursor-pro"];
  }

  // 2.5 Windows (tránh nhầm từ khóa "wink")
  if (
    (cleanSlug.includes("win") || cleanTitle.includes("win")) &&
    !cleanSlug.includes("wink") &&
    !cleanTitle.includes("wink")
  ) {
    return PRODUCT_GUIDES["key-windows-10-11-pro"] || PRODUCT_GUIDES["windows-11-pro"];
  }

  // 2.6 Office
  if (cleanSlug.includes("office") || cleanTitle.includes("office")) {
    return PRODUCT_GUIDES["office-365"];
  }

  // 2.7 Capcut Pro
  if (cleanSlug.includes("capcut") || cleanTitle.includes("capcut")) {
    return PRODUCT_GUIDES["capcut"];
  }

  // 2.8 Meitu VIP
  if (cleanSlug.includes("meitu") || cleanTitle.includes("meitu")) {
    if (
      cleanSlug.includes("1-nam") ||
      cleanSlug.includes("12-thang") ||
      cleanTitle.includes("1 năm") ||
      cleanTitle.includes("3 thiết bị")
    ) {
      return PRODUCT_GUIDES["meitu-vip-1-nam"];
    }
    if (
      cleanSlug.includes("1-thang") ||
      cleanSlug.includes("30-ngay") ||
      cleanTitle.includes("1 tháng") ||
      cleanTitle.includes("30 ngày")
    ) {
      return PRODUCT_GUIDES["meitu-vip-1-thang"];
    }
    return PRODUCT_GUIDES["meitu-vip-7-ngay"] || PRODUCT_GUIDES["meitu"];
  }

  // 2.9 Gemini Pro & Google Drive
  if (
    cleanSlug.includes("gemini") ||
    cleanTitle.includes("gemini") ||
    cleanSlug.includes("google-one") ||
    cleanTitle.includes("google one") ||
    rawSecret.includes("gemini") ||
    rawSecret.includes("serviceactivation") ||
    rawSecret.includes("geminiactivation")
  ) {
    if (
      cleanSlug.includes("family") ||
      cleanTitle.includes("family") ||
      rawSecret.includes("2fa") ||
      rawSecret.includes("|")
    ) {
      return (
        PRODUCT_GUIDES["tai-khoan-gemini-pro-argon-4-chu-family-3-thang"] ||
        PRODUCT_GUIDES["gemini-pro-argon-4-family-5tb"]
      );
    }
    if (
      cleanSlug.includes("gemini-pro-3-thang") ||
      (cleanSlug.includes("gemini") && cleanTitle.includes("3 tháng") && !cleanTitle.includes("family"))
    ) {
      return PRODUCT_GUIDES["gemini-pro-3-thang-chinh-chu"];
    }
    return (
      PRODUCT_GUIDES["gemini-pro-5tb-1-nam-slot-chinh-chu"] ||
      PRODUCT_GUIDES["gemini-advanced-18-thang"]
    );
  }

  // 2.10 Adobe (phân biệt bản Slot chính chủ với bản tài khoản cấp sẵn)
  if (cleanSlug.includes("adobe") || cleanTitle.includes("adobe")) {
    if (cleanSlug.includes("express") || cleanTitle.includes("express")) {
      return PRODUCT_GUIDES["adobe-express-12-thang"];
    }
    if (cleanSlug.includes("slot") || cleanTitle.includes("slot")) {
      return PRODUCT_GUIDES["adobe-all-apps-slot-1-thang"];
    }
    return PRODUCT_GUIDES["adobe-full-apps-1-thang"];
  }

  // 2.11 Xingtu
  if (cleanSlug.includes("xingtu") || cleanTitle.includes("xingtu") || cleanTitle.includes("tinh tu")) {
    return PRODUCT_GUIDES["xingtu-vip-30-ngay"];
  }

  // 2.12 Quizlet
  if (cleanSlug.includes("quizlet") || cleanTitle.includes("quizlet")) {
    return PRODUCT_GUIDES["quizlet-plus-1-thang"];
  }

  // 2.14 YouTube Premium (Không áp dụng cho các gói Buff View/Like YouTube)
  if (
    (cleanSlug.includes("youtube") || cleanTitle.includes("youtube")) &&
    !cleanSlug.startsWith("tang-") &&
    !cleanTitle.includes("tăng ") &&
    !cleanTitle.includes("buff")
  ) {
    return PRODUCT_GUIDES["youtube-premium-1-thang"] || PRODUCT_GUIDES["youtube-premium-1-nam"];
  }

  // 2.13 Photoroom
  if (cleanSlug.includes("photoroom") || cleanTitle.includes("photoroom")) {
    return PRODUCT_GUIDES["photoroom-max-7-ngay"];
  }

  // 2.13b ElevenLabs Voice AI (trước check BHF)
  if (cleanSlug.includes("elevenlabs") || cleanTitle.includes("elevenlabs")) {
    if (cleanSlug.includes("100k") || cleanTitle.includes("100k")) {
      return PRODUCT_GUIDES["elevenlabs-redeem-100k-credit"];
    }
    if (cleanSlug.includes("1m") || cleanTitle.includes("1m") || cleanTitle.includes("1 triệu")) {
      return PRODUCT_GUIDES["elevenlabs-redeem-1m-credit"];
    }
    if (cleanSlug.includes("300k") || cleanTitle.includes("300k")) {
      return PRODUCT_GUIDES["elevenlabs-redeem-300k-credit"];
    }
    return PRODUCT_GUIDES["elevenlabs-redeem-131k-credit"];
  }

  // 2.13c MiniMax Speech AI (trước check BHF)
  if (cleanSlug.includes("minimax") || cleanTitle.includes("minimax")) {
    return PRODUCT_GUIDES["minimax-redeem-100k-credit"];
  }

  // 2.13d Higgsfield AI Video (trước check BHF)
  if (cleanSlug.includes("higgsfield") || cleanTitle.includes("higgsfield")) {
    return PRODUCT_GUIDES["higgsfield-genjutsu-1-thang"];
  }

  // 2.13e Zoom Pro (trước check BHF vì slug chứa "bhf")
  if (cleanSlug.includes("zoom") || cleanTitle.includes("zoom")) {
    if (cleanSlug.includes("14-ngay") || cleanTitle.includes("14 ngày")) {
      return PRODUCT_GUIDES["zoom-pro-14-ngay-bhf"];
    }
    return PRODUCT_GUIDES["zoom-pro-28-ngay-bhf"];
  }

  // 2.13e2 Spotify Premium
  if (cleanSlug.includes("spotify") || cleanTitle.includes("spotify")) {
    if (cleanSlug.includes("link") || cleanTitle.includes("link")) {
      return PRODUCT_GUIDES["spotify-premium-3-thang-link"];
    }
    return PRODUCT_GUIDES["spotify-premium-3-thang-bhf"];
  }

  // 2.13e3 Coursera, LinkedIn, Autodesk, Canva Edu Slot
  if (cleanSlug.includes("coursera") || cleanTitle.includes("coursera")) {
    return PRODUCT_GUIDES["coursera-premium-12-thang"];
  }
  if (cleanSlug.includes("linkedin") || cleanTitle.includes("linkedin")) {
    return PRODUCT_GUIDES["linkedin-premium-career-3-thang"];
  }
  if (cleanSlug.includes("autodesk") || cleanTitle.includes("autodesk") || cleanTitle.includes("autocad")) {
    return PRODUCT_GUIDES["autodesk-1-app-3-nam"];
  }
  if (cleanSlug.includes("canva-pro-edu") || (cleanSlug.includes("canva") && cleanSlug.includes("edu"))) {
    return PRODUCT_GUIDES["canva-pro-edu-1-nam-slot"];
  }

  // 2.13f iLovePDF Premium (trước check BHF)
  if (cleanSlug.includes("ilovepdf") || cleanTitle.includes("ilovepdf")) {
    return PRODUCT_GUIDES["ilovepdf-premium-1-nam"];
  }

  // 2.13g Grammarly AI Pro (trước check BHF vì slug chứa "bhf")
  if (cleanSlug.includes("grammarly") || cleanTitle.includes("grammarly")) {
    return PRODUCT_GUIDES["grammarly-ai-pro-1-thang-bhf"];
  }

  // 2.13h DeepSeek API (trước check BHF vì slug chứa "bhf")
  if (cleanSlug.includes("deepseek") || cleanTitle.includes("deepseek")) {
    if (cleanSlug.includes("100") || cleanTitle.includes("$100")) {
      return PRODUCT_GUIDES["api-deepseek-100-1-thang-bhf"];
    }
    return PRODUCT_GUIDES["api-deepseek-10-1-thang-bhf"];
  }

  // 2.13i Grok API vs Grok Plus vs Grok Combo (trước check BHF vì slug chứa "bhf")
  if (cleanSlug.includes("grok") || cleanTitle.includes("grok")) {
    if (cleanSlug.includes("api") || cleanTitle.includes("api")) {
      if (cleanSlug.includes("100") || cleanTitle.includes("$100")) {
        return PRODUCT_GUIDES["api-grok-100-1-thang-bhf"];
      }
      return PRODUCT_GUIDES["api-grok-50-1-thang-bhf"];
    }
    if (cleanSlug.includes("cursor") || cleanTitle.includes("cursor")) {
      return PRODUCT_GUIDES["grok-premium-cursor-ai"];
    }
    return PRODUCT_GUIDES["grok-plus-1-thang"];
  }

  // 2.14 ChatGPT Business Admin 5 Slot, Business Slot Email, Plus BH7D, Plus BHF, Plus Tiết Kiệm
  if (cleanSlug.includes("chatgpt") || cleanTitle.includes("chatgpt") || cleanSlug.includes("openai")) {
    if (cleanSlug.includes("admin") || cleanSlug.includes("5-slot") || cleanTitle.includes("admin")) {
      return PRODUCT_GUIDES["chatgpt-business-admin-5-slot-1-thang"];
    }
    if (cleanSlug.includes("slot") && (cleanSlug.includes("business") || cleanTitle.includes("business"))) {
      if (cleanSlug.includes("bh24h") || cleanSlug.includes("tiet-kiem") || cleanTitle.includes("24h")) {
        return PRODUCT_GUIDES["slot-chatgpt-business-1-thang-bh24h"];
      }
      return PRODUCT_GUIDES["slot-chatgpt-business-1-thang"];
    }
    if (cleanSlug.includes("bh7d") || cleanTitle.includes("7 ngày")) {
      return PRODUCT_GUIDES["chatgpt-plus-1-thang-bh7d"];
    }
    if (cleanSlug.includes("kbh") || cleanTitle.includes("kbh") || cleanTitle.includes("trải nghiệm")) {
      return PRODUCT_GUIDES["chatgpt-plus-1-thang-kbh"];
    }
    if (cleanSlug.includes("bhf") || cleanTitle.includes("bhf") || cleanTitle.includes("bảo hành full")) {
      return PRODUCT_GUIDES["chatgpt-plus-1-thang-bhf"];
    }
    return PRODUCT_GUIDES["chatgpt-plus-1-thang"];
  }

  // 2.15 OpenAI fallback
  if (cleanTitle.includes("openai") || cleanTitle.includes("gpt-4") || cleanTitle.includes("gpt-6")) {
    return PRODUCT_GUIDES["chatgpt-plus-1-thang"];
  }

  // 2.16 HMA VPN
  if (cleanSlug.includes("hma") || cleanTitle.includes("hma")) {
    return PRODUCT_GUIDES["key-hma-vpn-1-thang"];
  }

  // 2.17 Adobe Express
  if (cleanSlug.includes("express") || cleanTitle.includes("express")) {
    return PRODUCT_GUIDES["adobe-express-12-thang"];
  }

  // 2.18 Suno AI
  if (cleanSlug.includes("suno") || cleanTitle.includes("suno")) {
    return PRODUCT_GUIDES["suno-ai-pro-1-thang"];
  }

  // 2.19 NordVPN
  if (cleanSlug.includes("nordvpn") || cleanTitle.includes("nordvpn")) {
    return PRODUCT_GUIDES["nordvpn-premium-3-thang"];
  }

  // 2.19b Locket Gold
  if (cleanSlug.includes("locket") || cleanTitle.includes("locket")) {
    return PRODUCT_GUIDES["locket-gold"];
  }

  // 2.19c Muse AI (phù hợp mọi slug/tên Muse AI kể cả gói mới hoặc đổi tên)
  if (cleanSlug.includes("muse") || cleanTitle.includes("muse ai")) {
    if (cleanSlug.includes("31") || cleanTitle.includes("31")) {
      return PRODUCT_GUIDES["muse-ai-31-ty-token"];
    }
    return PRODUCT_GUIDES["muse-ai-2-ty-token"];
  }

  // 2.20 SMM Services (TikTok / Facebook / Instagram / Telegram / YouTube / Shopee)
  if (
    cleanSlug.startsWith("tang-") ||
    cleanSlug.includes("tang-tim") ||
    cleanSlug.includes("tang-like") ||
    cleanSlug.includes("tang-follow") ||
    cleanSlug.includes("tang-view") ||
    cleanSlug.includes("tang-yeu-thich") ||
    cleanSlug.includes("tang-chia-se") ||
    cleanSlug.includes("tang-member") ||
    cleanTitle.includes("tiktok") ||
    cleanTitle.includes("facebook") ||
    cleanTitle.includes("instagram") ||
    cleanTitle.includes("shopee") ||
    cleanTitle.includes("telegram") ||
    cleanTitle.includes("youtube")
  ) {
    return PRODUCT_GUIDES["smm-service"];
  }


  // 3. Fallback theo Product Type mặc định
  switch (type) {
    case "ACCOUNT":
      return {
        title: "Hướng dẫn đăng nhập Tài khoản",
        steps: [
          "Truy cập ứng dụng hoặc trang chủ của dịch vụ.",
          "Đăng nhập bằng tài khoản và mật khẩu được cung cấp ở trên.",
          "Nếu có chỉ định Profile, vui lòng chọn đúng Profile được bàn giao.",
        ],
        note: "Không tự ý thay đổi thông tin tài khoản để đảm bảo quyền lợi bảo hành.",
      };
    case "COURSE_LINK":
      return {
        title: "Thông tin liên kết dịch vụ & Khóa học",
        steps: [
          "Bấm vào liên kết được cấp ở trên hoặc dán vào trình duyệt web.",
          "Hệ thống sẽ tự động kích hoạt dịch vụ hoặc điều hướng đến tài nguyên của bạn.",
        ],
        note: "Nếu gặp sự cố về liên kết, vui lòng liên hệ đội ngũ hỗ trợ.",
      };
    case "LICENSE_KEY":
    default:
      return {
        title: "Hướng dẫn kích hoạt Key bản quyền",
        steps: [
          "Mở ứng dụng hoặc phần Cài đặt của phần mềm / dịch vụ.",
          "Chọn 'Nhập khóa sản phẩm' hoặc dán mã kích hoạt được cung cấp ở trên.",
          "Làm theo hướng dẫn trên màn hình để hoàn tất kích hoạt.",
        ],
        note: "Mã bản quyền chỉ sử dụng cho số lượng thiết bị theo gói đã mua.",
      };
  }
}

export function resolveProductInstruction(params: {
  slug?: string;
  title?: string;
  type?: string;
  rawSecret?: string;
}): InstructionGuide {
  const baseGuide = resolveBaseProductInstruction(params);
  const rawSecret = (params.rawSecret || "").trim();
  if (!rawSecret) {
    return baseGuide;
  }
  const parsed = parseSecretItem(rawSecret, params.type);
  return adaptGuideToDeliveredSecret(baseGuide, parsed);
}
