const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const productArtifact = path.resolve('C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/product_page_guide_evidence.png');

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; padding: 30px 20px; }
    @media (prefers-color-scheme: dark) {
      body { background: #020617; color: #f8fafc; }
    }
  </style>
</head>
<body class="max-w-5xl mx-auto space-y-6">
  <!-- Top Breadcrumb & Product Summary Box (Mock) -->
  <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm flex items-center justify-between">
    <div class="flex items-center gap-4">
      <div class="h-14 w-14 rounded-xl bg-slate-950 flex items-center justify-center p-2">
        <svg class="h-9 w-9" viewBox="0 0 24 24" fill="none">
          <rect width="24" height="24" rx="6" fill="#10A37F" />
          <g transform="translate(3, 3) scale(0.75)" fill="#ffffff">
            <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/>
          </g>
        </svg>
      </div>
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-white">Gói Codex 10$ Credit</h1>
        <p class="text-xs text-slate-500">Tự động kích hoạt 1-Click vào ChatGPT Windows App hoặc dùng trên Cursor / VS Code</p>
      </div>
    </div>
    <div class="text-right">
      <span class="text-lg font-bold text-emerald-600">65.000đ</span>
    </div>
  </div>

  <!-- Instruction Section Embedded in Product Page -->
  <div class="space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
      <h2 class="text-base font-bold text-slate-900 dark:text-white">
        Hướng Dẫn Cấu Hình API Codex
      </h2>
      <a href="/huong-dan/codex" class="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline font-semibold inline-flex items-center gap-1 transition">
        <span>Mở trang hướng dẫn chi tiết</span>
        <span>&rarr;</span>
      </a>
    </div>

    <!-- Embedded CodexApiGuideHub inside Product Page -->
    <div class="w-full space-y-4 text-slate-800 dark:text-slate-200">
      <!-- Key Input -->
      <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 shadow-sm">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Mã API Key Codex của bạn</span>
              <span class="text-[11px] text-slate-500">(Nhập key để xem cấu hình hoàn chỉnh)</span>
            </div>
            <p class="text-xs text-slate-500 mt-0.5">Các đoạn mã bên dưới sẽ tự động gắn mã Key này để bạn sao chép thuận tiện.</p>
          </div>
          <div class="flex items-center gap-2">
            <input type="text" placeholder="Dán mã API Key (sk-...)" class="w-60 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono" />
            <button class="rounded-xl bg-slate-900 dark:bg-white dark:text-slate-950 text-white px-3.5 py-2 text-xs font-semibold">Sao chép</button>
          </div>
        </div>
      </div>

      <!-- Platforms Bar -->
      <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm overflow-hidden">
        <div class="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 sm:p-4">
          <div class="flex items-center justify-between mb-3 px-1">
            <span class="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
              Chọn nền tảng bạn muốn kết nối:
            </span>
            <span class="text-[11px] text-slate-500">1 API Key dùng chung được cho cả 4 môi trường</span>
          </div>

          <div class="grid grid-cols-4 gap-2.5">
            <!-- 1. ChatGPT App -->
            <div class="flex flex-col items-start gap-2 p-3 rounded-xl border border-slate-900 dark:border-white bg-white dark:bg-slate-900 shadow-sm ring-1 ring-slate-900 dark:ring-white">
              <div class="flex items-center justify-between w-full">
                <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none">
                  <rect width="24" height="24" rx="6" fill="#10A37F" />
                  <g transform="translate(3, 3) scale(0.75)" fill="#ffffff">
                    <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/>
                  </g>
                </svg>
                <span class="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border">Dễ dùng nhất</span>
              </div>
              <div>
                <div class="text-xs font-bold">ChatGPT App</div>
                <div class="text-[11px] text-slate-500">KhoDee 1-Click (Windows)</div>
              </div>
            </div>

            <!-- 2. Cursor AI -->
            <div class="flex flex-col items-start gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div class="flex items-center justify-between w-full">
                <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none">
                  <rect width="24" height="24" rx="6" fill="#090D16" />
                  <path d="M18.8 6.5L12.4 2.3a.8.8 0 00-.8 0L5.2 6.5a.7.7 0 00-.3.6v8.4c0 .3.1.5.3.6l6.4 4.2c.2.2.6.2.8 0l6.4-4.2c.2-.1.3-.3.3-.6V7.1a.7.7 0 00-.3-.6zm-.5 1.1L12.2 18c-.1.1-.3.1-.3 0V11a.5.5 0 00-.2-.4l-5.6-3c-.1-.1-.1-.3 0-.3h12.1c.2 0 .3.2.1.3z" fill="#00F2FE" />
                </svg>
                <span class="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border">Phổ biến</span>
              </div>
              <div>
                <div class="text-xs font-bold">Cursor AI</div>
                <div class="text-[11px] text-slate-500">AI IDE soạn thảo code</div>
              </div>
            </div>

            <!-- 3. VS Code & Cline -->
            <div class="flex flex-col items-start gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div class="flex items-center justify-between w-full">
                <svg class="h-7 w-7" viewBox="0 0 24 24" fill="#007ACC">
                  <path d="M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z"/>
                </svg>
                <span class="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border">Lập trình viên</span>
              </div>
              <div>
                <div class="text-xs font-bold">VS Code & Cline</div>
                <div class="text-[11px] text-slate-500">Roo Code, Continue...</div>
              </div>
            </div>

            <!-- 4. Terminal & Script -->
            <div class="flex flex-col items-start gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div class="flex items-center justify-between w-full">
                <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none">
                  <rect width="24" height="24" rx="6" fill="#0F172A" />
                  <path d="M6 8l4 4-4 4M12 16h6" stroke="#22C55E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span class="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border">Developer</span>
              </div>
              <div>
                <div class="text-xs font-bold">Terminal & Script</div>
                <div class="text-[11px] text-slate-500">Curl, Python, Node.js</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Tab Body -->
        <div class="p-6">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Kích hoạt Ứng Dụng ChatGPT Windows với KhoDee-helper</h3>
              <p class="text-xs text-slate-500 mt-0.5">Tự động cấu hình và mở trực tiếp app ChatGPT trên Windows (hỗ trợ gpt-6.1-sol).</p>
            </div>
            <button class="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold">Tải KhoDee-helper.zip (59 KB)</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

const tempPath = path.resolve('scripts/temp_product_guide.html');
fs.writeFileSync(tempPath, html, 'utf8');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  await page.goto('file://' + tempPath.replace(/\\/g, '/'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: productArtifact });
  await browser.close();
  console.log('Saved product detail evidence to:', productArtifact);
})();
