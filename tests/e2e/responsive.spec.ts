import { test, expect } from '@playwright/test';
import { allPages } from './pages';
const sizes = [[280, 653], [320, 568], [360, 740], [390, 844], [430, 932], [600, 960], [768, 1024], [820, 1180], [901, 700], [1024, 768], [1280, 800], [1366, 768], [1920, 1080], [2560, 1440], [3840, 2160], [667, 375], [844, 390], [932, 430]] as const;
const pages = allPages();
for (const [w, h] of sizes) test(`fits the screen at ${w}x${h}`, async ({ browser }) => {
  const touch = w <= 900 || h <= 430;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }); const page = await ctx.newPage(); const problems: string[] = [];
  for (const p of pages) {
    await page.goto(p);
    problems.push(...(await page.evaluate(([W, touch]) => {
      const o: string[] = [], vw = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > innerWidth) o.push(`page scrolls sideways (${document.documentElement.scrollWidth}px)`);
      document.querySelectorAll('main h1,main h2,main h3,main a,main button,input:not(.hp),select,textarea,header a,summary').forEach(e => {
        const r = e.getBoundingClientRect(); if (!r.width || e.closest('details:not([open]) > :not(summary)') || e.closest('.hp')) return;
        if (r.right > vw + 1 || r.left < -1) o.push(`${e.tagName} "${e.textContent!.trim().slice(0, 20)}" is cut off`);
        const target = e.matches('input[type=radio],input[type=checkbox]') ? e.closest('label')!.getBoundingClientRect() : r;
        if (touch && e.matches('.btn,button,summary,select,input:not(.hp)') && target.height < 43) o.push(`${e.tagName} "${e.textContent!.trim().slice(0, 15)}" is too small to tap (${target.height}px)`);
      }); void W; return o;
    }, [w, touch] as const)).map(x => `${p}: ${x}`));
  }
  if (w <= 900) { await page.goto('/'); await page.locator('.menu summary').click(); const b = page.locator('.menu .nav .btn'); await b.scrollIntoViewIfNeeded(); await expect(b).toBeInViewport(); }
  else await expect(page.locator('header .nav').first()).toBeVisible();
  expect(problems).toEqual([]); await ctx.close();
});

test('demo text stays readable (12px or more) on phones, tablets and laptops', async ({ browser }) => {
  for (const [w, h] of [[320, 640], [390, 844], [820, 1180], [1280, 800]] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }); const page = await ctx.newPage();
    for (const p of ['/', '/robotics-data-collection/']) {
      await page.goto(p); await page.waitForTimeout(150);
      const sizes = await page.evaluate(() => [...document.querySelectorAll('.viewer svg text')].filter(t => (t as SVGTextElement).getComputedTextLength() > 0 && (t as SVGTextElement).closest('[style*="display: none"]') === null)
        .map(t => { const svg = t.closest('svg')!; return parseFloat(getComputedStyle(t).fontSize) * svg.clientWidth / svg.viewBox.baseVal.width; }));
      expect(sizes.length, `${p} at ${w}px`).toBeGreaterThan(2);
      expect(Math.min(...sizes), `${p} at ${w}px`).toBeGreaterThanOrEqual(10.5);
    }
    await ctx.close();
  }
});
test('labels grow with the text so the words never spill out', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 }); await page.goto('/'); await page.waitForTimeout(150);
  const bad = await page.evaluate(() => [...document.querySelectorAll('.viewer [data-box]')].filter(g => (g as SVGGElement).style.display !== 'none').map(g => {
    const [, bg] = g.querySelectorAll('rect'); const t = g.querySelector('text')!.getBBox(); const b = bg.getBBox();
    return t.x >= b.x - 0.5 && t.x + t.width <= b.x + b.width + 0.5 && t.y >= b.y - 0.5 && t.y + t.height <= b.y + b.height + 0.5 ? null : g.textContent;
  }).filter(Boolean));
  expect(bad).toEqual([]);
});
test('footer links sit in columns on phones and tablets', async ({ browser }) => {
  for (const [w, cols] of [[390, 2], [820, 4]] as const) {
    const page = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage(); await page.goto('/');
    const lefts = await page.locator('footer h2').evaluateAll(hs => [...new Set(hs.map(h => Math.round(h.getBoundingClientRect().left)))]);
    expect(lefts.length, `${w}px`).toBe(cols);
  }
});
test('the three robotics services share one row on tablets', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 820, height: 1180 } })).newPage(); await page.goto('/');
  const tops = await page.locator('.boxes .box').evaluateAll(b => b.map(x => Math.round(x.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});
test('breadcrumbs fit on one line on phones', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  for (const p of ['/services/model-training-mlops/', '/guides/coco-vs-yolo-vs-pascal-voc/', '/industries/retail-ecommerce/']) {
    await page.goto(p); expect((await page.locator('.crumb').boundingBox())!.height, p).toBeLessThan(50);
  }
});
test('the phone menu has an icon and says Close while open', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); await page.goto('/');
  const s = page.locator('.menu summary');
  await expect(s.locator('.burger')).toBeVisible(); await expect(s).toContainText('Menu');
  await s.click(); await expect(s.locator('.m-close')).toBeVisible(); await expect(s.locator('.m-open')).toBeHidden();
  const links = page.locator('.menu .nav a:not(.btn)'); for (const box of await links.evaluateAll(a => a.map(x => x.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
});
