const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const fullStepArtifact = path.resolve('C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/codex_large_steps_evidence.png');

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; padding: 40px 20px; }
  </style>
</head>
<body class="max-w-5xl mx-auto space-y-6 text-slate-100">
  <div class="border-b border-slate-700 pb-4 flex items-center justify-between">
    <div>
      <span class="text-xs uppercase font-bold text-emerald-400 tracking-wider">BƯỚC HƯỚNG DẪN KÍCH HOẠT MỚI:</span>
      <h2 class="text-xl font-bold text-white mt-1">Ảnh phóng to toàn chiều rộng (Full Width & Lightbox Zoom)</h2>
      <p class="text-xs text-slate-400">Hình ảnh hiển thị cỡ lớn rõ nét mọi chi tiết nút bấm và giao diện tool</p>
    </div>
    <span class="text-xs bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg text-slate-300">Độ phân giải gốc: 1720 x 980</span>
  </div>

  <!-- Step 1 Large -->
  <div class="rounded-2xl border border-slate-700 bg-slate-900 p-6 space-y-4 shadow-xl">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <span class="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-slate-950 text-xs font-bold">1</span>
        <h3 class="text-base font-bold text-white">Bước 1: Mở công cụ KhoDee-helper.exe</h3>
      </div>
      <span class="text-xs text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-700">🔍 Bấm vào ảnh để xem kích thước đầy đủ (1720x980)</span>
    </div>
    <p class="text-xs sm:text-sm text-slate-300 pl-10 leading-relaxed">
      Tải về và giải nén file <code class="font-semibold text-emerald-400 font-mono">KhoDee-helper.zip</code>, sau đó chạy file <code class="font-semibold text-white font-mono">KhoDee-helper.exe</code> (không cần cài đặt).
    </p>
    <div class="overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-2xl">
      <img src="file://${path.resolve('public/images/guides/codex/step-1-open.png').replace(/\\/g, '/')}" class="w-full h-auto object-contain" />
    </div>
  </div>

  <!-- Step 2 Large -->
  <div class="rounded-2xl border border-slate-700 bg-slate-900 p-6 space-y-4 shadow-xl">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <span class="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-slate-950 text-xs font-bold">2</span>
        <h3 class="text-base font-bold text-white">Bước 2: Dán mã API Key & Kiểm tra số dư Quota</h3>
      </div>
      <span class="text-xs text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-700">🔍 Bấm vào ảnh để xem kích thước đầy đủ (1720x980)</span>
    </div>
    <p class="text-xs sm:text-sm text-slate-300 pl-10 leading-relaxed">
      Dán mã API Key của bạn vào ô nhập. Tool sẽ tự động kết nối máy chủ xác thực mã token và hiển thị số dư Quota khả dụng trực tiếp.
    </p>
    <div class="overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-2xl">
      <img src="file://${path.resolve('public/images/guides/codex/step-2-key.png').replace(/\\/g, '/')}" class="w-full h-auto object-contain" />
    </div>
  </div>
</body>
</html>`;

const tempFile = path.resolve('scripts/temp_large_steps.html');
fs.writeFileSync(tempFile, html, 'utf8');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 1600 } });
  await page.goto('file://' + tempFile.replace(/\\/g, '/'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: fullStepArtifact, fullPage: true });
  await browser.close();
  console.log('Saved large steps evidence to:', fullStepArtifact);
})();
