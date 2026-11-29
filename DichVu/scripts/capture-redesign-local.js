const { chromium } = require('playwright');
const path = require('path');

const ARTIFACT_DIR = 'C:\\Users\\lehop\\.gemini\\antigravity\\brain\\7dc53b1b-a8eb-42d2-9f3d-1e64b8e55d44';

async function capture() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // 1. Desktop Home
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    });
    await page.waitForTimeout(600);
    const outPath = path.join(ARTIFACT_DIR, 'redesign-local-desktop-home.png');
    await page.screenshot({ path: outPath });
    console.log('Saved:', outPath);
    await context.close();
  }

  // 2. Desktop Brand ChatGPT
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.goto('http://localhost:3000/brand/chatgpt', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    });
    await page.waitForTimeout(600);
    const outPath = path.join(ARTIFACT_DIR, 'redesign-local-desktop-brand-chatgpt.png');
    await page.screenshot({ path: outPath });
    console.log('Saved:', outPath);
    await context.close();
  }

  // 3. Mobile Home
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    });
    await page.waitForTimeout(600);
    const outPath = path.join(ARTIFACT_DIR, 'redesign-local-mobile-home.png');
    await page.screenshot({ path: outPath });
    console.log('Saved:', outPath);
    await context.close();
  }

  await browser.close();
  console.log('Done capturing all views!');
}

capture().catch((err) => {
  console.error(err);
  process.exit(1);
});
