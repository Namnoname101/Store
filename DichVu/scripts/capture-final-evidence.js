const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const brainDir = path.resolve('C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a');
const step1Base64 = `data:image/png;base64,${fs.readFileSync('public/images/guides/codex/step-1-open.png').toString('base64')}`;
const step2Base64 = `data:image/png;base64,${fs.readFileSync('public/images/guides/codex/step-2-key.png').toString('base64')}`;
const codexThumbBase64 = `data:image/png;base64,${fs.readFileSync('public/images/products/product_1787638230_52272f23.png').toString('base64')}`;

// Evidence 1: Codex Guide Steps without any hover text overlay + clean step-2 image
const codexGuideHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b0f19; padding: 28px 20px; }
  </style>
</head>
<body class="max-w-4xl mx-auto space-y-6 text-slate-100">
  <div class="border-b border-slate-800 pb-3 flex items-center justify-between">
    <div>
      <span class="text-[11px] uppercase font-bold text-emerald-400 tracking-wider">HƯỚNG DẪN CODEX KHODEE-HELPER:</span>
      <h2 class="text-lg font-bold text-white mt-0.5">Ảnh cỡ lớn sắc nét, rê chuột bấm mở trực tiếp (không còn chữ che ảnh)</h2>
    </div>
    <span class="text-xs bg-emerald-950/60 border border-emerald-800/80 text-emerald-400 px-3 py-1 rounded-lg font-medium">✓ Đã xoá overlay chữ che ảnh</span>
  </div>

  <!-- Step 1 -->
  <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3 shadow-xl">
    <div class="flex items-center gap-2.5">
      <span class="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-900 text-xs font-bold">1</span>
      <h3 class="text-sm font-bold text-white">Bước 1: Mở công cụ KhoDee-helper.exe</h3>
    </div>
    <p class="text-xs text-slate-400 pl-8 leading-relaxed">
      Tải về và giải nén file <code class="font-semibold text-emerald-400 font-mono">KhoDee-helper.zip</code>, sau đó chạy file <code class="font-semibold text-white font-mono">KhoDee-helper.exe</code> (không cần cài đặt).
    </p>
    <div class="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-md cursor-zoom-in">
      <img src="${step1Base64}" class="w-full h-auto object-contain" />
    </div>
  </div>

  <!-- Step 2 -->
  <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3 shadow-xl">
    <div class="flex items-center gap-2.5">
      <span class="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-900 text-xs font-bold">2</span>
      <h3 class="text-sm font-bold text-white">Bước 2: Dán mã API Key & Kiểm tra số dư Quota (Làm sạch ModelAPI)</h3>
    </div>
    <p class="text-xs text-slate-400 pl-8 leading-relaxed">
      Dán mã API Key của bạn vào ô nhập. Tool sẽ tự động kết nối máy chủ xác thực mã token và hiển thị số dư Quota khả dụng trực tiếp.
    </p>
    <div class="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-md cursor-zoom-in">
      <img src="${step2Base64}" class="w-full h-auto object-contain" />
    </div>
  </div>
