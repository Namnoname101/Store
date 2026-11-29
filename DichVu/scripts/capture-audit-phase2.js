const { chromium } = require('playwright');
const path = require('path');

const OUTPUT_DIR = 'C:/Users/lehop/.gemini/antigravity/brain/2bbffa3f-221f-4f6c-89a2-3741bedb98e1/audit-screenshots';
const BASE_URL = 'https://daitruongstore.fly.dev';

async function run() {
  const browser = await chromium.launch({ channel: 'chrome' });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    // 1. Product Grid Desktop (Light & Dark)
    console.log('Capturing Product Grid Desktop...');
    await page.goto(`${BASE_URL}/#catalog`, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      const el = document.getElementById('catalog');
      if (el) el.scrollIntoView();
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '09_product_grid_desktop.png') });

    // 2. Click first product card quick view or open product page
    console.log('Capturing Product Card / Quick View...');
    const quickViewBtn = await page.$('button:has-text("Xem nhanh"), [title*="Xem"], .group button');
    if (quickViewBtn) {
      await quickViewBtn.click({ force: true });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(OUTPUT_DIR, '10_quick_view_active.png') });
      await page.keyboard.press('Escape');
    }

    // 3. Find a product detail page link
    const productLink = await page.$('a[href^="/products/"]');
    if (productLink) {
      const href = await productLink.getAttribute('href');
      console.log('Navigating to', href);
      await page.goto(`${BASE_URL}${href}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(OUTPUT_DIR, '11_product_detail_page.png') });
    }

    // 4. Admin Login
    console.log('Capturing Admin Login...');
    await page.goto(`${BASE_URL}/admin/login`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '12_admin_login.png') });

    // 5. Mobile Product Grid
    console.log('Capturing Mobile Product Grid...');
    const contextMobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const pageMobile = await contextMobile.newPage();
    await pageMobile.goto(`${BASE_URL}/#catalog`, { waitUntil: 'networkidle' });
    await pageMobile.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      const el = document.getElementById('catalog');
      if (el) el.scrollIntoView();
    });
    await pageMobile.waitForTimeout(1000);
    await pageMobile.screenshot({ path: path.join(OUTPUT_DIR, '13_mobile_product_grid.png') });

    console.log('Phase 2 screenshots complete!');
  } catch (e) {
    console.error(e);
  } finally {
    await browser.close();
  }
}

run();
