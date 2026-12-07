/**
 * add-logical-curated-products.js
 * Adds/updates 9 high-demand, logically-tiered digital products with 100% accurate
 * upstream delivery/checkout metadata (`maxQuantity: 1` for slot/upgrade products,
 * instant auto-delivery Spotify 3M BHF instead of manual DNS hack, accurate activation
 * rules for CDK Gemini / VPN Mexico / Coursera 2FA / Autodesk email upgrade),
 * and heals out-of-stock mappings for ChatGPT Plus 1M and Meitu VIP 7D.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const NEW_CURATED_PRODUCTS = [
  {
    slug: "spotify-premium-3-thang-bhf",
    title: "Tài Khoản Spotify Premium 3 Tháng Cấp Sẵn (Bảo Hành Full)",
    categorySlug: "giai-tri",
    categoryName: "Giải Trí & Phim Ảnh",
    price: 219000,
    originalPrice: 359000,
    type: "ACCOUNT",
    maxQuantity: 5,
    thumbnailUrl: "/images/brands/spotify.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b0fcb60035522f04bca3207",
    supplierPrice: 110000,
    initialStock: 13,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản Spotify Premium riêng tư (Email | Mật khẩu Spotify | Mật khẩu Hotmail) tự động ngay sau thanh toán — đăng nhập nghe nhạc ngay, KHÔNG cần VPN và KHÔNG cần thêm thẻ thanh toán.",
      "• Quyền lợi 3 tháng: Nghe nhạc chất lượng cao 320kbps 100% không quảng cáo, chuyển bài không giới hạn và tải playlist nghe Offline trên điện thoại, máy tính, ô tô.",
      "• Bảo mật riêng tư: Có sẵn hộp thư Hotmail đi kèm giúp bạn chủ động đổi sang email/mật khẩu cá nhân để bảo quản tài khoản suốt thời gian sử dụng.",
      "• Bảo hành (BHF): Cam kết bảo hành 1 đổi 1 trọn vẹn suốt 3 tháng sử dụng.",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "spotify-premium-3-thang-link",
    title: "Link Kích Hoạt Spotify Premium 3 Tháng Chính Chủ (Tự Kích Hoạt - Tiết Kiệm)",
    categorySlug: "giai-tri",
    categoryName: "Giải Trí & Phim Ảnh",
    price: 69000,
    originalPrice: 179000,
    type: "COURSE_LINK",
    maxQuantity: 5,
    thumbnailUrl: "/images/brands/spotify.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b098e60b641a6502f0844d8",
    supplierPrice: 19000,
    initialStock: 195,
    description: [
      "• Hình thức nhận: Giao tự động Link kích hoạt ưu đãi Spotify Premium 3 tháng ngay trên màn hình sau khi thanh toán (không cần cung cấp mật khẩu).",
      "• Điều kiện kích hoạt bắt buộc: Áp dụng cho tài khoản Spotify mới / chưa từng dùng Premium; cần bật VPN sang Mexico (NordVPN / Surfshark...) trước khi bấm link và thêm thẻ Visa/MasterCard quốc tế xác minh (0đ).",
      "• Gợi ý nhanh: Nếu bạn không có thẻ quốc tế hoặc muốn đăng nhập nghe ngay không cần VPN, hãy chọn gói Tài Khoản Spotify Premium 3 Tháng Cấp Sẵn (Bảo Hành Full).",
      "• Chính sách bảo hành: Link đã kiểm tra hoạt động 100% khi bật VPN Mexico; bảo hành link kích hoạt trong 24 giờ kể từ lúc nhận (không hoàn tiền nếu thẻ của khách không thanh toán được).",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "grok-plus-1-thang",
    title: "Tài Khoản Grok Plus xAI 1 Tháng Riêng Tư (BH 7 Ngày)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 149000,
    originalPrice: 249000,
    type: "ACCOUNT",
    maxQuantity: 5,
    thumbnailUrl: "/images/brands/grok.svg",
    supplierCode: "XOAINON_API",
    supplierProductCode: "local_24",
    supplierPrice: 69000,
    initialStock: 142,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản Grok Plus riêng tư 100% (Email | Mật khẩu) tự động ngay sau khi thanh toán.",
      "• Quyền lợi xAI: Mở khóa truy cập Grok thế hệ mới nhất, tra cứu DeepSearch, Voice và tạo ảnh Imagine tốc độ cao trên web/app Grok.",
      "• Quy định sử dụng: Bạn chỉ được phép đổi mật khẩu để bảo mật; giữ nguyên email gốc, username và không liên kết/gỡ tài khoản X (dùng trực tiếp trên Grok, không bảo hành login Cursor/bot ngoài).",
      "• Bảo hành: Bảo hành đăng nhập và quyền lợi gói Grok Plus 1 đổi 1 trong 7 ngày đầu kể từ khi nhận đơn.",
    ].join("\n"),
    alternativeSuppliers: [
      { supplierCode: "DKEY_API", supplierProductCode: "6b0d2e2f74723e9784275a77", supplierPrice: 115000 },
    ],
  },
  {
    slug: "gemini-pro-3-thang-chinh-chu",
    title: "Gói Nâng Cấp Gemini Pro & 2TB 3 Tháng (Code Redeem Chính Chủ)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 99000,
    originalPrice: 189000,
    type: "COURSE_LINK",
    maxQuantity: 5,
    thumbnailUrl: "/images/products/gemini-pro.svg",
    supplierCode: "KHOMMO_API",
    supplierProductCode: "3959",
    supplierPrice: 42750,
    initialStock: 151,
    description: [
      "• Hình thức nhận: Thanh toán xong hệ thống cấp tự động mã CDK Key ngay trên màn hình. Bạn nhập mã kèm tài khoản Gmail (định dạng Gmail | Mật khẩu | 2FA) tại cổng kích hoạt https://redeem.serviceactivation.in/ để nâng cấp chính chủ.",
      "• Quyền lợi 3 tháng: Lên thẳng Chủ nhóm Google Family 2TB Google One (Drive, Photos, Gmail), mở khóa Gemini 4 Argon & Gemini 3.8 Flash trên Gemini Web, NotebookLM Plus và Google Antigravity.",
      "• Lưu ý giữ gói: Kích hoạt ngay trong 24 giờ sau khi mua; không tự ý đóng hồ sơ thanh toán Google sau khi lên gói và không mời thành viên Family ngay lập tức để tránh Google quét.",
      "• Bảo hành: Bảo hành mã kích hoạt sống 100% trong 24 giờ kể từ khi nhận đơn (chỉ hỗ trợ kiểm tra/đổi mã với key chưa kích hoạt).",
    ].join("\n"),
    alternativeSuppliers: [
      { supplierCode: "CHODAUMOI_API", supplierProductCode: "ds_v032r1", supplierPrice: 60000 },
    ],
  },
  {
    slug: "canva-pro-edu-1-nam-slot",
    title: "Slot Canva Pro Edu 1 Năm Chính Chủ (Bảo Hành Full)",
    categorySlug: "hoc-tap-phan-mem",
    categoryName: "Học tập & Thiết kế",
    price: 99000,
    originalPrice: 189000,
    type: "COURSE_LINK",
    maxQuantity: 1,
    thumbnailUrl: "/images/products/canva-pro.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b094d3a6cfddfc09bdc4153",
    supplierPrice: 25000,
    initialStock: 34,
    description: [
      "• Hình thức nâng cấp: Không cần mật khẩu. Bạn chỉ cần nhập chính xác Email tài khoản Canva của mình ngay ở ô đặt hàng — sau khi thanh toán, hệ thống tự động đẩy lệnh mời tham gia đội nhóm Canva Pro Education về hộp thư của bạn (thường hoàn tất sau 5 – 30 phút).",
      "• Quyền lợi 12 tháng: Mở khóa kho 100+ triệu mẫu thuyết trình, poster, hình ảnh Premium, trọn bộ AI Magic Studio (tách nền 1 chạm, xóa vật thể) và xuất file PNG trong suốt / PDF chất lượng cao.",
      "• Lưu ý gói Edu: Đây là gói Slot Canva Giáo dục (Education) tối ưu chi phí cho học sinh, sinh viên thiết kế slide, báo cáo và bài tập suốt 1 năm.",
      "• Bảo hành (BHF): Bảo hành 1 đổi 1 trọn vẹn suốt 12 tháng sử dụng.",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "linkedin-premium-career-3-thang",
    title: "Link Kích Hoạt LinkedIn Premium Career 3 Tháng (Chính Chủ)",
    categorySlug: "hoc-tap-phan-mem",
    categoryName: "Học tập & Thiết kế",
    price: 119000,
    originalPrice: 229000,
    type: "COURSE_LINK",
    maxQuantity: 5,
    thumbnailUrl: "/images/brands/linkedin.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b098fcbb641a6502f08d49d",
    supplierPrice: 45000,
    initialStock: 30,
    description: [
      "• Hình thức kích hoạt: Không cần mật khẩu. Hệ thống giao tự động Link khuyến mãi LinkedIn Career 3 tháng; bạn chỉ cần đăng nhập LinkedIn, bấm vào link và thêm thẻ thanh toán xác minh (0đ) để kích hoạt.",
      "• Điều kiện bắt buộc: Áp dụng cho tài khoản LinkedIn đã tạo từ 1 tháng trở lên và chưa từng nâng cấp gói Premium trước đó.",
      "• Quyền lợi tìm việc & học tập: Xem ai đã xem hồ sơ trong 90 ngày, gửi tin nhắn InMail tới nhà tuyển dụng, so sánh hồ sơ ứng viên và học không giới hạn 21.000+ khóa học có chứng chỉ trên LinkedIn Learning.",
      "• Bảo hành: Bảo hành link kích hoạt sống 100% trong 24 giờ kể từ khi nhận đơn.",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "autodesk-1-app-3-nam",
    title: "Bản Quyền Autodesk 3 Năm Chính Chủ (AutoCAD / Revit / Maya - BH 1 Năm)",
    categorySlug: "software",
    categoryName: "Phần mềm & Bản quyền",
    price: 269000,
    originalPrice: 490000,
    type: "COURSE_LINK",
    maxQuantity: 1,
    thumbnailUrl: "/images/brands/autodesk.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6a7e62eafc53808c464823c3",
    supplierPrice: 125000,
    initialStock: 278,
    description: [
      "• Hình thức nâng cấp: Không cần mật khẩu. Bạn nhập chính xác Email tài khoản Autodesk cần nâng cấp ngay khi đặt hàng — hệ thống tự động kích hoạt bản quyền 3 năm chính chủ trong khoảng 10 – 30 phút.",
      "• Cài đặt chính hãng: Sau khi nâng cấp, đăng nhập https://manage.autodesk.com/products/all (hoặc bấm 'Get Software' trong email) để tải trực tiếp AutoCAD, Revit, 3ds Max, Maya, Civil 3D, Fusion 360, Inventor... sạch 100% không crack.",
      "• Tương thích: Hoạt động ổn định trên cả Windows và macOS, phục vụ sinh viên Kỹ thuật, Kiến trúc, Xây dựng và Cơ khí.",
      "• Bảo hành: Bảo hành bản quyền 1 đổi 1 trong suốt 12 tháng (1 năm) đầu sử dụng.",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "coursera-premium-12-thang",
    title: "Tài Khoản Coursera Premium 12 Tháng (7.000+ Khóa Học & Chứng Chỉ)",
    categorySlug: "hoc-tap-phan-mem",
    categoryName: "Học tập & Thiết kế",
    price: 299000,
    originalPrice: 590000,
    type: "ACCOUNT",
    maxQuantity: 5,
    thumbnailUrl: "/images/brands/coursera.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6af69a5c97bebbcda88cc435",
    supplierPrice: 150000,
    initialStock: 11,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản Coursera Org+ Premium 12 tháng (Email | Mật khẩu | Mã 2FA) tự động ngay sau thanh toán (lấy mã 6 số 2FA tại https://2fa.live/).",
      "• Kho học liệu chuẩn quốc tế: Học không giới hạn 7.000+ khóa học và Chứng chỉ Nghề nghiệp xác thực từ Google, IBM, Meta, Stanford, Yale, Duke... để gắn thẳng lên CV & LinkedIn.",
      "• Lưu ý bảo mật: Hộp thư gốc không nhận được mail; sau khi đăng nhập hãy đổi mật khẩu riêng, liên kết thêm Gmail cá nhân và lưu kỹ thông tin (tuyệt đối không đổi email chính).",
      "• Bảo hành: Bảo hành đăng nhập và đầy đủ quyền lợi gói Premium trong 7 ngày đầu kể từ khi nhận đơn.",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "zoom-pro-14-ngay-bhf",
    title: "Tài Khoản Zoom Pro 14 Ngày (100 Thành Viên • Bảo Hành Full)",
    categorySlug: "hoc-tap-phan-mem",
    categoryName: "Học tập & Thiết kế",
    price: 59000,
    originalPrice: 99000,
    type: "ACCOUNT",
    maxQuantity: 5,
    thumbnailUrl: "/images/products/zoom-pro.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6afae93fcf8ca0be16c2ec22",
    supplierPrice: 25000,
    initialStock: 7,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản Zoom Pro bản quyền 14 ngày (Email | Mật khẩu) tự động ngay sau thanh toán — tối ưu cho họp nhóm, thuyết trình đồ án hoặc dạy học ngắn ngày.",
      "• Tính năng mở khóa: Tạo phòng họp 100 thành viên, thời lượng liên tục tới 30 giờ (không bị ngắt sau 40 phút), ghi hình Cloud & chia sẻ màn hình sắc nét.",
      "• Quy định bắt buộc: Tuyệt đối KHÔNG đổi mật khẩu và TẮT xác minh 2 bước / mã OTP dùng một lần để hệ thống giữ bản quyền ổn định trọn gói.",
      "• Bảo hành (BHF): Bảo hành 1 đổi 1 trọn vẹn suốt 14 ngày sử dụng (miễn trừ bảo hành nếu khách tự ý đổi pass hoặc bật 2FA).",
    ].join("\n"),
    alternativeSuppliers: [],
  },
];

async function main() {
  console.log("=== SYNC 9 CURATED PRODUCTS (ACCURATE FULFILLMENT) & HEAL OOS MAPPINGS ===");

  const suppliers = await prisma.supplier.findMany({ where: { isActive: true } });
  const supByCode = new Map(suppliers.map((s) => [s.code, s]));

  // 0. Deactivate manual-DNS Spotify 1M hack if previously created (replaced by 100% auto-delivery Spotify 3M BHF)
  const oldDnsSpotify = await prisma.product.findUnique({
    where: { slug: "spotify-premium-1-thang-bhf" },
    include: { orderItems: { take: 1 } },
  });
  if (oldDnsSpotify) {
    if (oldDnsSpotify.orderItems.length > 0) {
      await prisma.product.update({
        where: { id: oldDnsSpotify.id },
        data: { isActive: false },
      });
      console.log("✓ Deactivated old manual-DNS spotify-premium-1-thang-bhf (preserved order history)");
    } else {
      await prisma.supplierProductMapping.deleteMany({ where: { productId: oldDnsSpotify.id } });
      await prisma.product.delete({ where: { id: oldDnsSpotify.id } });
      console.log("✓ Removed unused manual-DNS spotify-premium-1-thang-bhf (replaced by instant auto Spotify 3M BHF)");
    }
  }

  // 1. Upsert 9 curated products with exact maxQuantity, logical Charm Pricing & priceLock=true
  for (const item of NEW_CURATED_PRODUCTS) {
    const sup = supByCode.get(item.supplierCode);
    if (!sup) {
      console.warn(`- SKIP ${item.slug}: supplier ${item.supplierCode} not active`);
      continue;
    }

    const cat = await prisma.category.upsert({
      where: { slug: item.categorySlug },
      update: {},
      create: {
        slug: item.categorySlug,
        name: item.categoryName,
        description: `Danh mục ${item.categoryName}`,
      },
    });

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
        maxQuantity: item.maxQuantity ?? null,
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
        maxQuantity: item.maxQuantity ?? null,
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

  // 2. Heal ChatGPT Plus 1 Tháng (Gói Tiết Kiệm - BH 24H) from OOS local_37 -> XOAINON_API#local_33 (+ failover)
  const xoaiApi = supByCode.get("XOAINON_API");
  const dkeyApi = supByCode.get("DKEY_API");
  if (xoaiApi) {
    const gptProd = await prisma.product.findUnique({
      where: { slug: "chatgpt-plus-1-thang" },
      include: { supplierMapping: true },
    });
    if (gptProd && gptProd.supplierMapping) {
      let prevCfg = {};
      try {
        prevCfg = JSON.parse(gptProd.supplierMapping.customConfig || "{}") || {};
      } catch {}
      const nextCfg = {
        ...prevCfg,
        priceLock: true,
        retailPrice: gptProd.price,
        supplierCost: 75000,
        alternativeSuppliers: [
          { supplierCode: "DKEY_API", supplierProductCode: "6b16675d04feb2c14e6191a3", supplierPrice: 120000 },
          { supplierCode: "XOAINON_API", supplierProductCode: "local_74", supplierPrice: 129000 },
        ],
      };
      await prisma.supplierProductMapping.update({
        where: { id: gptProd.supplierMapping.id },
        data: {
          supplierId: xoaiApi.id,
          supplierProductCode: "local_33",
          supplierPrice: 75000,
          supplierStock: 21,
          markupType: "FIXED_AMOUNT",
          markupValue: Math.max(0, gptProd.price - 75000),
          isAutoSync: true,
          customConfig: JSON.stringify(nextCfg),
          lastSyncAt: new Date(),
        },
      });
      console.log(
        `✓ HEALED chatgpt-plus-1-thang -> XOAINON_API#local_33 (cost=75,000đ, retail=${gptProd.price.toLocaleString("vi-VN")}đ, 2 failover alts)`
      );
    }
  }

  // 3. Heal Meitu VIP 7 Ngày from OOS XoaiNon -> DKEY_API#6ad7fd01cf74fcbdf58a4f89 (cost 29k -> retail 49k)
  if (dkeyApi) {
    const meituProd = await prisma.product.findUnique({
      where: { slug: "meitu-vip-7-ngay" },
      include: { supplierMapping: true },
    });
    if (meituProd) {
      await prisma.product.update({
        where: { id: meituProd.id },
        data: {
          price: 49000,
          originalPrice: 89000,
          isActive: true,
          description: [
            "• Hình thức nhận: Cấp sẵn tài khoản Meitu VIP+ (SĐT kèm mã vùng +86/+852 | Mật khẩu) tự động ngay sau khi thanh toán.",
            "• Tính năng mở khóa: Toàn bộ bộ lọc VIP, công cụ chỉnh ảnh/video AI, làm nét, xóa vật thể và xuất file HD/4K không logo.",
            "• Quy định bắt buộc: Đăng nhập ngay sau khi nhận bằng SĐT (nhớ đổi mã vùng sang đúng mã vùng hệ thống gửi); chỉ đăng nhập 01 lần trên 01 thiết bị cố định, không đăng xuất và không đổi máy.",
            "• Bảo hành: Bảo hành đăng nhập và quyền lợi VIP 1 đổi 1 (miễn trừ bảo hành nếu đăng xuất hoặc đăng nhập trên thiết bị thứ 2).",
          ].join("\n"),
        },
      });
      const meituCfg = JSON.stringify({
        priceLock: true,
        retailPrice: 49000,
        supplierCost: 29000,
        alternativeSuppliers: [],
      });
      if (meituProd.supplierMapping) {
        await prisma.supplierProductMapping.update({
          where: { id: meituProd.supplierMapping.id },
          data: {
            supplierId: dkeyApi.id,
            supplierProductCode: "6ad7fd01cf74fcbdf58a4f89",
            supplierPrice: 29000,
            supplierStock: 35,
            markupType: "FIXED_AMOUNT",
            markupValue: 20000,
            isAutoSync: true,
            customConfig: meituCfg,
            lastSyncAt: new Date(),
          },
        });
      }
      console.log(
        `✓ HEALED meitu-vip-7-ngay -> DKEY_API#6ad7fd01cf74fcbdf58a4f89 (cost=29,000đ, retail=49,000đ, +69% on cost)`
      );
    }
  }

  console.log("=== DONE ===");
}

main()
  .catch((err) => {
    console.error("Failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
