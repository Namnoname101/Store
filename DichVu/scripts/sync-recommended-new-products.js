/**
 * sync-recommended-new-products.js
 * Idempotent catalog publisher & restock script:
 * 1) Adds live multi-supplier fallbacks and crisp white-label usage/warranty notes
 *    to 5 existing high-demand items (YouTube 3M, Gemini Pro 3M, Wink VIP+ 7D, CapCut 30D, ElevenLabs 131K).
 * 2) Publishes 21 curated profitable, instant auto-delivery products across AI Tools,
 *    30-Day AI APIs (Claude 5.5/5.6 & Codex GPT-6/o3), Software, and Entertainment
 *    with strict CTV margin safeguards, Charm Pricing (.000đ), and priceLock = true.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

function safeParseJson(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function mergeAlternatives(prependList, existingList) {
  const seen = new Set();
  const merged = [];
  for (const item of [...(prependList || []), ...(existingList || [])]) {
    if (!item || !item.supplierCode || !item.supplierProductCode) continue;
    const code = String(item.supplierCode).trim();
    if (code.endsWith("_TELE")) continue;
    const key = `${code}::${String(item.supplierProductCode).trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({
      supplierCode: code,
      supplierProductCode: String(item.supplierProductCode).trim(),
      ...(typeof item.supplierPrice === "number" ? { supplierPrice: item.supplierPrice } : {}),
    });
  }
  return merged;
}

const RESTOCK_UPDATES = [
  {
    slug: "youtube-premium-3-thang",
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6ad0f16102296012a312bc0e", defaultCost: 100000 },
    alternatives: [
      { supplierCode: "DKEY_API", supplierProductCode: "6b1aac0172c369a98d9c223e", supplierPrice: 119000 },
    ],
    priceFloor: 169000,
    replaceAlternatives: true,
    maxQuantity: 1,
    warrantyPolicy: "Bảo hành full 3 tháng (90 ngày) lỗi tụt Family hoặc lỗi kích hoạt trên đúng Gmail đã đặt.",
    supplierNotes:
      "Nâng cấp qua Google Family Invite chính chủ. Không tham gia nhóm Family khác trong 12 tháng gần nhất; quốc gia hồ sơ thanh toán Google phải khớp Việt Nam; điền chính xác Gmail nhận lời mời.",
  },
  {
    slug: "gemini-pro-3-thang-chinh-chu",
    primary: { supplierCode: "KHOMMO_API", supplierProductCode: "3959", defaultCost: 47500 },
    alternatives: [
      { supplierCode: "DKEY_API", supplierProductCode: "6b1ca7a0160111bfb64644be", supplierPrice: 65000 },
    ],
    priceFloor: 99000,
    overridePrice: 99000,
    overrideOriginalPrice: 169000,
    maxQuantity: 1,
    isActive: true,
    title: "Gemini Pro 3 Tháng Chính Chủ (Gemini 4 Argon · Tự Kích Hoạt CDK)",
    description: [
      "• Hình thức kích hoạt: Hệ thống cấp tự động mã CDK (hoặc kích hoạt nâng cấp qua cổng redeem chính thức https://bullshit.services/g3m) — vui lòng nhập/redeem trong vòng 24 giờ kể từ lúc nhận.",
      "• Quyền lợi mô hình: Mở khóa Google Gemini Pro thế hệ mới (Gemini 4 Argon & Gemini 3.8 Flash) hỗ trợ lập trình, phân tích tài liệu dài và Google Workspace AI chính chủ.",
      "• Điều kiện tài khoản: Chuẩn bị đúng định dạng Gmail|Mật khẩu|Mã 2FA trên cổng kích hoạt; tài khoản Google cần đủ điều kiện lên Chủ Family và có hồ sơ thanh toán hoạt động bình thường (không đóng Payment Profile).",
      "• Chính sách bảo hành: Hỗ trợ đổi mã nếu CDK lỗi trước khi kích hoạt hoặc sai thông tin cấp phát. Gói CDK tự kích hoạt KHÔNG bảo hành sau khi đã redeem lên gói thành công.",
    ].join("\n"),
    warrantyPolicy: "Hỗ trợ kiểm tra/đổi mã CDK trước khi redeem trong 24h; gói CDK không bảo hành sau khi kích hoạt thành công.",
    supplierNotes:
      "Redeem tại https://bullshit.services/g3m trong vòng 24h; chuẩn bị Gmail|Pass|2FA đủ điều kiện Chủ Family và không đóng hồ sơ thanh toán; KBH sau khi đã kích hoạt thành công.",
  },
  {
    slug: "wink-vip-plus-7-ngay",
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6aa36cae0de12c6992d27592", defaultCost: 20000 },
    alternatives: [
      { supplierCode: "XOAINON_API", supplierProductCode: "local_56", supplierPrice: 9600 },
    ],
    priceFloor: 35000,
    overridePrice: 35000,
    overrideOriginalPrice: 59000,
    isActive: true,
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/wink-vip.svg",
    title: "Tài Khoản Wink VIP Plus 7 Ngày (100 Credits · Cấp Sẵn)",
    description: [
      "• Hình thức nhận: Giao tài khoản Wink VIP Plus cấp sẵn 100 Credits tự động ngay trên web/email sau thanh toán, hạn dùng 7 ngày.",
      "• Hướng dẫn đăng nhập: Trên ứng dụng chọn 'More login methods' -> 'Log in with password' để nhập tài khoản & mật khẩu (mật khẩu mặc định thường là Admin123@ nếu định dạng chỉ gồm tài khoản).",
      "• Lưu ý thiết bị quan trọng: Chỉ đăng nhập tối đa 1 thiết bị. Nếu điện thoại đã từng dùng gói Trial 7 ngày trước đó khiến app chặn thiết bị, vui lòng đăng nhập và sử dụng trên ứng dụng PC tại wink.ai/vi.",
      "• Chính sách bảo hành: Bảo hành đúng chuẩn gói VIP Plus 7 ngày & 100 Credits khi đăng nhập lần đầu; không chia sẻ tài khoản cho nhiều thiết bị.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành gói VIP Plus 7 ngày & 100 Credits ban đầu; tối đa 1 thiết bị.",
    supplierNotes:
      "100 Credits, chỉ login 1 thiết bị. Pass mặc định Admin123@. Chọn More login methods -> Log in with password. Nếu mobile từng dùng trial 7 ngày thì dùng app PC tại wink.ai/vi.",
  },
  {
    slug: "capcut-pro-30-ngay",
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b1eb3414c57c98099c26654", defaultCost: 35000 },
    alternatives: [
      { supplierCode: "DKEY_API", supplierProductCode: "6b1d47e2160111bfb67862b5", supplierPrice: 35000 },
      { supplierCode: "DKEY_API", supplierProductCode: "6a339d1b086ed556b9f71e01", supplierPrice: 35000 },
      { supplierCode: "XOAINON_API", supplierProductCode: "local_35", supplierPrice: 39000 },
      { supplierCode: "DKEY_API", supplierProductCode: "6b0a346295c1656488e2b202", supplierPrice: 40000 },
      { supplierCode: "DKEY_API", supplierProductCode: "6b1a8e6df3c9ec2ad66dd1fb", supplierPrice: 43000 },
      { supplierCode: "KHOMMO_API", supplierProductCode: "3393", supplierPrice: 44270 },
    ],
    replaceAlternatives: true,
    isActive: true,
    warrantyPolicy: "Bảo hành trọn 30 ngày (hoặc 28–30 ngày theo lô NCC) cho tối đa 1–2 thiết bị đăng nhập theo đúng hướng dẫn sử dụng.",
    supplierNotes:
      "Tài khoản cấp sẵn CapCut Pro 30 ngày. Cập nhật app CapCut bản mới nhất trước khi login; chỉ đăng nhập tối đa 1–2 thiết bị, không đổi thông tin bảo mật.",
  },
  {
    slug: "capcut-pro-7-ngay",
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b095d646cfddfc09be0de70", defaultCost: 7000 },
    alternatives: [
      { supplierCode: "KHOMMO_API", supplierProductCode: "3394", supplierPrice: 5700 },
      { supplierCode: "XOAINON_API", supplierProductCode: "local_21", supplierPrice: 5900 },
      { supplierCode: "DKEY_API", supplierProductCode: "6acb958cfac01298229766cc", supplierPrice: 6000 },
      { supplierCode: "DKEY_API", supplierProductCode: "6b0657b82f6c7c4988e0fcb3", supplierPrice: 7000 },
      { supplierCode: "KHOMMO_API", supplierProductCode: "3446", supplierPrice: 8930 },
    ],
    replaceAlternatives: true,
    warrantyPolicy: "Bảo hành gói Pro 7 ngày cho 1 thiết bị đăng nhập đúng hướng dẫn.",
    supplierNotes:
      "Tài khoản CapCut Pro 7 ngày cấp sẵn (tự mở lại khi bất kỳ nguồn DKey/KhoMMO/XoàiNon về hàng); chỉ đăng nhập 1 thiết bị.",
  },
  {
    slug: "elevenlabs-redeem-131k-credit",
    appendAlternatives: [
      { supplierCode: "CHODAUMOI_API", supplierProductCode: "ds_rnx1oc", supplierPrice: 80000 },
    ],
    priceFloor: 139000,
    isActive: true,
  },
];

const NEW_PRODUCTS = [
  {
    slug: "veo-3-ultra-45k-credits-1-thang",
    title: "Google Veo 3 Ultra 45.000 Credits 1 Tháng (Google Flow AI · BH 25D)",
    categoryGroup: "ai-tool",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/veo-3-ultra.svg",
    price: 399000,
    originalPrice: 590000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b1b69a672c369a98dcef644", defaultCost: 250000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tài khoản Google Flow AI & Veo 3 Ultra cấp sẵn 45.000 Credits tự động ngay sau thanh toán (thuộc hệ sinh thái Google AI Studio / Gemini 4 Argon).",
      "• Hạn mức & tính năng: Sử dụng tới 45.000 Credits để tạo video điện ảnh Veo 3 Ultra, render cảnh quay AI độ phân giải cao, đồng bộ âm thanh và tạo storyboard chuyên nghiệp.",
      "• Lưu ý sử dụng bắt buộc: Chỉ đăng nhập và sử dụng trên TỐI ĐA 1 thiết bị duy nhất; không chia sẻ trình duyệt hay đổi thông tin bảo mật tài khoản.",
      "• Chính sách bảo hành: Thời hạn sử dụng 1 tháng, bảo hành 25 ngày (hỗ trợ xử lý sự cố hoặc cấp bù theo phần thời gian còn lại nếu tuân thủ đúng quy định 1 thiết bị).",
    ].join("\n"),
    warrantyPolicy: "Thời hạn 1 tháng, bảo hành 25 ngày với điều kiện chỉ dùng tối đa 1 thiết bị.",
    supplierNotes: "45.000 Credits Google Flow AI / Veo 3 Ultra, thời hạn 1 tháng BH 25 ngày, chỉ dùng tối đa 1 thiết bị.",
  },
  {
    slug: "gemini-pro-6-thang-cdk-chinh-chu",
    title: "Gemini Pro 6 Tháng Chính Chủ (CDK Tự Kích Hoạt · Gemini 4 Argon)",
    categoryGroup: "ai-tool",
    type: "LICENSE_KEY",
    thumbnailUrl: "/images/products/gemini-pro.svg",
    price: 199000,
    originalPrice: 329000,
    maxQuantity: 1,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b1b56d272c369a98dc7e734", defaultCost: 115000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Cấp tự động mã CDK nâng cấp 6 tháng ngay trên màn hình đơn hàng, tự kích hoạt trực tiếp tại cổng https://gushop.ai.",
      "• Trải nghiệm Frontier AI: Truy cập toàn diện Gemini 4 Argon (suy luận tác vụ nhiều bước) và Gemini 3.8 Flash tốc độ cao cùng đặc quyền gói Google One / Gemini Pro trên chính Gmail cá nhân.",
      "• Yêu cầu tài khoản: Khi thao tác trên gushop.ai cần điền Tài khoản|Mật khẩu|2FA; tài khoản Google phải có phương thức thanh toán hợp lệ khả dụng và chưa bị khóa hồ sơ.",
      "• Chính sách bảo hành: Hỗ trợ kiểm tra lỗi mã CDK trước khi redeem. Gói CDK KHÔNG bảo hành sau khi đã kích hoạt lên gói thành công trên tài khoản.",
    ].join("\n"),
    warrantyPolicy: "Chỉ bảo hành mã CDK hợp lệ trước khi kích hoạt; không bảo hành sau khi đã redeem thành công.",
    supplierNotes:
      "CDK nâng cấp 6 tháng kích hoạt trên gushop.ai; cần Tài khoản|Mật khẩu|2FA có phương thức thanh toán khả dụng; KBH sau khi kích hoạt.",
  },
  {
    slug: "grok-premium-1-thang-bh24h",
    title: "Tài Khoản Grok Premium 1 Tháng (14–24 Ngày · BH 24H)",
    categoryGroup: "ai-tool",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/grok-api.svg",
    price: 239000,
    originalPrice: 349000,
    primary: { supplierCode: "XOAINON_API", supplierProductCode: "local_78", defaultCost: 149000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tài khoản định dạng Email|Password tự động ngay lập tức, thời hạn sử dụng thực tế khoảng 14–24 ngày.",
      "• Mục đích khuyên dùng: Chuyên dùng trực tiếp trên giao diện Grok Web để tạo ảnh, tạo video AI, DeepSearch và suy luận chuyên sâu với tốc độ cao.",
      "• Cảnh báo bảo mật & điều khoản: TUYỆT ĐỐI KHÔNG bấm 'Cancel Subscription' trong phần cài đặt thanh toán.",
      "• Chính sách bảo hành: Bảo hành đăng nhập & đúng gói trong 24 giờ đầu kể từ lúc nhận. KHÔNG bảo hành trường hợp cắm vào app ngoài (Cursor/Grok bot) hoặc tự ý hủy gói.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành 24 giờ đầu cho tài khoản Grok web chính thức; không BH khi Cancel Subscription hoặc dùng qua tool ngoài.",
    supplierNotes:
      "Mail|Pass dùng 14–24 ngày, BH 24h đầu, TUYỆT ĐỐI KHÔNG Cancel Subscription, khuyên dùng tạo ảnh/video & Grok web, không BH app Cursor/Grok bot.",
  },
  {
    slug: "grok-cursor-premium-14-24-ngay",
    title: "Tài Khoản Grok Imagine & Cursor AI Pro (14–24 Ngày · Full Access)",
    categoryGroup: "ai-tool",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/grok-cursor.svg",
    price: 379000,
    originalPrice: 549000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b1b569372c369a98dc7d2dd", defaultCost: 235000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao trọn bộ Email|Password riêng tư ngay sau thanh toán — khách hàng có thể đổi email/mật khẩu riêng thoải mái để quản lý.",
      "• Tính năng nổi bật: Hỗ trợ mượt mà Grok Imagine tạo video/hình ảnh chất lượng cao, DeepSearch / Think và đồng bộ workflow coding.",
      "• Hạn sử dụng thực tế: Tài khoản có thời hạn sử dụng 14–24 ngày ổn định, không dùng chung người lạ.",
      "• Chính sách bảo hành: Bảo hành trong 24 giờ đầu — vui lòng kiểm tra và test đầy đủ tính năng ngay khi nhận tài khoản.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành 24 giờ đầu khi nhận hàng; có thể đổi email và mật khẩu riêng sau khi kiểm tra.",
    supplierNotes: "Mail|Pass đổi mail/pass riêng thoải mái, BH 24h kiểm tra ngay khi nhận, hỗ trợ Grok Imagine tạo video & DeepSearch/Think.",
  },
  {
    slug: "chatgpt-plus-1-thang-bh48h",
    title: "Tài Khoản ChatGPT Plus 1 Tháng Riêng Tư (GPT-6 / o3 · BH 48H)",
    categoryGroup: "ai-tool",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    price: 219000,
    originalPrice: 319000,
    primary: { supplierCode: "SHOPHXN_API", supplierProductCode: "6b1afc6d72c369a98db822a1", defaultCost: 124888 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tài khoản ChatGPT Plus cấp sẵn định dạng Email|Password|2FA, thời hạn sử dụng 1 tháng với các model tiên tiến GPT-6 series, GPT-5 Reasoning & OpenAI o3.",
      "• Cách lấy mã đăng nhập: Copy chuỗi Secret Key 2FA dán vào https://2fa.live để lấy mã OTP 6 số xác thực ngay lập tức.",
      "• Lưu ý quan trọng: KHÔNG tự ý tắt/đổi 2FA tránh hệ thống OpenAI chuyển hướng gửi mã xác minh về hộp thư mail gốc; KHÔNG dùng cho Codex CLI, 9Router hay tool auto API.",
      "• Chính sách bảo hành: Bảo hành 48 giờ đầu lỗi đăng nhập hoặc sai trạng thái gói Plus (không BH nếu vi phạm chính sách lạm dụng tool/Codex/9Router).",
    ].join("\n"),
    warrantyPolicy: "Bảo hành 48 giờ đầu cho nhu cầu ChatGPT Web/App tiêu chuẩn; không BH Codex/9Router/tool spam.",
    supplierNotes: "Email|Pass|2FA lấy OTP tại 2fa.live, BH 48h, không đổi 2FA gây gửi code về mail, không BH Codex/9Router/tools.",
  },
  {
    slug: "chatgpt-plus-1-thang-bh12h",
    title: "Tài Khoản ChatGPT Plus 1 Tháng Tiết Kiệm (GPT-6 / o3 · BH 12H)",
    categoryGroup: "ai-tool",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    price: 119000,
    originalPrice: 189000,
    primary: { supplierCode: "XOAINON_API", supplierProductCode: "local_89", defaultCost: 48800 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tài khoản cấp sẵn định dạng Email|Password|2FA (nền tảng mail iCloud), trải nghiệm đầy đủ GPT-6 series, GPT-5 Reasoning & OpenAI o3 trong 1 tháng với chi phí tối ưu.",
      "• Hướng dẫn đăng nhập: Nhập trực tiếp Email & Password tại trang login ChatGPT — TUYỆT ĐỐI KHÔNG bấm 'Continue with Google' hoặc Apple.",
      "• Mẹo bảo mật: Nên đổi sang email cá nhân và thêm Passkey ngay trước khi thay đổi cài đặt 2FA để giữ quyền truy cập liên tục.",
      "• Chính sách bảo hành: Bảo hành 12 giờ đầu kể từ thời điểm giao hàng (hỗ trợ đổi nếu lỗi đăng nhập hoặc chưa kích hoạt Plus ngay lúc nhận).",
    ].join("\n"),
    warrantyPolicy: "Bảo hành 12 giờ đầu kể từ lúc nhận đơn; từ chối BH nếu đăng nhập sai cách (Continue with Google).",
    supplierNotes: "Email|Pass|2FA mail iCloud, KHÔNG bấm Continue with Google, bảo hành 12h đầu, đổi email & thêm Passkey trước khi đổi 2FA.",
  },
  {
    slug: "chatgpt-plus-1-thang-kbh",
    title: "Tài Khoản ChatGPT Plus 1 Tháng Trải Nghiệm (GPT-6 / o3 · KBH)",
    categoryGroup: "ai-tool",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    price: 69000,
    originalPrice: 149000,
    primary: { supplierCode: "DSHOP_API", supplierProductCode: "cmu6dxw09007m01mtquq7rauh", defaultCost: 30000 },
    alternatives: [
      { supplierCode: "XOAINON_API", supplierProductCode: "local_67", supplierPrice: 42800 },
    ],
    description: [
      "• Hình thức nhận: Giao tài khoản ChatGPT Plus cấp sẵn định dạng Email|Mật khẩu|2FA (hoặc kèm hướng dẫn OTP mail iCloud/Gmail từ kho dự phòng), giá trải nghiệm siêu tiết kiệm.",
      "• Mô hình hỗ trợ: Truy cập đầy đủ GPT-6 series (Astra, Sol, Luna), GPT-5 Reasoning, OpenAI o3, o1, GPT-4.5 High-EQ, Canvas và tạo ảnh nâng cao.",
      "• Hướng dẫn đăng nhập: Truy cập https://chatgpt.com bấm Log in bằng Email & Mật khẩu (KHÔNG bấm 'Continue with Google' / Apple), lấy mã OTP 6 số bằng Secret 2FA tại https://2fa.live.",
      "• Chính sách gói Trải Nghiệm (KBH): Bao đăng nhập thành công & kiểm tra đúng gói Plus trong 1–2 giờ đầu nhận đơn; không bảo hành tụt gói giữa tháng — khuyến nghị thêm Passkey bảo mật và sao lưu chat quan trọng.",
    ].join("\n"),
    warrantyPolicy: "Bao đăng nhập đúng tài khoản ChatGPT Plus trong 1–2 giờ đầu; gói KBH không bảo hành tụt gói sau khi đã sử dụng.",
    supplierNotes: "Email|Pass|2FA (iCloud/Gmail), KHÔNG bấm Continue with Google, 2FA lấy OTP tại 2fa.live, cho phép thêm Passkey/đổi bảo mật; gói KBH không bảo hành tụt.",
  },
  {
    slug: "adobe-all-apps-1-thang-bh7d",
    title: "Adobe Creative Cloud All Apps 1 Tháng Full Quyền (BH 7 Ngày)",
    categoryGroup: "hoc-tap-phan-mem",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/adobe-all-apps.svg",
    price: 149000,
    originalPrice: 249000,
    primary: { supplierCode: "XOAINON_API", supplierProductCode: "local_41", defaultCost: 69000 },
    alternatives: [
      { supplierCode: "CHODAUMOI_API", supplierProductCode: "ds_lhp1oe", supplierPrice: 95000 },
    ],
    description: [
      "• Hình thức nhận: Giao tài khoản Adobe All Apps 1 tháng theo định dạng: EMAIL|PASS_MAIL|PASS_ADOBE|REFRESH_TOKEN|CLIENT_ID.",
      "• Full bộ ứng dụng: Mở khóa Photoshop, Illustrator, Premiere Pro, After Effects, Lightroom, Acrobat Pro cùng Generative AI / Cloud chính hãng.",
      "• Hướng dẫn đọc OTP mail (rất quan trọng): Khi lấy mã OTP xác minh tại https://dongvanfb.net/read_mail_box, bạn PHẢI XÓA trường PASS_ADOBE ở giữa và chỉ dán đúng 4 phần EMAIL|PASS_MAIL|REFRESH_TOKEN|CLIENT_ID.",
      "• Chính sách bảo hành: Bảo hành 7 ngày (1 đổi 1 nếu mất bản quyền hoặc lỗi không truy cập được bộ app trong thời gian bảo hành).",
    ].join("\n"),
    warrantyPolicy: "Bảo hành 7 ngày lỗi tài khoản hoặc mất bản quyền Creative Cloud.",
    supplierNotes:
      "Định dạng EMAIL|PASS_MAIL|PASS_ADOBE|REFRESH_TOKEN|CLIENT_ID; đọc OTP tại dongvanfb.net/read_mail_box PHẢI xóa PASS_ADOBE chỉ dán 4 phần còn lại; BH 7 ngày.",
  },
  {
    slug: "xingtu-svip-30-ngay-bhf",
    title: "Tài Khoản Xingtu SVIP 30 Ngày (Chỉnh Ảnh Pro · BHF)",
    categoryGroup: "hoc-tap-phan-mem",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/xingtu-vip.svg",
    price: 159000,
    originalPrice: 249000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b0b80c14430d2e65c6e6e30", defaultCost: 95000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Cấp thông tin đăng nhập SVIP Xingtu kèm link nhận mã OTP xác thực tự động trong đơn hàng.",
      "• Hướng dẫn login chuẩn: Tại màn hình đăng nhập app Xingtu, đổi mã vùng mặc định +86 sang +1 (Mỹ), nhập số/tài khoản và bấm F5 tải lại trang link OTP đi kèm để lấy mã.",
      "• Quy định bảo vệ tài khoản: CHỈ đăng nhập 1 thiết bị duy nhất; KHÔNG đăng xuất giữa chừng, KHÔNG xóa/cài lại app và KHÔNG tự ý đổi số điện thoại liên kết.",
      "• Chính sách bảo hành: Bảo hành FULL 30 ngày suốt thời gian sử dụng nếu tuân thủ đúng quy định 1 thiết bị & không tự đổi SĐT.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành full 30 ngày cho 1 thiết bị duy nhất (mất BH nếu tự đăng xuất/xóa app hoặc đổi SĐT).",
    supplierNotes:
      "SVIP Xingtu, CHỈ 1 thiết bị, đổi mã vùng +86 -> +1 (Mỹ) và F5 link nhận OTP, không đăng xuất/xóa app/đổi SĐT, BHF.",
  },
  {
    slug: "api-claude-10m-token-1-thang-bhf",
    title: "API Claude 10M Token 1 Tháng BHF (Claude 5.5 / 5.6)",
    categoryGroup: "ai-api",
    type: "LICENSE_KEY",
    thumbnailUrl: "/images/products/claude-api.svg",
    price: 59000,
    originalPrice: 99000,
    primary: { supplierCode: "SHOPHXN_API", supplierProductCode: "6a22db2d0f516979ef98b1c0", defaultCost: 29000 },
    alternatives: [
      { supplierCode: "DKEY_API", supplierProductCode: "6a8130bb840e9133531cdee4", supplierPrice: 35000 },
    ],
    description: [
      "• Hình thức nhận: Hệ thống giao tự động ngay sau thanh toán trọn bộ API Key 10.000.000 Token kèm Base URL endpoint và hướng dẫn cấu hình chi tiết trong đơn hàng.",
      "• Model thế hệ mới: Tương thích chuẩn Anthropic Messages API, chạy mượt dòng Claude 5.5 & 5.6 (Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5) trên Claude Code CLI, Cursor, Cline, Roo Code & Windsurf.",
      "• Lưu ý vận hành: Không chia sẻ key cho nhiều máy khác nhau chạy đồng thời để tránh bị hệ thống rate-limit hoặc khóa key.",
      "• Chính sách bảo hành: Bảo hành full hạn 1 tháng / đủ 10M Token theo thông số gói.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành full 1 tháng hoặc đến khi dùng hết hạn mức 10M Token.",
    supplierNotes: "API Key 10M Token kèm Base URL & hướng dẫn trong đơn; BHF 1 tháng; không share key dùng chung nhiều máy.",
  },
  {
    slug: "api-claude-30m-token-1-thang-bhf",
    title: "API Claude 30M Token 1 Tháng BHF (Claude 5.5 / 5.6)",
    categoryGroup: "ai-api",
    type: "LICENSE_KEY",
    thumbnailUrl: "/images/products/claude-api.svg",
    price: 79000,
    originalPrice: 129000,
    primary: { supplierCode: "SHOPHXN_API", supplierProductCode: "6b03360e50b74633a59cd1c1", defaultCost: 46000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tự động API Key hạn mức 30.000.000 Token + Base URL và hướng dẫn cấu hình ngay sau khi thanh toán.",
      "• Hiệu năng Coding Agent: Chạy ổn định các tác vụ codebase lớn với Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5 và Claude Code CLI.",
      "• Tương thích IDE: Hỗ trợ đầy đủ Claude Code, Cursor, Cline, Roo Code, Windsurf, Continue và SDK Python/Node.js.",
      "• Chính sách bảo hành: Bảo hành full 1 tháng cho hạn mức 30M Token (không áp dụng khi để lộ/share key công khai).",
    ].join("\n"),
    warrantyPolicy: "Bảo hành full 1 tháng hoặc hết hạn mức 30M Token; không share public key.",
    supplierNotes: "API Key 30M Token kèm Base URL & hướng dẫn cấu hình trong đơn; BHF 1 tháng.",
  },
  {
    slug: "api-claude-50m-token-1-thang-bhf",
    title: "API Claude 50M Token 1 Tháng BHF (Claude 5.5 / 5.6)",
    categoryGroup: "ai-api",
    type: "LICENSE_KEY",
    thumbnailUrl: "/images/products/claude-api.svg",
    price: 119000,
    originalPrice: 189000,
    primary: { supplierCode: "SHOPHXN_API", supplierProductCode: "6a3601a2718150c401005ff3", defaultCost: 69000 },
    alternatives: [
      { supplierCode: "DKEY_API", supplierProductCode: "6a8130c6840e9133531ce18d", supplierPrice: 75000 },
    ],
    description: [
      "• Hình thức nhận: Giao tự động API Key hạn mức 50.000.000 Token kèm thông số Base URL endpoint và hướng dẫn thiết lập trong đơn hàng.",
      "• Chuyên sâu lập trình: Khai thác Claude Opus 5.5, Claude Sonnet 5.5 & Claude Haiku 5.5 không giới hạn ngữ cảnh dài cho dự án vừa và lớn.",
      "• Tích hợp đa nền tảng: Thiết lập chỉ trong 10 giây với Claude Code CLI, Cursor, Cline, Roo Code, OpenCode hoặc bot nội bộ.",
      "• Chính sách bảo hành: Bảo hành full 1 tháng theo đúng hạn mức 50M Token của gói.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành full 1 tháng / 50M Token sử dụng cá nhân đúng quy định.",
    supplierNotes: "API Key 50M Token kèm Base URL & hướng dẫn trong đơn; BHF 1 tháng.",
  },
  {
    slug: "api-claude-100m-token-30-ngay",
    title: "API Claude 100M Token 30 Ngày (Claude 5.5/5.6 · BH 7D)",
    categoryGroup: "ai-api",
    type: "LICENSE_KEY",
    thumbnailUrl: "/images/products/claude-api.svg",
    price: 299000,
    originalPrice: 449000,
    primary: { supplierCode: "SHOPHXN_API", supplierProductCode: "6b03297650b74633a599fd42", defaultCost: 189000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Cấp tự động API Key dung lượng lớn 100.000.000 Token thời hạn 30 ngày kèm Base URL endpoint và hướng dẫn thiết lập.",
      "• Phục vụ Dev Team & Agent: Dồi dào băng thông Token cho refactor quy mô lớn, chạy agent liên tục với Claude Opus 5.5, Claude Sonnet 5.5 & Claude Code.",
      "• Lưu ý bảo mật: Tuyệt đối giữ bí mật API Key cá nhân, không commit công khai lên GitHub hoặc dùng qua tool proxy lạ.",
      "• Chính sách bảo hành: Gói thời hạn 30 ngày, hỗ trợ bảo hành trong 7 ngày đầu (1 đổi 1 hoặc hoàn phần lỗi từ hệ thống cung cấp).",
    ].join("\n"),
    warrantyPolicy: "Hạn sử dụng 30 ngày / 100M Token, bảo hành 7 ngày đầu với điều kiện giữ bảo mật key.",
    supplierNotes: "API Key 100M Token hạn 30 ngày kèm Base URL trong đơn; bảo hành 7D; giữ kín API key.",
  },
  {
    slug: "api-claude-200-credit-1-thang-bhf",
    title: "API Claude 200$ Credit 1 Tháng BHF (Opus 5.5 / Sonnet 5.5)",
    categoryGroup: "ai-api",
    type: "LICENSE_KEY",
    thumbnailUrl: "/images/products/claude-api.svg",
    price: 629000,
    originalPrice: 890000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6af889b869c8af5222a860cf", defaultCost: 399000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tự động mã kích hoạt / API Credit 200$ sử dụng tại hệ thống https://vibi.top ngay sau thanh toán.",
      "• Model Frontier: Chạy mượt toàn bộ hệ sinh thái Anthropic Claude 5.5 & 5.6 (Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5, Claude Code).",
      "• Quản lý chủ động: Theo dõi biểu đồ tiêu thụ credit theo thời gian thực, tạo nhiều key dự án riêng biệt ngay trên dashboard Vibi.top.",
      "• Chính sách bảo hành: Bảo hành FULL 1 tháng (30 ngày) đối với lỗi tài khoản, lỗi cổng API hoặc sai số dư 200$ Credit ban đầu.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành full 1 tháng cho gói 200$ Credit trên hệ thống Vibi.top.",
    supplierNotes: "Redeem / sử dụng API Credit 200$ trên cổng vibi.top, hỗ trợ Opus 5.5 / Sonnet 5.5 / Haiku 5.5, bảo hành full 1 tháng.",
  },
  {
    slug: "api-codex-500m-token-30-ngay",
    title: "API Codex 500M Token 30 Ngày (GPT-6 / o3 · BH 7D)",
    categoryGroup: "ai-api",
    type: "LICENSE_KEY",
    thumbnailUrl: "/images/brands/codex.svg",
    price: 629000,
    originalPrice: 890000,
    primary: { supplierCode: "SHOPHXN_API", supplierProductCode: "6a5d266a528addef2526aea3", defaultCost: 399000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tự động API Key dung lượng khổng lồ 500.000.000 Token kèm Base URL endpoint tương thích OpenAI / Codex CLI ngay trong chi tiết đơn hàng.",
      "• Sức mạnh Coding GPT-6 & o3: Khai thác thế hệ suy luận lập trình đỉnh cao GPT-6 series, GPT-5 Reasoning & OpenAI o3 trên Codex CLI, Cursor, Cline, OpenCode và Roo Code.",
      "• Tối ưu cho kỹ sư: Phù hợp tác vụ auto-review PR, sinh unit test diện rộng, agentic workflow dài hơi với 500M Token thời hạn 30 ngày.",
      "• Chính sách bảo hành: Bảo hành 7 ngày đầu kể từ lúc nhận đơn; lưu ý giữ bí mật API Key không share công khai.",
    ].join("\n"),
    warrantyPolicy: "Hạn mức 500M Token / 30 ngày; bảo hành 7 ngày đầu đối với lỗi key hoặc endpoint từ hệ thống.",
    supplierNotes: "API Codex 500M Token hạn 30 ngày (GPT-6 / o3) kèm Base URL & key trong đơn; BH 7D.",
  },
  {
    slug: "slot-icloud-2tb-3-thang-bhf",
    title: "Slot iCloud+ 2TB 3 Tháng Chính Chủ (Family Sharing · BHF)",
    categoryGroup: "software",
    type: "COURSE_LINK",
    maxQuantity: 1,
    thumbnailUrl: "/images/products/icloud-2tb.svg",
    price: 329000,
    originalPrice: 499000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b1ab57d72c369a98da026bd", defaultCost: 200000 },
    alternatives: [],
    description: [
      "• Hình thức nâng cấp: Mời trực tiếp Apple ID của bạn vào nhóm Family Sharing iCloud+ 2TB chính chủ — KHÔNG cần giao mật khẩu Apple ID.",
      "• Điều kiện nhận lời mời bắt buộc: Bắt buộc nhập đúng địa chỉ Apple ID / Email tại ô đặt đơn và bật sẵn 'Gửi & Nhận' trong Cài đặt -> Tin nhắn (iMessage) để nhận thư mời Family từ Apple.",
      "• Quyền lợi riêng tư: Dữ liệu ảnh, bản sao lưu iPhone/iPad/Mac hoàn toàn riêng tư và tách biệt; hệ thống tự động gia hạn ổn định suốt 3 tháng.",
      "• Chính sách bảo hành: Bảo hành FULL 3 tháng (90 ngày) xuyên suốt thời gian sử dụng.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành full 3 tháng lỗi tụt Family hoặc gián đoạn dung lượng iCloud+ 2TB.",
    supplierNotes: "Family Sharing chính chủ 2TB 3 tháng BHF, nhập đúng Apple ID / Email khi đặt đơn, bật iMessage Gửi & Nhận.",
  },
  {
    slug: "discord-nitro-3-thang-token-2fa",
    title: "Tài Khoản Discord Nitro 3 Tháng (Sẵn 2 Boost · Token + 2FA)",
    categoryGroup: "giai-tri",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/discord-nitro.svg",
    price: 159000,
    originalPrice: 249000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b1a398aa808197073762f8b", defaultCost: 95000 },
    alternatives: [
      { supplierCode: "DKEY_API", supplierProductCode: "6b1a397ca808197073762c32", supplierPrice: 95000 },
    ],
    description: [
      "• Hình thức nhận: Giao tự động định dạng đầy đủ `TK | MK_MAIL | MK | TOKEN | 2FA`, đi kèm sẵn Discord Nitro & 2 Server Boost (hạn dùng thực tế 80–90 ngày).",
      "• Lưu ý đăng nhập QUAN TRỌNG: TUYỆT ĐỐI KHÔNG đăng nhập bằng Tài khoản/Mật khẩu thông thường gây checkpoint; bắt buộc đăng nhập trực tiếp bằng TOKEN (và bật FakeIP sạch khi cần truy cập Hotmail).",
      "• Quyền lợi Nitro: Unlock stream HD 4K 60fps, upload file lớn 500MB, emoji/sticker liên server và 2 lượt Boost miễn phí.",
      "• Chính sách bảo hành: Bảo hành đăng nhập lần đầu thành công có sẵn Nitro + 2 Boost; KHÔNG bảo hành sau khi dính verify/quét bất thường do đăng nhập sai cách.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành login lần đầu kiểm tra đúng trạng thái Nitro + 2 Boost; không BH verify/quét do login bằng TK/MK.",
    supplierNotes:
      "Định dạng TK|MK_MAIL|MK|TOKEN|2FA, sẵn 2 Boost 80–90 ngày, KHÔNG login bằng TK/MK mà dùng Token, FakeIP khi log Hotmail, BH login có Nitro, không BH verify/quét.",
  },
  {
    slug: "notion-plus-1-nam-bh7d",
    title: "Tài Khoản Notion Plus 1 Năm (Cấp Sẵn Edu · BH 7 Ngày)",
    categoryGroup: "hoc-tap-phan-mem",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/notion-plus.svg",
    price: 169000,
    originalPrice: 269000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6b098f37b641a6502f089d3b", defaultCost: 99000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tài khoản Notion Plus Edu hạn 1 năm theo định dạng `tk|mk|pass mail|ID|mail khôi phục`.",
      "• Việc cần làm ngay khi nhận: Đăng nhập kiểm tra Workspace Plus và ĐỔI MẬT KHẨU ngay lập tức để làm chủ hoàn toàn.",
      "• Lưu ý giữ gói ổn định: KHÔNG tự ý xóa Workspace mặc định hoặc hủy gói Edu trong cài đặt để tránh mất quyền Plus.",
      "• Chính sách bảo hành: Bảo hành ngay lỗi login/thiếu space khi vừa nhận (trong 10 phút đầu) và bảo hành tài khoản Edu 7 ngày (KHÔNG BH nếu tự xóa workspace).",
    ].join("\n"),
    warrantyPolicy: "BH ngay lúc nhận (10 phút đầu lỗi login/space) và BH gói Edu 7 ngày; từ chối BH nếu tự ý xóa Workspace.",
    supplierNotes:
      "Định dạng tk|mk|pass mail|ID|mail khôi phục; đổi mật khẩu ngay sau khi nhận; BH 10 phút đầu lỗi login/space & BH 7 ngày hàng Edu; KHÔNG BH nếu tự xóa workspace.",
  },
  {
    slug: "surfshark-vpn-2-thang-bh7d",
    title: "Tài Khoản Surfshark VPN 2 Tháng (Không Giới Hạn Thiết Bị · BH 7D)",
    categoryGroup: "software",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/surfshark-vpn.svg",
    price: 89000,
    originalPrice: 149000,
    primary: { supplierCode: "XOAINON_API", supplierProductCode: "local_79", defaultCost: 48000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tài khoản định dạng `Email|Password|Link Webmail OTP` tự động — không giới hạn số lượng thiết bị cài đặt Surfshark.",
      "• Lấy mã xác thực nhanh: Truy cập link Webmail OTP đi kèm trong đơn để nhận mã đăng nhập 2 lớp nếu hệ thống Surfshark yêu cầu.",
      "• Hỗ trợ đa nền tảng: Hoạt động mượt trên Windows, macOS, iOS, Android, Linux và tiện ích trình duyệt Chrome/Edge.",
      "• Chính sách bảo hành: Bảo hành 7 ngày (1 đổi 1 nếu tài khoản phát sinh lỗi đăng nhập hoặc mất gói).",
    ].join("\n"),
    warrantyPolicy: "Bảo hành 7 ngày (1 đổi 1) nếu lỗi tài khoản hoặc gián đoạn thuê bao.",
    supplierNotes: "Định dạng Email|Password|Link Webmail OTP, không giới hạn thiết bị, BH 7 ngày 1 đổi 1.",
  },
  {
    slug: "expressvpn-3-thang-bhf",
    title: "Tài Khoản ExpressVPN 3 Tháng PC Windows/Mac (BHF)",
    categoryGroup: "software",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/expressvpn.svg",
    price: 249000,
    originalPrice: 399000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6af66df197bebbcda87f156e", defaultCost: 150000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tự động thông tin `Email|Password` tài khoản ExpressVPN thời hạn 3 tháng (gói ngẫu nhiên Basic / Advanced / Pro đều kết nối tốc độ cao).",
      "• Lưu ý nền tảng quan trọng: Tài khoản CHỈ hỗ trợ đăng nhập trên máy tính PC (Windows / macOS) và KHÔNG hỗ trợ lấy mã OTP cho mobile.",
      "• Tốc độ Lightway: Kết nối ổn định 105+ quốc gia, vượt tường lửa mượt mà phục vụ công việc quốc tế & AI tools.",
      "• Chính sách bảo hành: Bảo hành FULL 3 tháng trong suốt thời gian sử dụng trên PC.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành full 3 tháng khi đăng nhập đúng chuẩn trên PC Windows/Mac (không hỗ trợ OTP mobile).",
    supplierNotes: "Email|Pass, CHỈ login trên PC Windows/Mac, không hỗ trợ OTP, Plan Random Basic/Advanced/Pro, BHF.",
  },
  {
    slug: "duolingo-super-1-thang-bhf",
    title: "Duolingo Super 1 Tháng Chính Chủ (Link Tự Nâng Cấp · BHF)",
    categoryGroup: "hoc-tap-phan-mem",
    type: "ACCOUNT",
    thumbnailUrl: "/images/products/duolingo-super.svg",
    price: 45000,
    originalPrice: 69000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6acf7eb8452526529251255a", defaultCost: 25000 },
    alternatives: [],
    description: [
      "• Hình thức nâng cấp: Hệ thống giao tự động Link Get Offer nâng cấp chính chủ — KHÔNG cần giao mật khẩu tài khoản Duolingo.",
      "• Giữ nguyên tiến độ học: Bấm trực tiếp vào link nhận được để nâng lên Super Duolingo ngay trên nick cá nhân đang học (giữ nguyên streak, XP và lịch sử bài học).",
      "• Đặc quyền Super: Học không quảng cáo, trái tim vô hạn, luyện sửa lỗi sai thông minh suốt 30 ngày.",
      "• Chính sách bảo hành: Bảo hành FULL 1 tháng (30 ngày) không gián đoạn.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành full 1 tháng trên tài khoản đã nâng cấp qua link chính chủ.",
    supplierNotes: "Link Get Offer nâng cấp chính chủ giữ nguyên tài khoản cá nhân, không cần mật khẩu, BH 1 tháng.",
  },
  {
    slug: "key-office-2016-pro-plus-vinh-vien",
    title: "Key Office 2016 Pro Plus Bản Quyền Vĩnh Viễn Windows PC (BH 7D)",
    categoryGroup: "software",
    type: "LICENSE_KEY",
    thumbnailUrl: "/images/products/office-2016.svg",
    price: 149000,
    originalPrice: 249000,
    primary: { supplierCode: "DKEY_API", supplierProductCode: "6aeaee742420787b89784d5e", defaultCost: 89000 },
    alternatives: [],
    description: [
      "• Hình thức nhận: Giao tự động Key kích hoạt bản quyền dạng `XXXXX-XXXXX-XXXXX-XXXXX` ngay sau khi thanh toán.",
      "• Hệ điều hành hỗ trợ: Chỉ dùng để kích hoạt trên máy tính Windows PC (bộ Word, Excel, PowerPoint, Outlook, Access, Publisher 2016 Pro Plus).",
      "• Link tải bộ cài chính chủ Microsoft: Tải ISO chuẩn từ CDN chính thức https://officecdn.microsoft.com/db/492350F6-3A01-4F97-B9C0-C7C6DDF67D60/media/en-US/ProPlusRetail.img rồi nhập key kích hoạt.",
      "• Lưu ý & Bảo hành: Bảo hành kích hoạt thành công trong 7 ngày đầu. Lưu ý nếu cài lại Windows có khoảng 10% rủi ro mất kích hoạt key theo chính sách bản quyền OEM.",
    ].join("\n"),
    warrantyPolicy: "Bảo hành kích hoạt online trên Windows PC trong 7 ngày đầu.",
    supplierNotes:
      "Key XXXXX-XXXXX-XXXXX-XXXXX chỉ active trên Windows PC, tải ISO chính thức officecdn.microsoft.com, BH 7 ngày, cài lại Windows có ~10% rủi ro mất key.",
  },
];

async function resolveCategoryMap() {
  const candidates = {
    "ai-tool": { slugs: ["ai-tool", "ai-cong-nghe", "ai-api"], fallbackName: "AI Tools & Tài Khoản" },
    "ai-api": { slugs: ["ai-api", "ai-tool"], fallbackName: "AI & API" },
    "hoc-tap-phan-mem": { slugs: ["hoc-tap-phan-mem", "phan-mem", "phan-mem-ban-quyen"], fallbackName: "Học tập & Phần mềm" },
    software: { slugs: ["software", "phan-mem-ban-quyen", "phan-mem"], fallbackName: "Phần Mềm Bản Quyền" },
    "giai-tri": { slugs: ["giai-tri"], fallbackName: "Giải Trí & Phim Ảnh" },
  };

  const out = {};
  for (const [key, cfg] of Object.entries(candidates)) {
    let found = null;
    for (const s of cfg.slugs) {
      found = await prisma.category.findUnique({ where: { slug: s } });
      if (found) break;
    }
    if (!found) {
      found = await prisma.category.create({
        data: { slug: cfg.slugs[0], name: cfg.fallbackName },
      });
    }
    out[key] = found.id;
  }
  return out;
}

function assertMarginSafety(slug, retailPrice, cost, altList) {
  if (!Number.isFinite(retailPrice) || retailPrice <= 0 || retailPrice % 1000 !== 0) {
    throw new Error(`[MARGIN GUARD] ${slug}: retailPrice ${retailPrice} must end in .000đ`);
  }
  const worstCost = Math.max(
    cost,
    ...(altList || []).map((a) => Number(a.supplierPrice || 0))
  );
  if (retailPrice <= worstCost) {
    throw new Error(`[MARGIN GUARD] ${slug}: retail ${retailPrice} <= worstCost ${worstCost}`);
  }
  // Worst-case referral fee (5% coupon + 10% CTV = 15%; only warn if 8% tier vs 10%)
  const ctv10 = Math.round(retailPrice * 0.1);
  const coupon5 = Math.round(retailPrice * 0.05);
  const netProfitWorst = retailPrice - coupon5 - ctv10 - worstCost;
  if (netProfitWorst <= 0) {
    throw new Error(
      `[MARGIN GUARD] ${slug}: negative net profit (${netProfitWorst}) under worstCost=${worstCost}`
    );
  }
  return { worstCost, markupPct: Math.round(((retailPrice - worstCost) / worstCost) * 100), netProfitWorst, ctv10 };
}

async function main() {
  console.log("=== SYNC RECOMMENDED NEW PRODUCTS & RESTOCKS ===");

  const neededCodes = new Set();
  for (const r of RESTOCK_UPDATES) {
    if (r.primary) neededCodes.add(r.primary.supplierCode);
    for (const a of [...(r.alternatives || []), ...(r.prependAlternatives || []), ...(r.appendAlternatives || [])]) {
      neededCodes.add(a.supplierCode);
    }
  }
  for (const p of NEW_PRODUCTS) {
    neededCodes.add(p.primary.supplierCode);
    for (const a of p.alternatives || []) neededCodes.add(a.supplierCode);
  }

  const suppliers = await prisma.supplier.findMany({
    where: { code: { in: Array.from(neededCodes) } },
  });
  const supplierByCode = new Map(suppliers.map((s) => [s.code, s]));
  for (const code of neededCodes) {
    const s = supplierByCode.get(code);
    if (!s) throw new Error(`Required supplier '${code}' not found in DB!`);
    if (!s.isActive) {
      await prisma.supplier.update({ where: { id: s.id }, data: { isActive: true } });
      s.isActive = true;
    }
  }

  const categoryIds = await resolveCategoryMap();

  console.log("\n--- 1. Restocks & Multi-Supplier Fallbacks (5 existing SKUs) ---");
  for (const item of RESTOCK_UPDATES) {
    const existing = await prisma.product.findUnique({
      where: { slug: item.slug },
      include: { supplierMapping: true },
    });
    if (!existing) {
      console.log(`[SKIP] Existing product '${item.slug}' not found in DB.`);
      continue;
    }

    const prevConfig = safeParseJson(existing.supplierMapping?.customConfig);
    const retailPrice = item.overridePrice || Math.max(existing.price || 0, item.priceFloor || 0);
    const nextAlts = item.replaceAlternatives
      ? mergeAlternatives(item.alternatives || [], [])
      : item.alternatives
      ? mergeAlternatives(item.alternatives, prevConfig.alternativeSuppliers)
      : mergeAlternatives(
          item.prependAlternatives || [],
          [...(prevConfig.alternativeSuppliers || []), ...(item.appendAlternatives || [])]
        );

    const productUpdate = { isActive: item.isActive ?? true };
    if (retailPrice > 0 && retailPrice !== existing.price) productUpdate.price = retailPrice;
    if (item.overrideOriginalPrice) productUpdate.originalPrice = item.overrideOriginalPrice;
    if (item.title) productUpdate.title = item.title;
    if (item.description) productUpdate.description = item.description;
    if (item.type) productUpdate.type = item.type;
    if (item.thumbnailUrl) productUpdate.thumbnailUrl = item.thumbnailUrl;
    if (typeof item.maxQuantity === "number") productUpdate.maxQuantity = item.maxQuantity;

    await prisma.product.update({ where: { id: existing.id }, data: productUpdate });

    const nextConfig = {
      ...prevConfig,
      priceLock: true,
      retailPrice,
      alternativeSuppliers: nextAlts,
    };
    if (item.warrantyPolicy) nextConfig.warrantyPolicy = item.warrantyPolicy;
    if (item.supplierNotes) nextConfig.supplierNotes = item.supplierNotes;

    if (item.primary) {
      const sup = supplierByCode.get(item.primary.supplierCode);
      const markupValue = Math.max(0, retailPrice - item.primary.defaultCost);
      await prisma.supplierProductMapping.upsert({
        where: { productId: existing.id },
        update: {
          supplierId: sup.id,
          supplierProductCode: item.primary.supplierProductCode,
          supplierPrice: item.primary.defaultCost,
          markupType: "FIXED_AMOUNT",
          markupValue,
          isAutoSync: true,
          customConfig: JSON.stringify(nextConfig),
        },
        create: {
          productId: existing.id,
          supplierId: sup.id,
          supplierProductCode: item.primary.supplierProductCode,
          supplierPrice: item.primary.defaultCost,
          supplierStock: 0,
          markupType: "FIXED_AMOUNT",
          markupValue,
          isAutoSync: true,
          customConfig: JSON.stringify(nextConfig),
        },
      });
    } else if (existing.supplierMapping) {
      await prisma.supplierProductMapping.update({
        where: { productId: existing.id },
        data: {
          isAutoSync: true,
          customConfig: JSON.stringify(nextConfig),
        },
      });
    }

    console.log(
      `[RESTOCK] ${item.slug} | retail=${retailPrice.toLocaleString("en-US")}đ | alts=${nextAlts.length}`
    );
  }

  console.log("\n--- 2. Publishing 21 Curated New Products ---");
  for (const item of NEW_PRODUCTS) {
    const safety = assertMarginSafety(
      item.slug,
      item.price,
      item.primary.defaultCost,
      item.alternatives
    );
    const sup = supplierByCode.get(item.primary.supplierCode);
    const categoryId = categoryIds[item.categoryGroup];
    const markupValue = item.price - item.primary.defaultCost;

    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        title: item.title,
        description: item.description,
        price: item.price,
        originalPrice: item.originalPrice,
        type: item.type,
        fulfillmentType: "API_DROPSHIP",
        thumbnailUrl: item.thumbnailUrl,
        isActive: true,
        categoryId,
        ...(typeof item.maxQuantity === "number" ? { maxQuantity: item.maxQuantity } : {}),
      },
      create: {
        slug: item.slug,
        title: item.title,
        description: item.description,
        price: item.price,
        originalPrice: item.originalPrice,
        type: item.type,
        fulfillmentType: "API_DROPSHIP",
        thumbnailUrl: item.thumbnailUrl,
        isActive: true,
        categoryId,
        minQuantity: 1,
        maxQuantity: typeof item.maxQuantity === "number" ? item.maxQuantity : 10,
      },
    });

    const existingMapping = await prisma.supplierProductMapping.findUnique({
      where: { productId: product.id },
    });
    const prevConfig = safeParseJson(existingMapping?.customConfig);
    const nextConfig = {
      ...prevConfig,
      priceLock: true,
      retailPrice: item.price,
      warrantyPolicy: item.warrantyPolicy,
      supplierNotes: item.supplierNotes,
      alternativeSuppliers: mergeAlternatives(item.alternatives || [], []),
    };

    await prisma.supplierProductMapping.upsert({
      where: { productId: product.id },
      update: {
        supplierId: sup.id,
        supplierProductCode: item.primary.supplierProductCode,
        supplierPrice: item.primary.defaultCost,
        markupType: "FIXED_AMOUNT",
        markupValue,
        isAutoSync: true,
        customConfig: JSON.stringify(nextConfig),
      },
      create: {
        productId: product.id,
        supplierId: sup.id,
        supplierProductCode: item.primary.supplierProductCode,
        supplierPrice: item.primary.defaultCost,
        supplierStock: 0,
        markupType: "FIXED_AMOUNT",
        markupValue,
        isAutoSync: true,
        customConfig: JSON.stringify(nextConfig),
      },
    });

    console.log(
      `[OK] ${item.slug} | retail=${item.price.toLocaleString("en-US")}đ | cost=${item.primary.defaultCost.toLocaleString("en-US")}đ (+${safety.markupPct}% min) | netWorst=${safety.netProfitWorst.toLocaleString("en-US")}đ vs ctv10=${safety.ctv10.toLocaleString("en-US")}đ | ${item.primary.supplierCode}:${item.primary.supplierProductCode}`
    );
  }

  console.log("\n=== SYNC COMPLETE: 5 restocks + 21 new products configured cleanly ===");
}

main()
  .catch((err) => {
    console.error("[SYNC RECOMMENDED ERROR]", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
