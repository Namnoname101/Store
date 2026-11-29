/**
 * Sync Caidat Locket DNS Supplier (CAIDAT_LOCKET_API) & Option 1 Locket Gold Pricing (29k / 59k)
 * and completely remove deprecated HHPREMIUM supplier & discontinued tiers.
 *
 * Usage:
 *   node scripts/sync-caidat-locket.js         (sync local DB)
 *   node scripts/sync-caidat-locket.js --fly   (sync local DB + Fly.io production)
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const CAIDAT_API_KEY =
  process.env.CAIDAT_LOCKET_API_KEY ||
  "lkg_live_c600552f2c75ef96221b96a5a8c95d230eb24094";

function buildRunner(apiKey) {
  return `
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const BASE_URL = "https://caidat.xyz/api/v1";
const API_KEY = ${JSON.stringify(apiKey)};

const DISCONTINUED_LOCKET_SLUGS = [
  "locket-gold-trial-3-ngay",
  "locket-gold-1-thang",
  "locket-gold-3-thang",
  "locket-gold-6-thang",
];

const LOCKET_PRODUCTS = [
  {
    supplierCode: "year",
    slug: "locket-gold-1-nam",
    title: "Locket Gold 1 Năm (iOS DNS) - Full Tính Năng, Quay 60s & Photobooth",
    price: 29000,
    originalPrice: 59000,
    fallbackCost: 10000,
    description: [
      "• Hình thức kích hoạt: Cấp quyền Locket Gold theo Username trên server và giao tự động link cài hồ sơ DNS (.mobileconfig) cho iOS 24/7 — không cần mật khẩu, không cài app thứ 3, không đụng iCloud.",
      "• Thời hạn: 1 Năm (365 ngày) sử dụng trọn bộ chức năng.",
      "• Trọn bộ tính năng đầy đủ: Locket Gold (không huy hiệu), không quảng cáo; Chụp Photobooth + ghép nền Thứ 2 → Chủ Nhật & khung ngày lễ; Quay video 60s, đăng video 10s / 6MB từ thư viện có Mic + âm thanh; Ghi chú AI, Caption theo giờ / Gen Z, ghim Note riêng từng nick sang Locket; Filter AI kích hoạt sẵn tự động (cài DNS xong dùng ngay, không cần tự tạo key Cloudflare).",
      "• Yêu cầu bắt buộc trên iOS (KHÔNG hỗ trợ Android): Gỡ sạch mọi DNS cũ/khác trên máy trước khi cài, bật đủ tin cậy Locket Private CA trong Cài đặt và KHÔNG BẬT VPN (bật VPN sẽ mất Gold và không chạy được AI). Nếu mới cài chưa thấy tính năng: tắt hẳn app Locket mở lại, hoặc Đăng xuất → Đăng nhập lại kết hợp bật/tắt Chế độ máy bay.",
      "• Chính sách gói (KBH): Không áp dụng bảo hành do mức phí siêu rẻ chỉ phục vụ duy trì hệ thống & nâng cấp tính năng mới lâu dài.",
    ].join("\\n"),
  },
  {
    supplierCode: "vv",
    slug: "locket-gold-vinh-vien",
    title: "Locket Gold Vĩnh Viễn (iOS DNS) - Full Tính Năng, Quay 60s & Photobooth",
    price: 59000,
    originalPrice: 119000,
    fallbackCost: 30000,
    description: [
      "• Hình thức kích hoạt: Cấp quyền Locket Gold theo Username trên server và giao tự động link cài hồ sơ DNS (.mobileconfig) cho iOS 24/7 — không cần mật khẩu, không cài app thứ 3, không đụng iCloud.",
      "• Thời hạn: Gói Vĩnh Viễn (cấp quyền dài hạn trên server, mua 1 lần không cần gia hạn hàng năm).",
      "• Trọn bộ tính năng đầy đủ: Locket Gold (không huy hiệu), không quảng cáo; Chụp Photobooth + ghép nền Thứ 2 → Chủ Nhật & khung ngày lễ; Quay video 60s, đăng video 10s / 6MB từ thư viện có Mic + âm thanh; Ghi chú AI, Caption theo giờ / Gen Z, ghim Note riêng từng nick sang Locket; Filter AI kích hoạt sẵn tự động (cài DNS xong dùng ngay, không cần tự tạo key Cloudflare).",
      "• Yêu cầu bắt buộc trên iOS (KHÔNG hỗ trợ Android): Gỡ sạch mọi DNS cũ/khác trên máy trước khi cài, bật đủ tin cậy Locket Private CA trong Cài đặt và KHÔNG BẬT VPN (bật VPN sẽ mất Gold và không chạy được AI). Nếu mới cài chưa thấy tính năng: tắt hẳn app Locket mở lại, hoặc Đăng xuất → Đăng nhập lại kết hợp bật/tắt Chế độ máy bay.",
      "• Chính sách gói (KBH): Không áp dụng bảo hành do mức phí siêu rẻ chỉ phục vụ duy trì hệ thống & nâng cấp tính năng mới lâu dài.",
    ].join("\\n"),
  },
];

async function fetchLivePlans() {
  const headers = { Authorization: "Bearer " + API_KEY, Accept: "application/json" };
  let balance = 0;
  const planMap = new Map();
  try {
    const [meRes, plansRes] = await Promise.all([
      fetch(BASE_URL + "/me", { headers }),
      fetch(BASE_URL + "/plans", { headers }),
    ]);
    if (meRes.ok) {
      const me = await meRes.json();
      if (me && me.ok && typeof me.balance === "number") {
        balance = Math.round(me.balance);
      }
    }
    if (plansRes.ok) {
      const plansJson = await plansRes.json();
      if (plansJson && plansJson.ok && Array.isArray(plansJson.plans)) {
        for (const p of plansJson.plans) {
          planMap.set(String(p.id), {
            price: Math.round(Number(p.amount || 0)),
            name: String(p.name || ""),
            stock: p.id === "vv" && plansJson.lifetime_available === false ? 0 : 999999,
          });
        }
      }
    }
  } catch (err) {
    console.warn("[WARN] Could not reach caidat.xyz live API, using fallback costs:", err.message);
  }
  return { balance, planMap };
}

async function run(label) {
  console.log("=== [" + label + "] SYNCING CAIDAT LOCKET DNS & REMOVING HHPREMIUM ===");

  const { balance, planMap } = await fetchLivePlans();

  // 1. Ensure category "software" exists
  const category = await prisma.category.upsert({
    where: { slug: "software" },
    update: {},
    create: {
      name: "Phần mềm & Bản quyền",
      slug: "software",
      description: "Tài khoản & Bản quyền phần mềm chính hãng giao tự động",
    },
  });

  // 2. Upsert CAIDAT_LOCKET supplier
  const supplier = await prisma.supplier.upsert({
    where: { code: "CAIDAT_LOCKET" },
    update: {
      name: "Locket Gold iOS DNS (caidat.xyz API v1)",
      type: "CAIDAT_LOCKET_API",
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      currentBalance: balance,
      isActive: true,
    },
    create: {
      name: "Locket Gold iOS DNS (caidat.xyz API v1)",
      code: "CAIDAT_LOCKET",
      type: "CAIDAT_LOCKET_API",
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      currentBalance: balance,
      isActive: true,
    },
  });
  console.log("[" + label + "] Supplier ready:", supplier.code, "| Balance:", balance + "đ");

  // 3. Upsert the 2 active Locket Gold tiers (Option 1: 29k / 59k)
  const now = new Date();
  for (const spec of LOCKET_PRODUCTS) {
    const live = planMap.get(spec.supplierCode);
    const supplierPrice = live && live.price > 0 ? live.price : spec.fallbackCost;
    const supplierStock = live ? live.stock : 999999;
    const markupValue = spec.price - supplierPrice;

    const product = await prisma.product.upsert({
      where: { slug: spec.slug },
      update: {
        title: spec.title,
        description: spec.description,
        price: spec.price,
        originalPrice: spec.originalPrice,
        type: "ACCOUNT",
        fulfillmentType: "API_DROPSHIP",
        thumbnailUrl: "/images/products/locket-gold.svg",
        categoryId: category.id,
        isActive: true,
        minQuantity: 1,
        maxQuantity: 1,
      },
      create: {
        title: spec.title,
        slug: spec.slug,
        description: spec.description,
        price: spec.price,
        originalPrice: spec.originalPrice,
        type: "ACCOUNT",
        fulfillmentType: "API_DROPSHIP",
        thumbnailUrl: "/images/products/locket-gold.svg",
        categoryId: category.id,
        isActive: true,
        minQuantity: 1,
        maxQuantity: 1,
      },
    });

    await prisma.supplierProductMapping.upsert({
      where: { productId: product.id },
      update: {
        supplierId: supplier.id,
        supplierProductCode: spec.supplierCode,
        supplierPrice,
        supplierStock,
        markupType: "FIXED_AMOUNT",
        markupValue,
        isAutoSync: true,
        lastSyncAt: now,
        customConfig: JSON.stringify({
          source: BASE_URL,
          planId: spec.supplierCode,
          requiresLocketUsername: true,
          platform: "iOS_ONLY",
          warrantyPolicy: "KBH (Không bảo hành)",
        }),
      },
      create: {
        productId: product.id,
        supplierId: supplier.id,
        supplierProductCode: spec.supplierCode,
        supplierPrice,
        supplierStock,
        markupType: "FIXED_AMOUNT",
        markupValue,
        isAutoSync: true,
        lastSyncAt: now,
        customConfig: JSON.stringify({
          source: BASE_URL,
          planId: spec.supplierCode,
          requiresLocketUsername: true,
          platform: "iOS_ONLY",
          warrantyPolicy: "KBH (Không bảo hành)",
        }),
      },
    });

    console.log(
      "[" + label + "] ✓ " + spec.slug + " [plan=" + spec.supplierCode + "] | Cost=" + supplierPrice + "đ | Retail=" + spec.price + "đ | Markup=+" + markupValue + "đ"
    );
  }

  // 4. Remove discontinued HHPREMIUM Locket tiers
  for (const slug of DISCONTINUED_LOCKET_SLUGS) {
    const prod = await prisma.product.findUnique({
      where: { slug },
      include: { _count: { select: { orderItems: true, items: true } } },
    });
    if (!prod) continue;

    await prisma.supplierProductMapping.deleteMany({ where: { productId: prod.id } });
    if (prod._count.orderItems === 0 && prod._count.items === 0) {
      await prisma.product.delete({ where: { id: prod.id } });
      console.log("[" + label + "] ✗ Deleted discontinued product:", slug);
    } else {
      await prisma.product.update({ where: { id: prod.id }, data: { isActive: false } });
      console.log("[" + label + "] ✗ Deactivated product with existing history:", slug);
    }
  }

  // 5. Completely remove HHPREMIUM supplier
  const hhSuppliers = await prisma.supplier.findMany({
    where: {
      OR: [
        { code: "HHPREMIUM" },
        { type: "HHPREMIUM_API" },
      ],
    },
  });
  for (const hh of hhSuppliers) {
    await prisma.supplierProductMapping.deleteMany({ where: { supplierId: hh.id } });
    await prisma.supplier.delete({ where: { id: hh.id } });
    console.log("[" + label + "] ✗ Deleted supplier:", hh.code, "(" + hh.id + ")");
  }

  console.log("=== [" + label + "] DONE ===");
  await prisma.$disconnect();
}

run(process.env.SYNC_LABEL || "LOCAL").catch((e) => {
  console.error(e);
  process.exit(1);
});
`;
}

async function main() {
  const code = buildRunner(CAIDAT_API_KEY);
  const tmp = path.join(__dirname, ".tmp-caidat-sync.js");
  fs.writeFileSync(tmp, code, "utf8");
  const localRes = spawnSync("node", [tmp], { stdio: "inherit", encoding: "utf8" });
  fs.unlinkSync(tmp);
  if (localRes.status !== 0) throw new Error("Local sync failed");

  if (process.argv.includes("--fly")) {
    console.log("\n>>> Pushing Caidat Locket sync & HHPREMIUM removal to Fly.io...");
    const env = fs.readFileSync(path.resolve(__dirname, "../.env"), "utf8");
    const token = env.match(/^\s*FLY_API_TOKEN\s*=\s*['"]?(.*?)['"]?\s*$/m)?.[1]?.trim();
    if (!token) throw new Error("Missing FLY_API_TOKEN in .env");

    const flyCode = code.replace('process.env.SYNC_LABEL || "LOCAL"', '"FLY_PROD"');
    const b64 = Buffer.from(flyCode).toString("base64");
    const cmd = `node -e "eval(Buffer.from('${b64}','base64').toString())"`;
    const res = spawnSync("fly.exe", ["ssh", "console", "-a", "daitruongstore", "-C", cmd], {
      cwd: path.resolve(__dirname, ".."),
      env: { ...process.env, FLY_API_TOKEN: token, FLY_ACCESS_TOKEN: token },
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    });
    console.log(res.stdout);
    if (res.stderr) console.error(res.stderr);
    if (res.status !== 0) throw new Error("Fly.io sync failed with status " + res.status);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
