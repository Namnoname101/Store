const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const artifactPath = path.resolve('C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/platform_tabs_evidence.png');

const html = `<!DOCTYPE html>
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
        CHỌN NỀN TẢNG BẠN MUỐN KẾT NỐI (LOGO THẬT CẬP NHẬT):
      </span>
      <span class="text-xs text-slate-400">
        1 API Key dùng chung cho cả 5 nền tảng
      </span>
    </div>

    <div class="grid grid-cols-5 gap-3">
      <!-- 1. Claude Desktop -->
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-amber-500/40 bg-slate-800/80 shadow-md">
        <div class="flex items-center justify-between w-full">
          <!-- Anthropic Terracotta Sunburst -->
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="#D97757">
            <path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"/>
          </svg>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">Dễ dùng nhất</span>
        </div>
        <div>
          <div class="text-xs font-bold text-white">Claude Desktop</div>
          <div class="text-[11px] text-slate-400 mt-0.5">App máy tính (PC & Mac)</div>
        </div>
      </div>

      <!-- 2. Cursor AI -->
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-cyan-500/40 bg-slate-800/80 shadow-md">
        <div class="flex items-center justify-between w-full">
          <!-- Cursor Official 3D Cube -->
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
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-blue-500/40 bg-slate-800/80 shadow-md">
        <div class="flex items-center justify-between w-full">
          <!-- Official Microsoft VS Code Simple Icon -->
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="#007ACC">
            <path d="M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z"/>
          </svg>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">Lập trình viên</span>
        </div>
        <div>
          <div class="text-xs font-bold text-white">VS Code & CLI</div>
          <div class="text-[11px] text-slate-400 mt-0.5">Terminal Claude Code</div>
        </div>
      </div>

      <!-- 4. Open Design Web -->
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-teal-500/40 bg-slate-800/80 shadow-md">
        <div class="flex items-center justify-between w-full">
          <!-- Web Canvas Design Icon -->
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none">
            <rect width="24" height="24" rx="6" fill="#115E59" />
            <rect x="4" y="5" width="16" height="14" rx="2" stroke="#2DD4BF" stroke-width="1.5" />
            <path d="M4 9h16M8 5v4" stroke="#2DD4BF" stroke-width="1.5" stroke-linecap="round" />
            <circle cx="15.5" cy="13.5" r="1.5" fill="#5EEAD4" />
            <path d="M7 15l2.5-2.5 2 2 3-3 2.5 2.5" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">Trình duyệt</span>
        </div>
        <div>
          <div class="text-xs font-bold text-white">Open Design</div>
          <div class="text-[11px] text-slate-400 mt-0.5">Thiết kế Web trực tuyến</div>
        </div>
      </div>

      <!-- 5. OpenClaw Agent -->
      <div class="flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-red-500/40 bg-slate-800/80 shadow-md">
        <div class="flex items-center justify-between w-full">
          <!-- OpenClaw Official Pixel Lobster SVG -->
          <svg class="h-7 w-7" viewBox="0 0 16 16" fill="none">
            <rect width="16" height="16" rx="4" fill="#1C1917" />
            <g fill="#3a0a0d">
              <rect x="1" y="5" width="1" height="3"/>
              <rect x="2" y="4" width="1" height="1"/>
              <rect x="2" y="8" width="1" height="1"/>
              <rect x="3" y="3" width="1" height="1"/>
              <rect x="3" y="9" width="1" height="1"/>
              <rect x="4" y="2" width="1" height="1"/>
              <rect x="4" y="10" width="1" height="1"/>
              <rect x="5" y="2" width="6" height="1"/>
              <rect x="11" y="2" width="1" height="1"/>
              <rect x="12" y="3" width="1" height="1"/>
              <rect x="12" y="9" width="1" height="1"/>
              <rect x="13" y="4" width="1" height="1"/>
              <rect x="13" y="8" width="1" height="1"/>
              <rect x="14" y="5" width="1" height="3"/>
              <rect x="5" y="11" width="6" height="1"/>
              <rect x="4" y="12" width="1" height="1"/>
              <rect x="11" y="12" width="1" height="1"/>
              <rect x="3" y="13" width="1" height="1"/>
              <rect x="12" y="13" width="1" height="1"/>
              <rect x="5" y="14" width="6" height="1"/>
            </g>
            <g fill="#ff4f40">
              <rect x="5" y="3" width="6" height="1"/>
              <rect x="4" y="4" width="8" height="1"/>
              <rect x="3" y="5" width="10" height="1"/>
              <rect x="3" y="6" width="10" height="1"/>
              <rect x="3" y="7" width="10" height="1"/>
              <rect x="4" y="8" width="8" height="1"/>
              <rect x="5" y="9" width="6" height="1"/>
              <rect x="5" y="12" width="6" height="1"/>
              <rect x="6" y="13" width="4" height="1"/>
            </g>
            <g fill="#ff775f">
              <rect x="1" y="6" width="2" height="1"/>
              <rect x="2" y="5" width="1" height="1"/>
              <rect x="2" y="7" width="1" height="1"/>
              <rect x="13" y="6" width="2" height="1"/>
              <rect x="13" y="5" width="1" height="1"/>
              <rect x="13" y="7" width="1" height="1"/>
            </g>
            <g fill="#081016">
              <rect x="6" y="5" width="1" height="1"/>
              <rect x="9" y="5" width="1" height="1"/>
            </g>
            <g fill="#f5fbff">
              <rect x="6" y="4" width="1" height="1"/>
              <rect x="9" y="4" width="1" height="1"/>
            </g>
          </svg>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">Mã nguồn mở</span>
        </div>
        <div>
          <div class="text-xs font-bold text-white">OpenClaw Agent</div>
          <div class="text-[11px] text-slate-400 mt-0.5">Framework AI Agent</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

const tempHtml = path.resolve('scripts/temp_tabs.html');
fs.writeFileSync(tempHtml, html, 'utf8');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 400 } });
  await page.goto('file://' + tempHtml.replace(/\\/g, '/'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: artifactPath });
  await browser.close();
  console.log('Screenshot saved to:', artifactPath);
})();
