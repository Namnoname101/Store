/**
 * add-logical-curated-products.js
 * Adds 9 high-demand, logically-tiered digital products (Spotify 1M/3M, Grok Plus 1M,
 * Gemini Pro 3M CDK, Canva Pro Edu 1Y, LinkedIn Career 3M, Autodesk 1 App 3Y,
 * Coursera Premium 12M, Zoom Pro 14D BHF) and heals out-of-stock mappings for
 * ChatGPT Plus 1M and Meitu VIP 7D with CTV-safe Charm Pricing and priceLock=true.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const NEW_CURATED_PRODUCTS = [
  {
    slug: "spotify-premium-1-thang-bhf",
    title: "Tài Khoản Spotify Premium 1 Tháng (Bảo Hành Full)",
    categorySlug: "giai-tri",
    categoryName: "Giải Trí & Phim Ảnh",
    price: 79000,
    originalPrice: 129000,
    type: "ACCOUNT",
    thumbnailUrl: "/images/brands/spotify.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b0fcb30035522f04bca2236",
    supplierPrice: 40000,
    initialStock: 60,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản Spotify Premium riêng tư (Email | Mật khẩu) tự động ngay trên màn hình sau khi thanh toán.",
      "• Quyền lợi gói VIP: Nghe nhạc chất lượng cao Lossless / 320kbps 100% không quảng cáo, chuyển bài không giới hạn và tải nhạc nghe Offline trên điện thoại, máy tính, ô tô.",
      "• Quy định sử dụng: Không tự ý đổi email gốc hoặc thay đổi khu vực thanh toán của tài khoản.",
      "• Bảo hành (BHF): Cam kết bảo hành 1 đổi 1 trọn vẹn suốt 30 ngày sử dụng.",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "spotify-premium-3-thang-link",
    title: "Link Kích Hoạt Spotify Premium 3 Tháng Chính Chủ (Gói Tiết Kiệm)",
    categorySlug: "giai-tri",
    categoryName: "Giải Trí & Phim Ảnh",
    price: 99000,
    originalPrice: 179000,
    type: "COURSE_LINK",
    thumbnailUrl: "/images/brands/spotify.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b098e60b641a6502f0844d8",
    supplierPrice: 19000,
    initialStock: 186,
    description: [
      "• Hình thức nâng cấp: Không cần mật khẩu. Hệ thống giao tự động Link kích hoạt ưu đãi Spotify Premium 3 tháng để bạn bấm nâng trực tiếp trên tài khoản Spotify cá nhân.",
      "• Quyền lợi 3 tháng: Nghe nhạc không quảng cáo, tải playlist nghe Offline, giữ nguyên toàn bộ danh sách bài hát yêu thích của bạn với chi phí siêu tiết kiệm (~33.000đ/tháng).",
      "• Điều kiện kích hoạt: Áp dụng cho tài khoản Spotify chưa từng kích hoạt ưu đãi dùng thử Premium trước đó (có thể dùng tài khoản mới tạo).",
      "• Chính sách bảo hành: Bảo hành link kích hoạt sống 100% trong 24 giờ kể từ khi nhận đơn (kích hoạt lên gói thành công là hoàn tất đơn).",
    ].join("\n"),
    alternativeSuppliers: [
      { supplierCode: "SHOPHXN_API", supplierProductCode: "6ab46c5a0944def028cc1a31", supplierPrice: 69000 },
    ],
  },
  {
    slug: "grok-plus-1-thang",
    title: "Tài Khoản Grok Plus xAI 1 Tháng Riêng Tư (BH 7 Ngày)",
    categorySlug: "ai-tool",
    categoryName: "Tài Khoản AI",
    price: 149000,
    originalPrice: 249000,
    type: "ACCOUNT",
    thumbnailUrl: "/images/brands/grok.svg",
    supplierCode: "XOAINON_API",
    supplierProductCode: "local_24",
    supplierPrice: 69000,
    initialStock: 117,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản Grok Plus riêng tư 100% (Email | Mật khẩu) tự động ngay sau khi thanh toán.",
      "• Quyền lợi xAI: Mở khóa truy cập Grok thế hệ mới nhất, tra cứu dữ liệu thời gian thực (DeepSearch), suy luận chuyên sâu (Think) và tạo ảnh/video AI tốc độ cao không giới hạn chặt như bản Free.",
      "• Quyền riêng tư: Sử dụng độc lập 1 người 1 tài khoản, toàn bộ lịch sử trò chuyện là riêng tư tuyệt đối.",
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
    thumbnailUrl: "/images/products/gemini-pro.svg",
    supplierCode: "KHOMMO_API",
    supplierProductCode: "3959",
    supplierPrice: 42750,
    initialStock: 145,
    description: [
      "• Hình thức nâng cấp: Không cần mật khẩu, không cần thêm thẻ thanh toán quốc tế. Thanh toán xong hệ thống cấp ngay Mã/Link Redeem kích hoạt trực tiếp vào Gmail cá nhân của bạn.",
      "• Quyền lợi 3 tháng: Mở khóa mô hình Gemini 4 Argon & Gemini 3.8 Flash trên Gemini Web, Google Antigravity, NotebookLM Plus kèm 2TB dung lượng lưu trữ Google One (Drive, Photos, Gmail).",
      "• Chia sẻ gia đình: Chủ động tạo nhóm Google Family và chia sẻ 2TB lưu trữ cho tối đa 5 Gmail người thân cùng sử dụng.",
      "• Bảo hành: Bảo hành mã kích hoạt sống 100% và lên gói thành công trong 24 giờ kể từ khi nhận đơn.",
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
    thumbnailUrl: "/images/products/canva-pro.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b094d3a6cfddfc09bdc4153",
    supplierPrice: 25000,
    initialStock: 34,
    description: [
      "• Hình thức nâng cấp: Không cần mật khẩu. Hệ thống cấp link tham gia đội nhóm Canva Pro Education kích hoạt trực tiếp trên tài khoản Canva chính chủ của bạn.",
      "• Quyền lợi 12 tháng: Mở khóa kho 100+ triệu mẫu thuyết trình, poster, hình ảnh Premium, trọn bộ AI Magic Studio (tách nền 1 chạm, xóa vật thể) và xuất file PNG trong suốt / PDF chất lượng cao.",
      "• Phù hợp sinh viên & học tập: Gói Edu tối ưu chi phí cho nhu cầu làm slide thuyết trình, thiết kế bài tập, báo cáo và ấn phẩm truyền thông suốt 1 năm.",
      "• Bảo hành (BHF): Bảo hành 1 đổi 1 trọn vẹn suốt 12 tháng sử dụng (hỗ trợ cấp lại link tham gia mới nhanh chóng nếu lớp gặp sự cố).",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "linkedin-premium-career-3-thang",
    title: "Code Kích Hoạt LinkedIn Premium Career 3 Tháng (Chính Chủ)",
    categorySlug: "hoc-tap-phan-mem",
    categoryName: "Học tập & Thiết kế",
    price: 119000,
    originalPrice: 229000,
    type: "COURSE_LINK",
    thumbnailUrl: "/images/brands/linkedin.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6b098fcbb641a6502f08d49d",
    supplierPrice: 45000,
    initialStock: 30,
    description: [
      "• Hình thức kích hoạt: Không cần cung cấp mật khẩu. Hệ thống giao tự động mã/link voucher kích hoạt gói LinkedIn Premium Career 3 tháng trực tiếp trên hồ sơ LinkedIn cá nhân của bạn.",
      "• Quyền lợi tìm việc & sự nghiệp: Xem trọn vẹn danh sách ai đã xem hồ sơ của bạn trong 90 ngày, gửi tin nhắn InMail trực tiếp tới nhà tuyển dụng, gắn huy hiệu Premium và so sánh hồ sơ với các ứng viên khác.",
      "• Tặng kèm LinkedIn Learning: Truy cập không giới hạn hơn 21.000+ khóa học kỹ năng chuyên môn (IT, Marketing, Data, Quản trị) và nhận chứng chỉ gắn trực tiếp lên CV LinkedIn.",
      "• Điều kiện & Bảo hành: Áp dụng cho tài khoản hiện không có gói Premium đang chạy. Bảo hành kích hoạt thành công trong 24 giờ kể từ khi nhận mã.",
    ].join("\n"),
    alternativeSuppliers: [],
  },
  {
    slug: "autodesk-1-app-3-nam",
    title: "Bản Quyền Autodesk 1 App 3 Năm (AutoCAD / Revit / Maya - BH 1 Năm)",
    categorySlug: "software",
    categoryName: "Phần mềm & Bản quyền",
    price: 269000,
    originalPrice: 490000,
    type: "ACCOUNT",
    thumbnailUrl: "/images/brands/autodesk.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6a7e62eafc53808c464823c3",
    supplierPrice: 125000,
    initialStock: 278,
    description: [
      "• Hình thức nhận: Cấp bản quyền Autodesk chính hãng thời hạn 3 năm cho 1 phần mềm tự chọn trong hệ sinh thái Autodesk, cài đặt và cập nhật trực tiếp từ trang chủ Autodesk.",
      "• Phần mềm hỗ trợ: Tùy chọn kích hoạt AutoCAD, Revit, 3ds Max, Maya, Civil 3D, Fusion 360 hoặc Inventor phục vụ sinh viên Kỹ thuật, Kiến trúc, Xây dựng và Cơ khí.",
      "• An toàn 100%: Dùng phần mềm gốc sạch không crack, không lỗi mất bản quyền giữa chừng khi đang làm đồ án, tương thích cả Windows và macOS.",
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
    thumbnailUrl: "/images/brands/coursera.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6af69a5c97bebbcda88cc435",
    supplierPrice: 150000,
    initialStock: 11,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản Coursera Premium thời hạn 12 tháng (Email | Mật khẩu) tự động ngay trên màn hình sau khi thanh toán.",
      "• Kho học liệu chuẩn quốc tế: Học không giới hạn hơn 7.000+ khóa học, Chuyên ngành (Specializations) và Chứng chỉ Nghề nghiệp từ Google, IBM, Meta, Stanford, Yale, Duke...",
      "• Chứng chỉ xác thực: Nhận chứng chỉ điện tử có mã xác minh chính thức để đính kèm trực tiếp vào CV xin việc và hồ sơ LinkedIn (hỗ trợ hoàn tất môn học đại học).",
      "• Bảo hành: Bảo hành đăng nhập và đầy đủ quyền lợi Coursera Premium 1 đổi 1 trong 7 ngày đầu kể từ khi nhận đơn.",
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
    thumbnailUrl: "/images/products/zoom-pro.svg",
    supplierCode: "DKEY_API",
    supplierProductCode: "6afae93fcf8ca0be16c2ec22",
    supplierPrice: 25000,
    initialStock: 7,
    description: [
      "• Hình thức nhận: Cấp sẵn tài khoản Zoom Pro bản quyền 14 ngày (Email | Mật khẩu) ngay sau khi thanh toán, tối ưu cho nhu cầu họp nhóm, thuyết trình đồ án hoặc dạy học ngắn ngày.",
      "• Tính năng mở khóa: Tạo phòng họp lên đến 100 người tham gia, thời lượng họp liên tục tới 30 giờ (không bị ngắt sau 40 phút như bản miễn phí), ghi hình Cloud & chia sẻ màn hình sắc nét.",
      "• Quy định sử dụng: Dùng ổn định trên máy tính & điện thoại, không thay đổi email gốc của tài khoản.",
      "• Bảo hành (BHF): Bảo hành 1 đổi 1 trọn vẹn suốt 14 ngày sử dụng.",
    ].join("\n"),
    alternativeSuppliers: [],
  },
];

async function main() {
  console.log("=== ADD 9 LOGICAL CURATED PRODUCTS & HEAL OUT-OF-STOCK MAPPINGS ===");

  const suppliers = await prisma.supplier.findMany({ where: { isActive: true } });
  const supByCode = new Map(suppliers.map((s) => [s.code, s]));

  // 1. Upsert 9 curated products with logical Charm Pricing & priceLock=true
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
      `✓ UPSERTED ${item.slug}: cost=${item.supplierPrice.toLocaleString("vi-VN")}đ -> retail=${item.price.toLocaleString("vi-VN")}đ (+${marginPct}% on cost, ${item.supplierCode}#${item.supplierProductCode})`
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

  // 3. Heal Meitu VIP 7 Ngày from OOS XoaiNon -> DKEY_API#6ad7fd01cf74fcbdf58a4f89 (cost 29k -> retail 49k, matches Photoroom 7D 49k & Meitu 1M 119k)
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
