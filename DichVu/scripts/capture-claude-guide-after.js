const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function capture() {
  const artifactDir = path.resolve('C:/Users/lehop/.gemini/antigravity/brain/2bbffa3f-221f-4f6c-89a2-3741bedb98e1/audit-screenshots');
  if (!fs.existsSync(artifactDir)) {
    fs.mkdirSync(artifactDir, { recursive: true });
  }

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true
  });

  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'light' // explicitly light mode
  });

  console.log('Navigating to https://daitruongstore.fly.dev/huong-dan/api-claude in LIGHT mode...');
  await page.goto('https://daitruongstore.fly.dev/huong-dan/api-claude', { waitUntil: 'networkidle' });

  // Ensure theme is light by evaluating localStorage / html class
  await page.evaluate(() => {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('theme', 'light');
  });
  await page.waitForTimeout(1000);

  // 1. Hero & Hub header
  await page.screenshot({
    path: path.join(artifactDir, 'claude_guide_light_after_hero.png'),
    fullPage: false
  });
  console.log('Captured claude_guide_light_after_hero.png');

  // 2. Scrolled to steps (VS Code)
  await page.evaluate(() => window.scrollBy(0, 650));
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(artifactDir, 'claude_guide_light_after_steps.png'),
    fullPage: false
  });
  console.log('Captured claude_guide_light_after_steps.png');

  // 3. Click Desktop App Tab
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(300);
  const desktopTab = await page.locator('button:has-text("Desktop App")');
  if (await desktopTab.count() > 0) {
    await desktopTab.first().click();
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(artifactDir, 'claude_guide_light_after_desktop_tab.png'),
      fullPage: false
    });
    console.log('Captured claude_guide_light_after_desktop_tab.png');
  }

  // 4. FAQ section at bottom
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight - 1200));
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(artifactDir, 'claude_guide_light_after_faq.png'),
    fullPage: false
  });
  console.log('Captured claude_guide_light_after_faq.png');

  await browser.close();
  console.log('Finished capturing all verification screenshots.');
}

capture().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
