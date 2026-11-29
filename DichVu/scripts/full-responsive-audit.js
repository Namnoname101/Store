const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://daitruongstore.fly.dev';

const PAGES = [
  { name: 'homepage', path: '/' },
  { name: 'product-detail', path: '/product/api-codex-ai-toc-do-nhanh-10-credit' },
  { name: 'topup', path: '/topup' },
  { name: 'login', path: '/login' },
  { name: 'lookup', path: '/lookup' },
  { name: 'guide', path: '/huong-dan/codex' },
  { name: 'ctv', path: '/ctv' },
  { name: 'check-usage', path: '/check-usage' },
];

const VIEWPORTS = [
  { name: 'iPhone SE', width: 375, height: 812 },
  { name: 'iPad portrait', width: 768, height: 1024 },
  { name: 'iPad landscape', width: 1024, height: 768 },
  { name: 'Standard laptop', width: 1280, height: 800 },
  { name: 'Desktop', width: 1440, height: 900 },
];

const OUTPUT_DIR = 'C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/scratch';

async function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function runAudit() {
  await ensureDir(OUTPUT_DIR);

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
  });

  const results = {
    timestamp: new Date().toISOString(),
    baseUrl: BASE_URL,
    summary: {
      totalTests: 0,
      overflowCount: 0,
      fixedStickyIssues: 0,
      pagesWithOverflow: [],
      pagesWithZIndexIssues: [],
    },
    details: [],
  };

  for (const page of PAGES) {
    for (const viewport of VIEWPORTS) {
      results.summary.totalTests++;
      const testId = `${page.name}_${viewport.width}px`;
      console.log(`Testing: ${page.name} @ ${viewport.width}px (${viewport.name})...`);

      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        userAgent: viewport.width <= 768
          ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1'
          : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
      });

      const browserPage = await context.newPage();
      let detail = {
        page: page.name,
        path: page.path,
        viewport: { name: viewport.name, width: viewport.width, height: viewport.height },
        status: 'ok',
        overflow: null,
        fixedStickyElements: [],
        overflowingElements: [],
        screenshotPath: null,
        errors: [],
        loadTime: null,
      };

      try {
        const startTime = Date.now();
        const response = await browserPage.goto(`${BASE_URL}${page.path}`, {
          waitUntil: 'networkidle',
          timeout: 30000,
        });
        detail.loadTime = Date.now() - startTime;
        detail.httpStatus = response ? response.status() : null;

        // Wait a bit for any lazy-loaded content / animations
        await browserPage.waitForTimeout(1500);

        // Measure overflow
        const measurements = await browserPage.evaluate(() => {
          const scrollW = document.documentElement.scrollWidth;
          const innerW = window.innerWidth;
          const bodyScrollW = document.body.scrollWidth;

          // Find elements that overflow the viewport
          const overflowingEls = [];
          const allEls = document.querySelectorAll('*');
          for (const el of allEls) {
            const rect = el.getBoundingClientRect();
            if (rect.right > innerW + 2) { // 2px tolerance
              const tag = el.tagName.toLowerCase();
              const id = el.id ? `#${el.id}` : '';
              const classes = el.className && typeof el.className === 'string'
                ? '.' + el.className.trim().split(/\s+/).join('.')
                : '';
              const selector = `${tag}${id}${classes}`;
              overflowingEls.push({
                selector: selector.substring(0, 120),
                right: Math.round(rect.right),
                width: Math.round(rect.width),
                overflowBy: Math.round(rect.right - innerW),
                text: (el.textContent || '').substring(0, 60).trim(),
              });
            }
          }

          // Find fixed/sticky elements
          const fixedSticky = [];
          for (const el of allEls) {
            const style = window.getComputedStyle(el);
            if (style.position === 'fixed' || style.position === 'sticky') {
              const tag = el.tagName.toLowerCase();
              const id = el.id ? `#${el.id}` : '';
              const classes = el.className && typeof el.className === 'string'
                ? '.' + el.className.trim().split(/\s+/).join('.')
                : '';
              const rect = el.getBoundingClientRect();
              fixedSticky.push({
                selector: `${tag}${id}${classes}`.substring(0, 120),
                position: style.position,
                zIndex: style.zIndex,
                top: Math.round(rect.top),
                left: Math.round(rect.left),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                visible: style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0',
              });
            }
          }

          return {
            scrollWidth: scrollW,
            innerWidth: innerW,
            bodyScrollWidth: bodyScrollW,
            hasOverflow: scrollW > innerW,
            overflowAmount: scrollW - innerW,
            overflowingElements: overflowingEls.slice(0, 15), // limit to 15
            fixedStickyElements: fixedSticky,
          };
        });

        detail.overflow = {
          scrollWidth: measurements.scrollWidth,
          innerWidth: measurements.innerWidth,
          bodyScrollWidth: measurements.bodyScrollWidth,
          hasOverflow: measurements.hasOverflow,
          overflowAmount: measurements.overflowAmount,
        };
        detail.overflowingElements = measurements.overflowingElements;
        detail.fixedStickyElements = measurements.fixedStickyElements;

        if (measurements.hasOverflow) {
          detail.status = 'overflow';
          results.summary.overflowCount++;
          results.summary.pagesWithOverflow.push({
            page: page.name,
            viewport: viewport.width,
            overflowAmount: measurements.overflowAmount,
          });

          // Take screenshot of overflow
          const screenshotName = `overflow_${page.name}_${viewport.width}px.png`;
          const screenshotPath = path.join(OUTPUT_DIR, screenshotName);
          await browserPage.screenshot({
            path: screenshotPath,
            fullPage: true,
          });
          detail.screenshotPath = screenshotPath;
          console.log(`  ⚠ OVERFLOW detected: ${measurements.overflowAmount}px - screenshot saved`);
        } else {
          console.log(`  ✓ No overflow`);
        }

        // Check for z-index conflicts among fixed/sticky elements
        const visibleFixedSticky = measurements.fixedStickyElements.filter(e => e.visible);
        if (visibleFixedSticky.length > 1) {
          // Check for overlapping fixed/sticky elements
          for (let i = 0; i < visibleFixedSticky.length; i++) {
            for (let j = i + 1; j < visibleFixedSticky.length; j++) {
              const a = visibleFixedSticky[i];
              const b = visibleFixedSticky[j];
              // Check if they overlap vertically
              const aBottom = a.top + a.height;
              const bBottom = b.top + b.height;
              if (a.top < bBottom && b.top < aBottom) {
                // They overlap - potential z-index issue
                results.summary.pagesWithZIndexIssues.push({
                  page: page.name,
                  viewport: viewport.width,
                  elements: [a.selector, b.selector],
                  zIndices: [a.zIndex, b.zIndex],
                });
                results.summary.fixedStickyIssues++;
              }
            }
          }
        }
      } catch (err) {
        detail.status = 'error';
        detail.errors.push(err.message);
        console.log(`  ✗ Error: ${err.message}`);
      }

      results.details.push(detail);
      await context.close();
    }
  }

  await browser.close();

  // Write results
  const reportPath = path.join(OUTPUT_DIR, 'responsive_audit_results.json');
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
  console.log(`\n=== AUDIT COMPLETE ===`);
  console.log(`Report saved to: ${reportPath}`);
  console.log(`Total tests: ${results.summary.totalTests}`);
  console.log(`Overflow issues: ${results.summary.overflowCount}`);
  console.log(`Z-index issues: ${results.summary.fixedStickyIssues}`);

  if (results.summary.pagesWithOverflow.length > 0) {
    console.log(`\n--- Pages with overflow ---`);
    for (const o of results.summary.pagesWithOverflow) {
      console.log(`  ${o.page} @ ${o.viewport}px: ${o.overflowAmount}px overflow`);
    }
  }

  if (results.summary.pagesWithZIndexIssues.length > 0) {
    console.log(`\n--- Pages with z-index conflicts ---`);
    for (const z of results.summary.pagesWithZIndexIssues) {
      console.log(`  ${z.page} @ ${z.viewport}px: ${z.elements.join(' vs ')}`);
    }
  }
}

runAudit().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
