// Regenerates public/og-cover.png (1200x630) and public/icon-512.png from the SVG logo.
//   node scripts/brand-images.mjs     (needs: npx playwright install chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const logo = readFileSync('public/logo.svg', 'utf8'), mark = readFileSync('public/favicon.svg', 'utf8');
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<body style="margin:0;width:1200px;height:630px;display:grid;grid-template-columns:560px 1fr;align-items:center;background:#fff;font-family:Arial,sans-serif">
<div style="padding:40px 30px 40px 60px">${logo.replace('<svg ', '<svg width="470" ')}</div>
<div style="background:#042346;height:630px;display:flex;flex-direction:column;justify-content:center;padding:0 60px;color:#fff">
<div style="font-size:54px;font-weight:700;line-height:1.1">Robotics data collection, annotation and MLOps</div>
<div style="font-size:26px;margin-top:28px;color:#9fe3e8">Free sample on your own data</div></div></body>`);
await page.screenshot({ path: 'public/og-cover.png' });
await page.setViewportSize({ width: 512, height: 512 });
await page.setContent(`<body style="margin:0;background:#fff;display:grid;place-items:center;height:512px">${mark.replace('<svg ', '<svg width="420" height="420" ')}</body>`);
await page.screenshot({ path: 'public/icon-512.png' });
await browser.close();
console.log('wrote public/og-cover.png and public/icon-512.png');
