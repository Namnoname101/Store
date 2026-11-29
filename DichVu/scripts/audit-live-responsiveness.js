const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const targetUrl = 'https://daitruongstore.fly.dev';
const pagesToTest = [
  { name: 'homepage', path: '/' },
  { name: 'catalog', path: '/#catalog' },
  { name: 'lookup', path: '/lookup' },
  { name: 'topup', path: '/topup' },
  { name: 'login', path: '/login' },
  { name: 'codex_guide', path: '/huong-dan/codex' },
  { name: 'claude_guide', path: '/huong-dan/api-claude' },
  { name: 'ctv', path: '/ctv' },
  { name: 'check_usage', path: '/check-usage' }
];

const viewports = [
  { name: 'mobile_375', width: 375, height: 667 },
  { name: 'mobile_390', width: 390, height: 844 },
  { name: 'tablet_768', width: 768, height: 1024 },
  { name: 'laptop_1024', width: 1024, height: 768 },
  { name: 'laptop_1200', width: 1200, height: 800 },
  { name: 'desktop_1280', width: 1280, height: 800 },
  { name: 'desktop_1440', width: 1440, height: 900 }
];

async function runAudit() {
  console.log('Starting Playwright Responsive & Visual Audit...');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const results = [];

  for (const vp of viewports) {
    console.log(`\nTesting viewport: ${vp.name} (${vp.width}x${vp.height})`);
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });

    for (const pg of pagesToTest) {
      const fullUrl = `${targetUrl}${pg.path}`;
      try {
        await page.goto(fullUrl, { waitUntil: 'networkidle', timeout: 20000 });
        await page.waitForTimeout(1000);

        const metrics = await page.evaluate(() => {
          const docEl = document.documentElement;
          const body = document.body;
          const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
          const innerWidth = window.innerWidth;
          const clientWidth = docEl.clientWidth;

          // Find specific elements overflowing the viewport horizontally
          const overflowingElements = [];
          const allEls = document.querySelectorAll('*');
          for (const el of allEls) {
            const rect = el.getBoundingClientRect();
            if (rect.right > innerWidth + 1) {
              const tag = el.tagName.toLowerCase();
              const cls = (el.className && typeof el.className === 'string') ? el.className.split(' ').slice(0, 3).join('.') : '';
              const id = el.id ? `#${el.id}` : '';
              overflowingElements.push({
                element: `${tag}${id}${cls ? '.' + cls : ''}`,
                right: Math.round(rect.right),
                overflowPx: Math.round(rect.right - innerWidth)
              });
              if (overflowingElements.length >= 5) break;
            }
          }

          return {
            scrollWidth,
            innerWidth,
            clientWidth,
            hasOverflow: scrollWidth > innerWidth,
            overflowDelta: scrollWidth - innerWidth,
            overflowingElements
          };
        });

        results.push({
          page: pg.name,
          url: pg.path,
          viewport: vp.name,
          width: vp.width,
          ...metrics
        });

        if (metrics.hasOverflow || metrics.overflowingElements.length > 0) {
          console.warn(`  [OVERFLOW] ${pg.name} @ ${vp.width}px: delta = ${metrics.overflowDelta}px, els:`, metrics.overflowingElements.map(e => `${e.element} (+${e.overflowPx}px)`));
        } else {
          console.log(`  [OK] ${pg.name} @ ${vp.width}px`);
        }
      } catch (err) {
        console.error(`  [ERROR] ${pg.name} @ ${vp.width}px:`, err.message);
      }
    }

    await page.close();
  }

  await browser.close();

  const reportPath = 'C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/scratch/live_responsive_audit.json';
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2), 'utf8');
  console.log(`\nAudit completed! Report saved to ${reportPath}`);
}

runAudit().catch(console.error);
