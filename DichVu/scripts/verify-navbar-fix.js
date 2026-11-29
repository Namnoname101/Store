const { chromium } = require('playwright');
const fs = require('fs');

async function testNavbarWidth() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const viewports = [
    { width: 375, height: 667 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1150, height: 800 },
    { width: 1200, height: 800 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 }
  ];

  // We can test the exact Navbar HTML rendered with Tailwind
  const navbarHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 0; background: #0b0f19; }
  </style>
</head>
<body class="w-full overflow-x-hidden">
  <header class="sticky top-2 z-40 w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 pt-2">
    <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-[#070b14]/90 backdrop-blur-xl px-2.5 sm:px-3.5 lg:px-4 py-2 sm:py-2.5 flex items-center justify-between shadow-lg shadow-slate-900/5 dark:shadow-2xl transition-all min-w-0">
      <!-- Logo -->
      <div class="flex items-center gap-2 sm:gap-3 shrink-0">
        <a href="/" class="flex items-center gap-2 sm:gap-2.5 group">
          <div class="w-8 h-8 sm:w-9 sm:h-9 xl:w-10 xl:h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center font-extrabold text-white shadow-lg text-sm sm:text-base xl:text-lg shrink-0">
            K
          </div>
          <div class="flex flex-col">
            <div class="font-extrabold tracking-tight text-white flex items-center gap-1 sm:gap-1.5 text-sm sm:text-base leading-tight">
              <span>Kho</span>
              <span class="text-blue-400">DEE</span>
              <span class="text-[9px] sm:text-[10px] font-mono font-bold px-1 sm:px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">MMO HUB</span>
            </div>
            <span class="hidden 2xl:block text-[10px] text-slate-400 font-medium">Kho Tài Khoản & Dịch Vụ Số 24/7</span>
          </div>
        </a>
      </div>

      <!-- Center Nav -->
      <nav class="hidden lg:flex items-center gap-0.5 xl:gap-1.5 text-xs font-semibold text-slate-300 min-w-0">
        <a href="/#catalog" class="px-2 xl:px-3 py-1.5 rounded-lg hover:bg-white/5 hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0">
          <span class="hidden xl:inline">Kho Tài Nguyên</span>
          <span class="inline xl:hidden">Kho Hàng</span>
          <span class="px-1.5 py-0.5 rounded-full bg-blue-500/20 text-[10px] text-blue-300 font-bold">124</span>
        </a>
        <a href="/topup" class="px-2 xl:px-3 py-1.5 rounded-lg hover:bg-white/5 hover:text-emerald-400 transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0">
          <span class="hidden xl:inline">Nạp Ví Tự Động</span>
          <span class="inline xl:hidden">Nạp Ví</span>
          <span class="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-[10px] text-emerald-300 font-mono font-bold">+5%</span>
        </a>
        <a href="/lookup" class="px-2 xl:px-3 py-1.5 rounded-lg hover:bg-white/5 hover:text-white transition-all flex items-center gap-1 whitespace-nowrap shrink-0">
          <span>Tra Cứu</span>
        </a>
        <div class="relative">
          <button class="px-2 xl:px-3 py-1.5 rounded-lg hover:bg-white/5 hover:text-indigo-400 transition-all flex items-center gap-1 whitespace-nowrap shrink-0 text-slate-300">
            <span>Hướng Dẫn ▾</span>
          </button>
        </div>
        <a href="/ctv" class="hidden xl:flex px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold">
          <span>Kiếm tiền CTV</span>
        </a>
      </nav>

      <!-- Right Actions -->
      <div class="flex items-center gap-1 sm:gap-1.5 xl:gap-2 shrink-0">
        <form class="hidden md:flex relative items-center">
          <input type="text" placeholder="Tìm kiếm..." class="w-20 md:w-24 lg:w-28 xl:w-36 2xl:w-44 rounded-xl border border-white/10 bg-slate-800/60 py-1.5 pl-3 pr-2.5 text-xs text-white placeholder-slate-400 focus:outline-none" />
        </form>

        <a href="/topup" class="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] sm:text-xs font-semibold font-mono whitespace-nowrap shrink-0">
          <span class="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
          <span>Ví: 401.000đ</span>
        </a>

        <button class="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shrink-0 whitespace-nowrap">
          <span>🛒</span>
          <span class="hidden xl:inline">Giỏ hàng</span>
          <span class="w-4 h-4 rounded-full bg-white text-blue-700 text-[10px] font-extrabold flex items-center justify-center shrink-0">2</span>
        </button>

        <a href="/profile" class="hidden sm:flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl border border-white/10 bg-slate-800/80 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0">
          <span>👤</span>
          <span class="max-w-[50px] sm:max-w-[65px] xl:max-w-[85px] truncate">namnoname</span>
        </a>

        <button class="flex h-7.5 w-7.5 sm:h-8 sm:w-8 items-center justify-center rounded-xl border border-white/10 bg-slate-800/60 text-slate-300 shrink-0">
          🌙
        </button>
      </div>
    </div>
  </header>
</body>
</html>`;

  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.setContent(navbarHtml, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const body = document.body;
      const header = document.querySelector('header');
      const capsule = header.querySelector('div');
      const capsuleRect = capsule.getBoundingClientRect();

      return {
        innerWidth: window.innerWidth,
        docScrollWidth: doc.scrollWidth,
        bodyScrollWidth: body.scrollWidth,
        capsuleWidth: Math.round(capsuleRect.width),
        capsuleRight: Math.round(capsuleRect.right),
        hasOverflow: doc.scrollWidth > window.innerWidth || capsuleRect.right > window.innerWidth
      };
    });

    console.log(`Viewport ${vp.width}px: innerWidth=${metrics.innerWidth}, docScrollWidth=${metrics.docScrollWidth}, capsuleRight=${metrics.capsuleRight}, hasOverflow=${metrics.hasOverflow}`);

    if (vp.width === 1024) {
      await page.screenshot({ path: 'C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/navbar_1024px_fixed_evidence.png' });
    }
    if (vp.width === 1280) {
      await page.screenshot({ path: 'C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/navbar_1280px_fixed_evidence.png' });
    }

    await page.close();
  }

  await browser.close();
  console.log('All viewports tested successfully!');
}

testNavbarWidth().catch(console.error);
