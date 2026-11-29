const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const tabsArtifact = path.resolve('C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/codex_platform_tabs_evidence.png');
const fullArtifact = path.resolve('C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/updated_codex_guide.png');

const tabsHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; padding: 40px 20px; }
  </style>
</head>
<body class="flex flex-col items-center justify-center min-h-screen">
  <div class="w-full max-w-5xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
    <div class="flex items-center justify-between mb-4">
      <span class="text-xs font-bold text-slate-300 uppercase tracking-wider">
        CHỌN NỀN TẢNG BẠN MUỐN KẾT NỐI (LOGO THẬT CẬP NHẬT - CODEX):
      </span>
      <span class="text-xs text-slate-400">
        1 API Key dùng chung cho cả 4 môi trường
      </span>
    </div>

    <div class="grid grid-cols-4 gap-3">
      <!-- 1. ChatGPT App (OpenAI Official Logo) -->
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-emerald-500/50 bg-slate-800/80 shadow-md ring-1 ring-emerald-500/30">
        <div class="flex items-center justify-between w-full">
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none">
            <rect width="24" height="24" rx="6" fill="#10A37F" />
            <g transform="translate(3, 3) scale(0.75)" fill="#ffffff">
              <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/>
            </g>
          </svg>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">Dễ dùng nhất</span>
        </div>
        <div>
          <div class="text-xs font-bold text-white">ChatGPT App</div>
          <div class="text-[11px] text-slate-400 mt-0.5">KhoDee 1-Click (Windows)</div>
        </div>
      </div>

      <!-- 2. Cursor AI -->
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-slate-700 bg-slate-800/80 shadow-md">
        <div class="flex items-center justify-between w-full">
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none">
            <rect width="24" height="24" rx="6" fill="#090D16" />
            <path d="M18.8 6.5L12.4 2.3a.8.8 0 00-.8 0L5.2 6.5a.7.7 0 00-.3.6v8.4c0 .3.1.5.3.6l6.4 4.2c.2.2.6.2.8 0l6.4-4.2c.2-.1.3-.3.3-.6V7.1a.7.7 0 00-.3-.6zm-.5 1.1L12.2 18c-.1.1-.3.1-.3 0V11a.5.5 0 00-.2-.4l-5.6-3c-.1-.1-.1-.3 0-.3h12.1c.2 0 .3.2.1.3z" fill="#00F2FE" />
          </svg>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">Phổ biến</span>
        </div>
        <div>
          <div class="text-xs font-bold text-white">Cursor AI</div>
          <div class="text-[11px] text-slate-400 mt-0.5">AI IDE soạn thảo code</div>
        </div>
      </div>

      <!-- 3. VS Code Official -->
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-slate-700 bg-slate-800/80 shadow-md">
        <div class="flex items-center justify-between w-full">
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="#007ACC">
            <path d="M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z"/>
          </svg>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">Lập trình viên</span>
        </div>
        <div>
          <div class="text-xs font-bold text-white">VS Code & Cline</div>
          <div class="text-[11px] text-slate-400 mt-0.5">Roo Code, Continue...</div>
        </div>
      </div>

      <!-- 4. Terminal & Script -->
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-slate-700 bg-slate-800/80 shadow-md">
        <div class="flex items-center justify-between w-full">
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none">
            <rect width="24" height="24" rx="6" fill="#0F172A" />
            <path d="M6 8l4 4-4 4M12 16h6" stroke="#22C55E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">Developer</span>
        </div>
        <div>
          <div class="text-xs font-bold text-white">Terminal & Script</div>
          <div class="text-[11px] text-slate-400 mt-0.5">Curl, Python, Node.js</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

const fullHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #ffffff; padding: 40px 20px; }
    @media (prefers-color-scheme: dark) {
      body { background: #020617; color: #f8fafc; }
    }
  </style>
</head>
<body class="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
  <!-- Hero -->
  <div class="text-center space-y-3">
    <div class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 px-3.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300">
      <span>Tài liệu kỹ thuật chính thức</span>
    </div>
    <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
      Hướng Dẫn Kích Hoạt & Sử Dụng <span class="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600">API Codex</span>
    </h1>
    <p class="max-w-2xl mx-auto text-xs sm:text-sm text-slate-600 dark:text-slate-400">
      Tài liệu kích hoạt tự động vào <strong>Ứng dụng ChatGPT (Desktop Windows)</strong> qua KhoDee-helper và cấu hình <strong>Cursor AI</strong>, <strong>VS Code Cline</strong> qua Gateway OpenAI Compatible.
    </p>
    <div>
      <a href="/huong-dan/api-claude" class="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white underline">
        Đang tìm hướng dẫn API Claude & Claude Code CLI? Bấm vào đây &rarr;
      </a>
    </div>
  </div>

  <!-- Key Input Bar -->
  <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 shadow-sm">
    <div class="flex items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Mã API Key Codex của bạn</span>
          <span class="text-[11px] text-slate-500">(Nhập key để xem cấu hình hoàn chỉnh)</span>
        </div>
        <p class="text-xs text-slate-500 mt-0.5">Các đoạn mã bên dưới sẽ tự động gắn mã Key này để bạn sao chép thuận tiện.</p>
      </div>
      <div class="flex items-center gap-2">
        <input type="text" placeholder="Dán mã API Key (sk-...)" class="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono w-60" />
        <button class="rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 text-white px-3.5 py-2 text-xs font-semibold">Sao chép</button>
      </div>
    </div>
  </div>

  <!-- Platform Selector & Active Tab -->
  <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm overflow-hidden">
    <div class="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4">
      <div class="flex items-center justify-between mb-3">
        <span class="text-xs font-bold uppercase tracking-wide">Chọn nền tảng bạn muốn kết nối:</span>
        <span class="text-xs text-slate-500">1 API Key dùng chung cho cả 4 môi trường</span>
      </div>

      <div class="grid grid-cols-4 gap-2.5">
        <!-- 1. ChatGPT -->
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

        <!-- 2. Cursor -->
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

        <!-- 3. VS Code -->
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

        <!-- 4. Terminal -->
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

    <!-- Active Content Header -->
    <div class="p-6">
      <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 class="text-base sm:text-lg font-bold">Kích hoạt Ứng Dụng ChatGPT Windows với KhoDee-helper</h3>
          <p class="text-xs text-slate-500 mt-1">Công cụ 1-Click tự động cấu hình và mở trực tiếp ứng dụng ChatGPT trên Windows (hỗ trợ gpt-6.1-sol).</p>
        </div>
        <div class="flex items-center gap-2">
          <button class="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 rounded-lg text-xs font-semibold">Tải KhoDee-helper.zip (59 KB)</button>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

const tempTabs = path.resolve('scripts/temp_codex_tabs.html');
const tempFull = path.resolve('scripts/temp_codex_full.html');

fs.writeFileSync(tempTabs, tabsHtml, 'utf8');
fs.writeFileSync(tempFull, fullHtml, 'utf8');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  
  // 1. Capture Tabs
  const page1 = await browser.newPage({ viewport: { width: 1200, height: 400 } });
  await page1.goto('file://' + tempTabs.replace(/\\/g, '/'));
  await page1.waitForTimeout(500);
  await page1.screenshot({ path: tabsArtifact });
  await page1.close();
  console.log('Saved tabs to:', tabsArtifact);

  // 2. Capture Full Guide Preview
  const page2 = await browser.newPage({ viewport: { width: 1200, height: 750 } });
  await page2.goto('file://' + tempFull.replace(/\\/g, '/'));
  await page2.waitForTimeout(500);
  await page2.screenshot({ path: fullArtifact });
  await page2.close();
  console.log('Saved full guide to:', fullArtifact);

  await browser.close();
})();
