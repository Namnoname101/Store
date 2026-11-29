const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUTPUT_DIR = 'C:/Users/lehop/.gemini/antigravity/brain/2bbffa3f-221f-4f6c-89a2-3741bedb98e1/audit-screenshots';
const BASE_URL = 'https://daitruongstore.fly.dev';

async function run() {
  const browser = await chromium.launch({ channel: 'chrome' });
  const results = [];

  try {
    // 1. Desktop Light Mode
    console.log('Capturing Desktop Light...');
    const contextDesktopLight = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page1 = await contextDesktopLight.newPage();
    await page1.goto(BASE_URL, { waitUntil: 'networkidle' });
    // ensure light mode
    await page1.evaluate(() => {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    });
    await page1.waitForTimeout(1000);
    const p1Path = path.join(OUTPUT_DIR, '01_desktop_home_light.png');
    await page1.screenshot({ path: p1Path });
    results.push({ name: 'Desktop Home Light', path: p1Path });

    // 2. Desktop Dark Mode
    console.log('Capturing Desktop Dark...');
    await page1.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    });
    await page1.waitForTimeout(600);
    const p2Path = path.join(OUTPUT_DIR, '02_desktop_home_dark.png');
    await page1.screenshot({ path: p2Path });
    results.push({ name: 'Desktop Home Dark', path: p2Path });

    // 3. QuickView Modal
    console.log('Opening QuickView modal...');
    const firstProduct = await page1.$('button:has-text("Xem nhanh"), [data-testid="quick-view-btn"], .group button');
    if (firstProduct) {
      await firstProduct.click();
      await page1.waitForTimeout(800);
      const p3Path = path.join(OUTPUT_DIR, '03_quick_view_modal.png');
      await page1.screenshot({ path: p3Path });
      results.push({ name: 'Quick View Modal', path: p3Path });
      // close modal with escape
      await page1.keyboard.press('Escape');
      await page1.waitForTimeout(500);
    } else {
      // try clicking on first card
      const card = await page1.$('a[href^="/products/"]');
      if (card) {
        console.log('Navigating to product detail...');
        await card.click();
        await page1.waitForLoadState('networkidle');
        const p3Path = path.join(OUTPUT_DIR, '03_product_detail.png');
        await page1.screenshot({ path: p3Path });
        results.push({ name: 'Product Detail', path: p3Path });
        await page1.goto(BASE_URL, { waitUntil: 'networkidle' });
      }
    }

    // 4. Cart Drawer
    console.log('Opening Cart Drawer...');
    const cartBtn = await page1.$('button[aria-label="Mở giỏ hàng"]');
    if (cartBtn) {
      await cartBtn.click();
      await page1.waitForTimeout(800);
      const p4Path = path.join(OUTPUT_DIR, '04_cart_drawer.png');
      await page1.screenshot({ path: p4Path });
      results.push({ name: 'Cart Drawer', path: p4Path });
      // close cart
      await page1.keyboard.press('Escape');
      await page1.waitForTimeout(500);
    }

    // 5. Mobile 390px Light Mode
    console.log('Capturing Mobile 390px Light...');
    const contextMobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const pageMobile = await contextMobile.newPage();
    await pageMobile.goto(BASE_URL, { waitUntil: 'networkidle' });
    await pageMobile.evaluate(() => {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    });
    await pageMobile.waitForTimeout(1000);
    const p5Path = path.join(OUTPUT_DIR, '05_mobile_home_light.png');
    await pageMobile.screenshot({ path: p5Path });
    results.push({ name: 'Mobile Home Light', path: p5Path });

    // 6. Mobile 390px Dark Mode & Hamburger menu
    console.log('Capturing Mobile Hamburger Menu...');
    await pageMobile.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    });
    await pageMobile.waitForTimeout(400);
    const hamburger = await pageMobile.$('button[aria-label="Toggle menu"]');
    if (hamburger) {
      await hamburger.click();
      await pageMobile.waitForTimeout(600);
    }
    const p6Path = path.join(OUTPUT_DIR, '06_mobile_drawer_dark.png');
    await pageMobile.screenshot({ path: p6Path });
    results.push({ name: 'Mobile Drawer Dark', path: p6Path });

    // 7. Lookup page
    console.log('Capturing Lookup Page...');
    await page1.goto(`${BASE_URL}/lookup`, { waitUntil: 'networkidle' });
    await page1.waitForTimeout(800);
    const p7Path = path.join(OUTPUT_DIR, '07_lookup_page.png');
    await page1.screenshot({ path: p7Path });
    results.push({ name: 'Lookup Page', path: p7Path });

    // 8. Topup page
    console.log('Capturing Topup Page...');
    await page1.goto(`${BASE_URL}/topup`, { waitUntil: 'networkidle' });
    await page1.waitForTimeout(800);
    const p8Path = path.join(OUTPUT_DIR, '08_topup_page.png');
    await page1.screenshot({ path: p8Path });
    results.push({ name: 'Topup Page', path: p8Path });

    console.log('ALL SCREENSHOTS CAPTURED:');
    console.log(JSON.stringify(results, null, 2));
  } catch (err) {
    console.error('Error during capture:', err);
  } finally {
    await browser.close();
  }
}

run();