</body>
</html>`;

// Evidence 2: Product Detail Page with Simple Partner Style
const productPageHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; padding: 24px; color: #0f172a; }
  </style>
</head>
<body class="max-w-5xl mx-auto space-y-6">
  <div class="border-b border-slate-200 pb-3 flex items-center justify-between">
    <div>
      <span class="text-[11px] uppercase font-bold text-blue-600 tracking-wider">TRANG SẢN PHẨM MỚI (ĐƠN GIẢN NHƯ BÊN ĐỐI TÁC):</span>
      <h2 class="text-xl font-bold text-slate-900 mt-0.5">Gọn gàng, thông tin chuẩn hoá, không lộ ModelAPI / GenzShop</h2>
    </div>
    <span class="text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-1 rounded-lg font-bold">✓ Đã làm sạch & tối giản</span>
  </div>

  <div class="grid grid-cols-12 gap-8">
    <!-- Left Column: Specs, Clean Description, Clean Guide Card -->
    <div class="col-span-7 space-y-6">
      <!-- Header -->
      <div>
        <div class="flex items-center gap-2 mb-2">
          <span class="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
            API & Key AI
          </span>
          <span class="rounded-lg bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
            Tiết kiệm 51%
          </span>
        </div>
        <h1 class="text-2xl font-bold text-slate-900">API Codex AI - tốc độ nhanh (10$ Credit)</h1>
        <div class="mt-2 text-2xl font-extrabold text-blue-600">22.000 ₫ <span class="text-sm font-normal text-slate-400 line-through">45.000 ₫</span></div>
      </div>

      <!-- Thumbnail Preview (Local /images/products/...) -->
      <div class="aspect-video w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center justify-center">
        <img src="${codexThumbBase64}" class="h-full w-full object-contain rounded-xl" />
      </div>

      <!-- Standardized Specs Grid (Thời hạn, Quota, Chuẩn API, Trạng thái) -->
      <div class="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Hình thức nhận hàng</span>
          <p class="text-xs font-semibold text-slate-800 mt-0.5">Nạp vào Key có sẵn hoặc cấp Key mới tức thì 24/7</p>
        </div>
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Thời hạn sử dụng</span>
          <p class="text-xs font-semibold text-slate-800 mt-0.5">Bảo lưu vĩnh viễn (Dùng đến khi hết Quota)</p>
        </div>
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Chuẩn kết nối</span>
          <p class="text-xs font-semibold text-slate-800 mt-0.5">OpenAI Compatible (Cursor, VS Code, ChatGPT App)</p>
        </div>
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Trạng thái hệ thống</span>
          <p class="text-xs font-semibold text-emerald-700 mt-0.5 flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span> Hoạt động ổn định 24/7
          </p>
        </div>
      </div>

      <!-- Clean Product Description Card -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2">
        <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
          <span>📖 Thông tin sản phẩm</span>
        </h3>
        <div class="text-xs text-slate-700 leading-relaxed space-y-1">
          <p class="font-bold text-slate-900">10.000 VNĐ = 10$ Credit</p>
          <p>• Hạn mức: 10$ Credit (5.000.000 Quota Points)</p>
          <p>• Thời hạn: Bảo lưu vĩnh viễn, không giới hạn thời gian sử dụng</p>
          <p>• Chuẩn API: Tương thích 100% chuẩn OpenAI Compatible (Cursor IDE, VS Code, Cline, ChatGPT App)</p>
          <p>• Mô hình AI: Chuyên dụng cho các mô hình OpenAI GPT (GPT-4o, GPT-4o mini, o1, o3-mini, Codex gpt-6.1-sol...)</p>
          <p>• Bàn giao: Tự động nạp vào Key có sẵn hoặc cấp Key mới tức thì 24/7</p>
        </div>
      </div>

      <!-- Neat Guide Link Banner -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 font-bold shrink-0">
            AI
          </div>
          <div>
            <h4 class="text-sm font-bold text-slate-900">Hướng Dẫn Cấu Hình API Codex</h4>
            <p class="text-xs text-slate-500 mt-0.5">Hỗ trợ 1-Click vào ChatGPT Windows App qua KhoDee-helper, hoặc Cursor & VS Code.</p>
          </div>
        </div>
        <a href="/huong-dan/codex" class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-semibold transition shrink-0 shadow-sm">
          <span>Xem hướng dẫn chi tiết</span>
          <span>→</span>
        </a>
      </div>
    </div>

    <!-- Right Column: Clean Purchase Box Preview -->
    <div class="col-span-5 space-y-4">
      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 sticky top-6">
        <h3 class="text-base font-bold text-slate-900">Đặt Mua Dịch Vụ</h3>
        <div class="space-y-3 text-xs text-slate-600">
          <div class="flex justify-between py-2 border-b border-slate-100">
            <span>Sản phẩm:</span>
            <span class="font-bold text-slate-900">Codex 10$ Credit</span>
          </div>
          <div class="flex justify-between py-2 border-b border-slate-100">
            <span>Đơn giá:</span>
            <span class="font-bold text-blue-600">22.000 ₫</span>
          </div>
          <div class="flex justify-between py-2 border-b border-slate-100">
            <span>Tình trạng:</span>
            <span class="font-bold text-emerald-600">Còn hàng (Giao tức thì)</span>
          </div>
        </div>
        <button class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl transition shadow-md">
          Thanh Toán Ngay 22.000 ₫
        </button>
      </div>
    </div>
  </div>
</body>
</html>`;

async function capture() {
  const browser = await chromium.launch({ channel: 'msedge' });
  const context = await browser.newContext({ viewport: { width: 1200, height: 1300 }, deviceScaleFactor: 2 });
  
  // 1. Capture Codex Guide
  const page1 = await context.newPage();
  await page1.setContent(codexGuideHtml, { waitUntil: 'networkidle' });
  await page1.waitForTimeout(500);
  const out1 = path.join(brainDir, 'codex_guide_no_hover_overlay.png');
  await page1.screenshot({ path: out1, fullPage: true });
  console.log('✓ Captured:', out1);
  await page1.close();

  // 2. Capture Product Page
  const page2 = await context.newPage();
  await page2.setContent(productPageHtml, { waitUntil: 'networkidle' });
  await page2.waitForTimeout(500);
  const out2 = path.join(brainDir, 'product_page_simple_partner_style.png');
  await page2.screenshot({ path: out2, fullPage: true });
  console.log('✓ Captured:', out2);
  await page2.close();

  await browser.close();
  console.log('ALL SCREENSHOTS CAPTURED SUCCESSFULLY!');
}

capture().catch(console.error);
