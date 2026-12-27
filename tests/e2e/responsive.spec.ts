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
