const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage();
  const imgPath = path.resolve('public/images/guides/codex/step-2-key.png').replace(/\\/g, '/');
  await page.setContent(`<img id="img" src="file:///${imgPath}" />`);
  const img = await page.$('#img');
  const box = await img.boundingBox();
  console.log('Image dimensions:', box);
  await browser.close();
})();
