/**
 * add-batch2-products.js
 * Idempotent upsert script for Storefront Catalog Expansion Batch 2 (13 automated products)
 * plus Batch 1 polish (nordvpn-premium-3-thang.originalPrice = 199000).
 *
 * Strictly complies with:
 * - White-label storefront rules (zero internal supplier names, zero raw "BHF" in customer text)
 * - Healthy margins (50% - 85%+) & .000d Charm Pricing
 * - Clean slugs & collision-free product titles
 * - Does NOT alter inactive zoom-pro-1-thang-ready or stale GENZSHOP api-claude-* rows
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const BATCH2_PRODUCTS = [
  // =========================================================================
  // 1. VOICE & VIDEO AI (ai-tool)
  // =========================================================================
  {
    categorySlug: "ai-tool",
    product: {
      slug: "elevenlabs-redeem-100k-credit",
      title: "Mã Nạp ElevenLabs 100K Credit (GenVoice.pro • Không Hết Hạn)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/elevenlabs.svg",
      price: 69000,
      originalPrice: 120000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Hệ thống cấp tự động mã Code Redeem 100.000 Credit ngay sau thanh toán để nạp trực tiếp tại https://genvoice.pro/.
• Thời hạn & Thiết bị: Credit bảo lưu không hết hạn theo tháng, không giới hạn số lượng thiết bị và có thể chia sẻ cho nhiều người cùng dùng.
• Quyền lợi mở rộng: Chất lượng chuyển văn bản thành giọng nói ElevenLabs siêu tự nhiên, đồng thời được dùng kèm model MiniMax và miễn phí model CapCut ngay trên GenVoice.pro.
• Bảo hành: Bảo hành mã Code kích hoạt hợp lệ và đủ 100K Credit lúc nạp (mỗi mã dùng 1 lần duy nhất).`,
    },
    mapping: {
      supplierCode: "DKEY_API",
      supplierProductCode: "6acf7e8245252652925118ca",
      supplierPrice: 40000,
      supplierStock: 11,
      markupType: "FIXED_AMOUNT",
      markupValue: 29000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 40000,
        redeemPortal: "https://genvoice.pro/",
        warrantyPolicy: "Bảo hành kích hoạt đủ 100K Credit trên GenVoice.pro.",
      }),
    },
  },
  {
    categorySlug: "ai-tool",
    product: {
      slug: "elevenlabs-redeem-131k-credit",
      title: "Mã Nạp ElevenLabs 131K Credit (Vibi.pro • Không Hết Hạn)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/elevenlabs.svg",
      price: 139000,
      originalPrice: 240000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Hệ thống cấp tự động mã Code 131.000 Credit ngay sau khi thanh toán, nạp trực tiếp tại cổng https://vibi.pro.
• Chất lượng chính thức: Truy cập trực tiếp mô hình giọng nói chính thức từ ElevenLabs v2/v3 & MiniMax với thư viện hơn 10.000+ giọng đọc đa ngôn ngữ tự nhiên.
• Không hết hạn theo tháng: Bạn chỉ trừ Credit theo lượng ký tự thực tế sử dụng; số dư còn lại được bảo lưu và bảo vệ xuyên suốt trong tài khoản Vibi.pro.
• Bảo hành toàn diện: Hỗ trợ 1 đổi 1 nếu mã không kích hoạt được, thiếu số lượng Credit hoặc phát sinh lỗi kỹ thuật từ hệ thống Vibi.pro.`,
    },
    mapping: {
      supplierCode: "SHOPHXN_API",
      supplierProductCode: "6ac7bb6f1395733abb16cd09",
      supplierPrice: 90000,
      supplierStock: 1175,
      markupType: "FIXED_AMOUNT",
      markupValue: 49000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 90000,
        redeemPortal: "https://vibi.pro",
        warrantyPolicy: "Bảo hành lỗi mã Code khi nạp, sai Credit và sự cố hệ thống Vibi.pro.",
      }),
    },
  },
  {
    categorySlug: "ai-tool",
    product: {
      slug: "elevenlabs-redeem-300k-credit",
      title: "Mã Nạp ElevenLabs 300K Credit (Vibi.pro • Không Hết Hạn)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/elevenlabs.svg",
      price: 259000,
      originalPrice: 450000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Cấp tự động mã Code quy đổi 300.000 Credit ngay trên màn hình đơn hàng, kích hoạt trực tiếp tại https://vibi.pro.
• Quyền lợi Studio: Khai thác trực tiếp các mô hình giọng nói AI chính thức từ ElevenLabs & MiniMax với hơn 10.000+ giọng đọc đa ngôn ngữ cho Podcast, Review Phim, YouTube/TikTok.
• Credit không hết hạn: Số dư được lưu vĩnh viễn không bị reset cuối tháng và được bảo vệ xuyên suốt quá trình sử dụng.
• Bảo hành toàn diện: Bảo hành mã kích hoạt hợp lệ, đủ 300K Credit lúc nạp và hỗ trợ sự cố từ hệ thống Vibi.pro.`,
    },
    mapping: {
      supplierCode: "DKEY_API",
      supplierProductCode: "6acf7e9a4525265292511ff1",
      supplierPrice: 165000,
      supplierStock: 111,
      markupType: "FIXED_AMOUNT",
      markupValue: 94000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 165000,
        redeemPortal: "https://vibi.pro",
        warrantyPolicy: "Bảo hành mã Code, đủ 300K Credit không hết hạn và sự cố hệ thống Vibi.pro.",
        alternativeSuppliers: [
          {
            supplierCode: "CHODAUMOI_API",
            supplierProductCode: "ds_plaz5s",
            supplierPrice: 170000,
          },
        ],
      }),
    },
  },
  {
    categorySlug: "ai-tool",
    product: {
      slug: "elevenlabs-redeem-1m-credit",
      title: "Mã Nạp ElevenLabs 1M Credit (1 Triệu Credit • Vibi.pro)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/elevenlabs.svg",
      price: 529000,
      originalPrice: 890000,
      minQuantity: 1,
      maxQuantity: 3,
      isActive: true,
      description: `• Hình thức nhận: Cấp tự động mã Code dung lượng lớn 1.000.000 (1M) Credit, nhập đổi thưởng trực tiếp tại https://vibi.pro.
• Tối ưu chi phí Studio: Giải pháp tiết kiệm nhất cho ekip dựng video, kênh YouTube Faceless, sách nói Audiobook và lồng tiếng đa ngôn ngữ quy mô lớn.
• Không giới hạn thời hạn: Credit chính thức ElevenLabs & MiniMax không hết hạn theo tháng, trừ đúng theo lượng sử dụng thực tế.
• Bảo hành: Cam kết mã kích hoạt chuẩn đủ 1.000.000 Credit và hỗ trợ xuyên suốt mọi lỗi kỹ thuật trên Vibi.pro.`,
    },
    mapping: {
      supplierCode: "CHODAUMOI_API",
      supplierProductCode: "ds_pl0d9k",
      supplierPrice: 345000,
      supplierStock: 39,
      markupType: "FIXED_AMOUNT",
      markupValue: 184000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 345000,
        redeemPortal: "https://vibi.pro",
        warrantyPolicy: "Bảo hành đủ 1.000.000 Credit, lỗi Code và lỗi hệ thống Vibi.pro.",
      }),
    },
  },
  {
    categorySlug: "ai-tool",
    product: {
      slug: "minimax-redeem-100k-credit",
      title: "Mã Nạp MiniMax Speech 100K Credit (GenVoice.pro • Không Hết Hạn)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/minimax.svg",
      price: 89000,
      originalPrice: 159000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Hệ thống cấp tự động mã Code 100.000 Credit ngay sau khi thanh toán để kích hoạt tại https://genvoice.pro/.
• Thời hạn & Thiết bị: Tín dụng không hết hạn theo tháng, không giới hạn thiết bị và có thể chia sẻ cho nhiều người cùng dùng.
• Quyền lợi tích hợp: Chuyên dụng cho giọng đọc MiniMax Speech tiếng Việt & đa ngôn ngữ truyền cảm, kèm quyền dùng thêm ElevenLabs và miễn phí model CapCut trên GenVoice.pro.
• Bảo hành: Bảo hành kích hoạt đủ 100K Credit hợp lệ ngay lần nạp đầu tiên.`,
    },
    mapping: {
      supplierCode: "SHOPHXN_API",
      supplierProductCode: "6ab46bf20944def028cc11dd",
      supplierPrice: 59000,
      supplierStock: 12,
      markupType: "FIXED_AMOUNT",
      markupValue: 30000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 59000,
        redeemPortal: "https://genvoice.pro/",
        warrantyPolicy: "Bảo hành kích hoạt đủ 100K Credit trên GenVoice.pro.",
      }),
    },
  },
  {
    categorySlug: "ai-tool",
    product: {
      slug: "higgsfield-genjutsu-1-thang",
      title: "Tài Khoản Higgsfield AI Genjutsu 1 Tháng (Motion & Swap Video)",
      type: "ACCOUNT",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/higgsfield.svg",
      price: 59000,
      originalPrice: 119000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Cấp sẵn tài khoản tự động theo định dạng TK Higgsfield | MK Higgsfield | Liên kết nhận mã OTP ngay sau khi thanh toán.
• Quyền lợi Genjutsu: Gói Free mở khóa tạo 1 video AI bằng Motion hoặc Swap trên mô hình Higgsfield Genjutsu (https://higgsfield.ai/ai/video?model=genjutsu), độ phân giải 480p hoặc 720p, tối đa 30 giây/video.
• Lưu ý vận hành: Thời gian máy chủ kết xuất thường khoảng 20 phút/video (tùy khung giờ); vui lòng không tắt bật lại nhiều lần khi đang render để tránh mất slot.
• Bảo hành: Bảo hành đăng nhập thành công, nhận OTP và quyền tạo video Genjutsu trong 24 giờ đầu kể từ khi nhận đơn.`,
    },
    mapping: {
      supplierCode: "DKEY_API",
      supplierProductCode: "6ad5db29c5673b62ff1b36e9",
      supplierPrice: 35000,
      supplierStock: 52,
      markupType: "FIXED_AMOUNT",
      markupValue: 24000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 35000,
        warrantyPolicy: "Bảo hành đăng nhập & kiểm tra quyền tạo video Genjutsu trong 24 giờ đầu.",
        alternativeSuppliers: [
          {
            supplierCode: "DKEY_API",
            supplierProductCode: "6ad21a5e02296012a344f2e7",
            supplierPrice: 39000,
          },
        ],
      }),
    },
  },

  // =========================================================================
  // 2. PRODUCTIVITY & SOFTWARE (hoc-tap-phan-mem)
  // =========================================================================
  {
    categorySlug: "hoc-tap-phan-mem",
    product: {
      slug: "zoom-pro-28-ngay-bhf",
      title: "Tài Khoản Zoom Pro 28 Ngày (100 Thành Viên • Bảo Hành Full)",
      type: "ACCOUNT",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/zoom-pro.svg",
      price: 79000,
      originalPrice: 199000,
      minQuantity: 1,
      maxQuantity: 3,
      isActive: true,
      description: `• Hình thức nhận: Cấp sẵn tài khoản Zoom Pro bản quyền theo định dạng Email | Mật khẩu | Link Webmail OTP tự động ngay sau thanh toán.
• Quyền lợi phòng họp: Mở phòng họp trực tuyến sức chứa tới 100 thành viên, thời lượng liên tục tối đa 30 giờ mỗi cuộc họp (không bị ngắt 40 phút), chia phòng Breakout Rooms và ghi hình Cloud/Local.
• Hướng dẫn đăng nhập & OTP: Nếu Zoom hỏi bật 2FA hãy chọn Bỏ qua (Skip). Nếu Webmail hiển thị dãy '333333' ở danh sách bên ngoài, hãy bấm click thẳng vào bên trong thư để đọc mã OTP 6 số thật.
• Bảo hành Full 28 Ngày: Bảo hành 1 đổi 1 trọn vẹn suốt 28 ngày sử dụng (vui lòng không tự ý đổi email hoặc mật khẩu gốc của tài khoản).`,
    },
    mapping: {
      supplierCode: "DKEY_API",
      supplierProductCode: "6aa37a4b0de12c6992d4784a",
      supplierPrice: 50000,
      supplierStock: 5,
      markupType: "FIXED_AMOUNT",
      markupValue: 29000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 50000,
        warrantyPolicy: "Bảo hành Full 28 ngày (100 thành viên, 30h/cuộc họp).",
      }),
    },
  },
  {
    categorySlug: "hoc-tap-phan-mem",
    product: {
      slug: "ilovepdf-premium-1-nam",
      title: "Tài Khoản iLovePDF Premium 1 Năm (Xử Lý PDF Bản Quyền)",
      type: "ACCOUNT",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/ilovepdf.svg",
      price: 69000,
      originalPrice: 149000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Cấp sẵn tài khoản iLovePDF Premium bản quyền thời hạn 1 năm (Email | Mật khẩu) ngay sau khi thanh toán.
• Tính năng mở khóa: Không giới hạn dung lượng & xử lý hàng loạt tệp PDF — Nén file siêu nhẹ, Gộp/Tách PDF, Chuyển đổi PDF sang Word/Excel/PowerPoint chuẩn bố cục, OCR nhận dạng chữ và Ký số không quảng cáo.
• Đa nền tảng: Đăng nhập dùng mượt mà trên trình duyệt Web (https://www.ilovepdf.com/), ứng dụng Desktop Windows/Mac và iOS/Android.
• Bảo hành: Bảo hành đăng nhập thành công và kích hoạt trọn quyền lợi iLovePDF Premium 1 năm trong 24 giờ đầu kể từ khi nhận đơn.`,
    },
    mapping: {
      supplierCode: "CHODAUMOI_API",
      supplierProductCode: "ds_37hiax",
      supplierPrice: 39000,
      supplierStock: 38,
      markupType: "FIXED_AMOUNT",
      markupValue: 30000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 39000,
        warrantyPolicy: "Bảo hành đăng nhập và quyền lợi iLovePDF Premium 1 năm trong 24h đầu.",
      }),
    },
  },
  {
    categorySlug: "hoc-tap-phan-mem",
    product: {
      slug: "grammarly-ai-pro-1-thang-bhf",
      title: "Tài Khoản Grammarly AI Pro 1 Tháng (Bảo Hành Full)",
      type: "ACCOUNT",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/grammarly-ai.svg",
      price: 129000,
      originalPrice: 249000,
      minQuantity: 1,
      maxQuantity: 3,
      isActive: true,
      description: `• Hình thức nhận: Cấp sẵn tài khoản Grammarly AI Pro (Email | Mật khẩu) ngay sau thanh toán để đăng nhập trên Web, Chrome Extension, Microsoft Word và Desktop.
• Tính năng AI Pro: Chỉnh sửa ngữ pháp tiếng Anh chuyên sâu, gợi ý viết lại toàn bộ câu/đoạn theo ngữ cảnh chuyên nghiệp bằng Grammarly AI, kiểm tra đạo văn (Plagiarism Checker) và phát hiện văn bản AI.
• Phù hợp: Sinh viên viết luận văn, nghiên cứu sinh, nhân sự văn phòng và freelancer quốc tế.
• Bảo hành Full 30 Ngày: Bảo hành 1 đổi 1 trọn vẹn suốt 1 tháng sử dụng nếu mất gói Pro (vui lòng không thay đổi email hoặc mật khẩu gốc).`,
    },
    mapping: {
      supplierCode: "CHODAUMOI_API",
      supplierProductCode: "ds_mrxt21",
      supplierPrice: 85000,
      supplierStock: 8,
      markupType: "FIXED_AMOUNT",
      markupValue: 44000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 85000,
        warrantyPolicy: "Bảo hành Full 30 ngày 1 đổi 1 nếu mất gói Grammarly Pro.",
      }),
    },
  },

  // =========================================================================
  // 3. DEVELOPER AI APIs (ai-api)
  // =========================================================================
  {
    categorySlug: "ai-api",
    product: {
      slug: "api-deepseek-10-1-thang-bhf",
      title: "API DeepSeek Credit $10 (1 Tháng • Bảo Hành Full)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/deepseek-api.svg",
      price: 59000,
      originalPrice: 119000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Cấp tự động mã Code đổi thưởng CDK $10 Credit ngay sau thanh toán. Nạp vào cổng https://vibi.top -> Wallet -> Redeem Code -> tạo API Key (Endpoint https://vibi.top/v1).
• Hệ sinh thái đa mô hình: Nổi bật với DeepSeek V4.1 Flash và dùng chung trên 1 gói: Claude Opus 5.5/5, Sonnet 5, Haiku 4.5, GPT-6 Astra/Sol, Qwen 3.8 Flash, GLM 5.3 Flash và model tạo ảnh GPT Image 2/2.5.
• Hiệu suất token cao: Ước tính $1 quy đổi khoảng 1–2 triệu token (tổng $10 tương đương ~10–20 triệu token tùy model và ngữ cảnh thực tế).
• Bảo hành Full 1 Tháng: Tài nguyên $10 Credit dùng trong 30 ngày, bảo hành 1 đổi 1 trọn vẹn suốt 1 tháng sử dụng.`,
    },
    mapping: {
      supplierCode: "DKEY_API",
      supplierProductCode: "6ad21aad02296012a34502bb",
      supplierPrice: 39000,
      supplierStock: 40,
      markupType: "FIXED_AMOUNT",
      markupValue: 20000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 39000,
        endpoint: "https://vibi.top/v1",
        docsUrl: "https://vibi.top/docs-setup/vi",
        warrantyPolicy: "Bảo hành Full 1 tháng hạn mức $10 Credit tại vibi.top.",
      }),
    },
  },
  {
    categorySlug: "ai-api",
    product: {
      slug: "api-deepseek-100-1-thang-bhf",
      title: "API DeepSeek Credit $100 (1 Tháng • Bảo Hành Full)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/deepseek-api.svg",
      price: 259000,
      originalPrice: 450000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Cấp tự động mã CDK $100 Credit ngay sau thanh toán. Truy cập https://vibi.top -> Wallet -> Redeem Code -> tạo API Key và kết nối Base URL https://vibi.top/v1.
• Đa mô hình mạnh mẽ: Chạy khối lượng lớn DeepSeek V4.1 Flash cùng Claude Opus 5.5/5, Sonnet 5, GPT-6 Astra/Sol, Qwen 3.8 Flash, GLM 5.3 Flash và GPT Image 2/2.5 ngay trên cùng một khóa API.
• Hạn mức siêu tiết kiệm: Ước tính $1 tương đương 1–2 triệu token (gói $100 đạt khoảng 100–200 triệu token trong 30 ngày cho Cursor, Cline, Roo Code và hệ thống Agent).
• Bảo hành Full 1 Tháng: Cam kết chuẩn hạn mức $100 Credit và bảo hành ổn định suốt 30 ngày.`,
    },
    mapping: {
      supplierCode: "DKEY_API",
      supplierProductCode: "6ad21abf02296012a34506a8",
      supplierPrice: 169000,
      supplierStock: 15,
      markupType: "FIXED_AMOUNT",
      markupValue: 90000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 169000,
        endpoint: "https://vibi.top/v1",
        docsUrl: "https://vibi.top/docs-setup/vi",
        warrantyPolicy: "Bảo hành Full 1 tháng hạn mức $100 Credit tại vibi.top.",
      }),
    },
  },
  {
    categorySlug: "ai-api",
    product: {
      slug: "api-grok-50-1-thang-bhf",
      title: "API Grok xAI Credit $50 (1 Tháng • Bảo Hành Full)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/grok-api.svg",
      price: 149000,
      originalPrice: 290000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Cấp trực tiếp mã API Key (sk-...) sẵn sàng sử dụng ngay — KHÔNG cần thao tác nhập code kích hoạt trên web. Dán Base URL https://vibi.top/v1 và API Key vào phần mềm để chạy ngay.
• Mô hình xAI mới nhất: Hỗ trợ trọn bộ grok-4.3, grok-4.5, grok-4.6, grok-4.7 và grok-build-0.1 trên cùng một API Key $50.
• Theo dõi trực tuyến: Chủ động kiểm tra số dư $50 và lượng token tiêu thụ theo thời gian thực tại https://vibi.top/docs-setup/vi/usage.
• Bảo hành Full 1 Tháng: Sử dụng trong 30 ngày, bảo hành 1 đổi 1 trọn vẹn suốt 1 tháng nếu phát sinh lỗi Key.`,
    },
    mapping: {
      supplierCode: "DKEY_API",
      supplierProductCode: "6ad2d0045f42a3a253fb2ba2",
      supplierPrice: 95000,
      supplierStock: 41,
      markupType: "FIXED_AMOUNT",
      markupValue: 54000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 95000,
        endpoint: "https://vibi.top/v1",
        usageUrl: "https://vibi.top/docs-setup/vi/usage",
        warrantyPolicy: "Bảo hành Full 1 tháng hạn mức API Key Grok $50 tại vibi.top.",
      }),
    },
  },
  {
    categorySlug: "ai-api",
    product: {
      slug: "api-grok-100-1-thang-bhf",
      title: "API Grok xAI Credit $100 (1 Tháng • Bảo Hành Full)",
      type: "LICENSE_KEY",
      fulfillmentType: "API_DROPSHIP",
      thumbnailUrl: "/images/products/grok-api.svg",
      price: 259000,
      originalPrice: 450000,
      minQuantity: 1,
      maxQuantity: 5,
      isActive: true,
      description: `• Hình thức nhận: Giao trực tiếp mã API Key (sk-...) $100 Credit dùng ngay qua Base URL https://vibi.top/v1 chuẩn OpenAI SDK, không cần qua bước đổi code web.
• Mô hình xAI thế hệ mới: Mở khóa đầy đủ grok-4.3, grok-4.5, grok-4.6, grok-4.7 và grok-build-0.1 cho coding agent, phân tích dữ liệu và tác vụ suy luận cường độ cao.
• Quản lý minh bạch: Tra cứu trực tiếp hạn mức $100 còn lại mọi lúc tại https://vibi.top/docs-setup/vi/usage.
• Bảo hành Full 1 Tháng: Hạn sử dụng 30 ngày, cam kết bảo hành 1 đổi 1 trọn vẹn suốt 1 tháng.`,
    },
    mapping: {
      supplierCode: "DKEY_API",
      supplierProductCode: "6ad2d0195f42a3a253fb2e40",
      supplierPrice: 169000,
      supplierStock: 37,
      markupType: "FIXED_AMOUNT",
      markupValue: 90000,
      isAutoSync: true,
      customConfig: JSON.stringify({
        supplierCost: 169000,
        endpoint: "https://vibi.top/v1",
        usageUrl: "https://vibi.top/docs-setup/vi/usage",
        warrantyPolicy: "Bảo hành Full 1 tháng hạn mức API Key Grok $100 tại vibi.top.",
      }),
    },
  },
];

async function main() {
  console.log("=== SYNC BATCH 2 CATALOG (13 PRODUCTS) + NORDVPN FIX ===");
  console.log("DATABASE_URL:", process.env.DATABASE_URL || "(default prisma/.env)");

  // 1. Resolve Categories
  const categories = await prisma.category.findMany();
  const catMap = new Map(categories.map((c) => [c.slug, c]));

  for (const neededSlug of ["ai-tool", "hoc-tap-phan-mem", "ai-api"]) {
    if (!catMap.has(neededSlug)) {
      throw new Error(`Missing required category slug '${neededSlug}' in database!`);
    }
  }

  // 2. Resolve Suppliers dynamically (never overwrite existing API keys)
  const suppliers = await prisma.supplier.findMany();
  const supMap = new Map(suppliers.map((s) => [s.code, s]));

  for (const neededSup of ["DKEY_API", "SHOPHXN_API", "CHODAUMOI_API"]) {
    const sup = supMap.get(neededSup);
    if (!sup || !sup.isActive) {
      throw new Error(`Supplier '${neededSup}' missing or inactive in database!`);
    }
    console.log(`[Supplier OK] ${sup.code} -> ${sup.id} (${sup.baseUrl})`);
  }

  // 3. Upsert all 13 Batch 2 products & mappings
  for (const item of BATCH2_PRODUCTS) {
    const category = catMap.get(item.categorySlug);
    const supplier = supMap.get(item.mapping.supplierCode);

    const existing = await prisma.product.findUnique({
      where: { slug: item.product.slug },
      include: { supplierMapping: true },
    });

    const productData = {
      ...item.product,
      categoryId: category.id,
    };

    let product;
    if (existing) {
      product = await prisma.product.update({
        where: { id: existing.id },
        data: productData,
      });
    } else {
      product = await prisma.product.create({
        data: productData,
      });
    }

    const mappingData = {
      productId: product.id,
      supplierId: supplier.id,
      supplierProductCode: item.mapping.supplierProductCode,
      supplierPrice: item.mapping.supplierPrice,
      supplierStock: item.mapping.supplierStock,
      markupType: item.mapping.markupType,
      markupValue: item.mapping.markupValue,
      isAutoSync: item.mapping.isAutoSync,
      customConfig: item.mapping.customConfig,
    };

    if (existing?.supplierMapping) {
      await prisma.supplierProductMapping.update({
        where: { id: existing.supplierMapping.id },
        data: mappingData,
      });
    } else {
      await prisma.supplierProductMapping.create({
        data: mappingData,
      });
    }

    console.log(
      `[UPSERT OK] ${product.slug} | ${category.slug} | ${product.price}đ (orig ${product.originalPrice}đ) | ${supplier.code}:${mappingData.supplierProductCode} (${mappingData.supplierPrice}đ, markup ${mappingData.markupValue}đ, stock ${mappingData.supplierStock})`
    );
  }

  // 4. Batch 1 fix: update nordvpn-premium-3-thang originalPrice = 199000
  const nordRes = await prisma.product.updateMany({
    where: { slug: "nordvpn-premium-3-thang" },
    data: { originalPrice: 199000 },
  });
  console.log(`[NORDVPN FIX] updated=${nordRes.count} originalPrice=199000`);

  // 5. Verification readback + guard check that untouched records stayed untouched
  console.log("\n=== VERIFICATION SUMMARY ===");
  const verified = await prisma.product.findMany({
    where: {
      slug: {
        in: [
          ...BATCH2_PRODUCTS.map((b) => b.product.slug),
          "nordvpn-premium-3-thang",
          "zoom-pro-1-thang-ready",
        ],
      },
    },
    include: {
      category: { select: { slug: true } },
      supplierMapping: {
        include: { supplier: { select: { code: true } } },
      },
    },
    orderBy: { slug: "asc" },
  });

  for (const v of verified) {
    const m = v.supplierMapping;
    console.log(
      `- ${v.slug} | active=${v.isActive} | cat=${v.category?.slug} | price=${v.price} | orig=${v.originalPrice} | sup=${m?.supplier?.code || "NONE"}:${m?.supplierProductCode || "-"} | cost=${m?.supplierPrice ?? "-"} | markup=${m?.markupValue ?? "-"} | stock=${m?.supplierStock ?? "-"}`
    );
  }
}

main()
  .catch((err) => {
    console.error("[BATCH2 SYNC ERROR]", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
