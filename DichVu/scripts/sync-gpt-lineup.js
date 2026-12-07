/**
 * sync-gpt-lineup.js
 * Heals OOS ChatGPT products (Slot Business BHF, ChatGPT Plus BHF) and establishes
 * a complete, logically-tiered 6-package ChatGPT lineup with 100% live HTTP API
 * stock, accurate email-slot checkout (`maxQuantity: 1`), Frontier AI branding
 * (GPT-6 series, OpenAI o3/o1, GPT-4.5 High-EQ), and CTV-safe profit margins.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const GPT_LINEUP = [
  {
    slug: "chatgpt-plus-1-thang",
    title: "Tài Khoản ChatGPT Plus 1 Tháng Riêng Tư (Tiết Kiệm - BH 24H)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 189000,
    originalPrice: 349000,
    type: "ACCOUNT",
    maxQuantity: 5,
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    supplierCode: "XOAINON_API",
    supplierProductCode: "local_33",
    supplierPrice: 75000,
    initialStock: 15,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản ChatGPT Plus riêng tư 100% (Email | Mật khẩu | 2FA) tự động ngay sau khi thanh toán (lấy mã 2FA 6 số tại https://2fa.live).",
      "• Quyền lợi 1 tháng: Mở khóa trọn bộ mô hình Frontier AI gồm GPT-6 series (Astra, Sol, Luna), OpenAI o3 & o3-mini, o1, GPT-4.5 High-EQ, tạo ảnh AI, phân tích file và Advanced Voice.",
      "• Tối ưu chi phí: Lựa chọn tiết kiệm nhất để trải nghiệm tài khoản Plus riêng tư trọn vẹn trên Web và App ChatGPT chính thức.",
      "• Chính sách bảo hành: Bảo hành đăng nhập & đúng gói Plus trong 24 giờ đầu (1 đổi 1 nếu sai thông tin hoặc thiếu gói; không bảo hành tool ngoài như 9Router/bot).",
    ].join("\n"),
    alternativeSuppliers: [
      { supplierCode: "DKEY_API", supplierProductCode: "6b16675d04feb2c14e6191a3", supplierPrice: 120000 },
      { supplierCode: "DKEY_API", supplierProductCode: "6b13d37dbea594a128d29ccf", supplierPrice: 115000 },
    ],
  },
  {
    slug: "slot-chatgpt-business-1-thang-bh24h",
    title: "Slot ChatGPT Business X2 Quota Chính Chủ 1 Tháng (Tiết Kiệm - BH 24H)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 199000,
    originalPrice: 389000,
    type: "COURSE_LINK",
    maxQuantity: 1,
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b154fcebd48cd54f6cafb81",
    supplierPrice: 100000,
    initialStock: 188,
    description: [
      "• Hình thức nâng cấp: Không cần mật khẩu. Bạn chỉ cần nhập đúng Email tài khoản ChatGPT cá nhân ngay ở ô đặt hàng — hệ thống tự động gửi lời mời tham gia Workspace ChatGPT Business về hộp thư của bạn.",
      "• Quyền lợi X2 Quota: Nhân đôi hạn mức tin nhắn so với bản Plus, mở khóa GPT-6 series (Astra, Sol, Luna), OpenAI o3/o1, GPT-4.5 High-EQ, phân tích tài liệu & tạo ảnh trực tiếp trên nick chính chủ.",
      "• Bảo mật doanh nghiệp: Dữ liệu trò chuyện trong Workspace Business không bị dùng để huấn luyện mô hình AI; giữ nguyên lịch sử chat cá nhân.",
      "• Chính sách bảo hành: Bảo hành mời vào workspace thành công và ổn định trong 24 giờ đầu (cần bảo hành trọn 30 ngày vui lòng chọn bản Slot Business BHF 30 Ngày).",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "chatgpt-plus-1-thang-bh7d",
    title: "Tài Khoản ChatGPT Plus 1 Tháng Riêng Tư (Bảo Hành 7 Ngày)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 249000,
    originalPrice: 449000,
    type: "ACCOUNT",
    maxQuantity: 5,
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    supplierCode: "XOAINON_API",
    supplierProductCode: "local_74",
    supplierPrice: 129000,
    initialStock: 43,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản ChatGPT Plus riêng tư 100% (Email | Mật khẩu | 2FA) tự động ngay sau khi thanh toán (lấy mã OTP tại https://2fa.live).",
      "• Quyền lợi 1 tháng: Sử dụng đầy đủ GPT-6 series (Astra, Sol, Luna), OpenAI o3 & o3-mini, o1, GPT-4.5 High-EQ, Canvas, Deep Research và Advanced Voice không giới hạn thiết bị cá nhân.",
      "• Cân bằng tối ưu: Độ ổn định cao hơn bản tiết kiệm với mức giá dễ tiếp cận hơn gói Apple Pay BHF.",
      "• Chính sách bảo hành: Bảo hành 1 đổi 1 trong 7 ngày đầu kể từ lúc nhận đơn nếu tài khoản mất gói Plus hoặc lỗi đăng nhập (không áp dụng cho tool/proxy ngoài).",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "slot-chatgpt-business-1-thang",
    title: "Slot ChatGPT Business X2 Quota Chính Chủ 1 Tháng (Bảo Hành Full 30 Ngày)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 329000,
    originalPrice: 590000,
    type: "COURSE_LINK",
    maxQuantity: 1,
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b1600f5bd48cd54f6f51930",
    supplierPrice: 200000,
    initialStock: 94,
    description: [
      "• Hình thức nâng cấp (Auto Add): Không cần mật khẩu. Nhập chính xác Email ChatGPT cá nhân khi đặt hàng — hệ thống tự động mời trực tiếp vào Workspace ChatGPT Business trong vài phút.",
      "• Quyền lợi X2 Quota: Gấp đôi hạn mức sử dụng so với Plus trên toàn bộ mô hình GPT-6 series (Astra, Sol, Luna), OpenAI o3/o1, GPT-4.5 High-EQ, tải file nặng và phân tích dữ liệu chuyên sâu.",
      "• An toàn & chính chủ: Dùng trên chính tài khoản OpenAI của bạn, bảo mật dữ liệu doanh nghiệp (không dùng train AI).",
      "• Bảo hành (BHF): Cam kết bảo hành 1 đổi 1 / cấp lại slot trọn vẹn suốt 30 ngày sử dụng.",
    ].join("\n"),
    alternativeSuppliers: [
      { supplierCode: "DKEY_API", supplierProductCode: "6b1270eb600cbd6e451afbd1", supplierPrice: 200000 },
    ],
  },
  {
    slug: "chatgpt-plus-1-thang-bhf",
    title: "Tài Khoản ChatGPT Plus Apple Pay 1 Tháng Riêng Tư (Bảo Hành Full 30 Ngày)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 369000,
    originalPrice: 650000,
    type: "ACCOUNT",
    maxQuantity: 5,
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b12fd5e0749f24ac4142d33",
    supplierPrice: 240000,
    initialStock: 24,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản ChatGPT Plus riêng tư thanh toán Apple Pay siêu ổn định (Email | Mật khẩu | 2FA) tự động ngay sau thanh toán.",
      "• Quyền lợi cao cấp: Trải nghiệm ổn định nhất toàn bộ hệ sinh thái OpenAI gồm GPT-6 series (Astra, Sol, Luna), OpenAI o3 & o3-mini, o1, GPT-4.5 High-EQ, Canvas và Advanced Voice.",
      "• Lưu ý sử dụng: Toàn quyền sử dụng cá nhân; không bảo hành nếu dùng kèm công cụ ngoài (9Router, proxy/bot xoay Codex) hoặc tự ý hủy gói/vi phạm chính sách OpenAI.",
      "• Bảo hành (BHF): Cam kết bảo hành 1 đổi 1 trọn vẹn suốt 30 ngày sử dụng.",
    ].join("\n"),
    alternativeSuppliers: [
      { supplierCode: "KHOMMO_API", supplierProductCode: "2075", supplierPrice: 180500 },
      { supplierCode: "DKEY_API", supplierProductCode: "6b077b3ccc10418e66c6ec6f", supplierPrice: 195000 },
    ],
  },
  {
    slug: "chatgpt-business-admin-5-slot-1-thang",
    title: "Tài Khoản Admin ChatGPT Business 5 Slot X2 Quota 1 Tháng (BH 24H)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 549000,
    originalPrice: 990000,
    type: "ACCOUNT",
    maxQuantity: 5,
    thumbnailUrl: "/images/products/chatgpt-plus.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b13631a0749f24ac4265c67",
    supplierPrice: 350000,
    initialStock: 5,
    description: [
      "• Hình thức nhận: Cấp sẵn trọn bộ tài khoản Admin Workspace ChatGPT Business 5 Slot (Email | Mật khẩu | 2FA) tự động ngay sau khi thanh toán.",
      "• Toàn quyền mời 5 thành viên: Bạn tự quản trị Workspace và mời tối đa 4 email chính chủ khác (tổng 5 slot dùng X2 Quota GPT-6 series, OpenAI o3/o1, GPT-4.5 High-EQ) — chia ra chỉ ~110.000đ/người, siêu tiết kiệm cho team/nhóm học tập!",
      "• Bảo mật tuyệt đối: Sau khi đăng nhập, hãy chủ động đổi ngay mật khẩu và mã 2FA cá nhân để nắm toàn quyền quản trị Workspace.",
      "• Chính sách bảo hành: Bảo hành đăng nhập chuẩn quyền Admin Workspace 5 Slot trong 24 giờ đầu kể từ khi nhận đơn.",
    ].join("\n"),
    alternativeSuppliers: [
      { supplierCode: "XOAINON_API", supplierProductCode: "local_87", supplierPrice: 199000 },
    ],
  },
];

async function main() {
  console.log("=== SYNC COMPLETE 6-TIER CHATGPT LINEUP (LIVE API + LOGICAL PRICING) ===");

  const suppliers = await prisma.supplier.findMany({ where: { isActive: true } });
  const supByCode = new Map(suppliers.map((s) => [s.code, s]));

  const cat = await prisma.category.upsert({
    where: { slug: "ai-tool" },
    update: {},
    create: {
      slug: "ai-tool",
      name: "Tài Khoản AI",
      description: "Danh mục Tài Khoản AI",
    },
  });

  for (const item of GPT_LINEUP) {
    const sup = supByCode.get(item.supplierCode);
    if (!sup) {
      console.warn(`- SKIP ${item.slug}: supplier ${item.supplierCode} not active`);
      continue;
    }

    const prod = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        title: item.title,
        description: item.description,
        price: item.price,
        originalPrice: item.originalPrice,
        type: item.type,
        thumbnailUrl: item.thumbnailUrl,
        categoryId: cat.id,
        fulfillmentType: "API_DROPSHIP",
        isActive: true,
        minQuantity: 1,
        maxQuantity: item.maxQuantity,
      },
      create: {
        slug: item.slug,
        title: item.title,
        description: item.description,
        price: item.price,
        originalPrice: item.originalPrice,
        type: item.type,
        thumbnailUrl: item.thumbnailUrl,
        categoryId: cat.id,
        fulfillmentType: "API_DROPSHIP",
        isActive: true,
        minQuantity: 1,
        maxQuantity: item.maxQuantity,
      },
    });

    const markupValue = Math.max(0, item.price - item.supplierPrice);
    const customConfig = JSON.stringify({
      priceLock: true,
      retailPrice: item.price,
      supplierCost: item.supplierPrice,
      alternativeSuppliers: item.alternativeSuppliers || [],
    });

    await prisma.supplierProductMapping.upsert({
      where: { productId: prod.id },
      update: {
        supplierId: sup.id,
        supplierProductCode: item.supplierProductCode,
        supplierPrice: item.supplierPrice,
        supplierStock: item.initialStock,
        markupType: "FIXED_AMOUNT",
        markupValue,
        isAutoSync: true,
        customConfig,
        lastSyncAt: new Date(),
      },
      create: {
        productId: prod.id,
        supplierId: sup.id,
        supplierProductCode: item.supplierProductCode,
        supplierPrice: item.supplierPrice,
        supplierStock: item.initialStock,
        markupType: "FIXED_AMOUNT",
        markupValue,
        isAutoSync: true,
        customConfig,
        lastSyncAt: new Date(),
      },
    });

    const marginPct = Math.round(((item.price - item.supplierPrice) / item.supplierPrice) * 100);
    console.log(
      `✓ UPSERTED ${item.slug}: cost=${item.supplierPrice.toLocaleString("vi-VN")}đ -> retail=${item.price.toLocaleString("vi-VN")}đ (+${marginPct}% on cost, maxQty=${item.maxQuantity}, ${item.supplierCode}#${item.supplierProductCode})`
    );
  }

  console.log("=== DONE ===");
}

main()
  .catch((err) => {
    console.error("Failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
