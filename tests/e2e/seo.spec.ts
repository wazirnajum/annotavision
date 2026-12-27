import { test, expect } from '@playwright/test';
import { allPages, sitemapUrls } from './pages';
const pages = allPages();

test('the sitemap lists every page and nothing else', () => { expect(sitemapUrls()).toEqual(pages.filter(p => p !== '/404/')); });
test('robots.txt allows crawling and points to the sitemap', async ({ request }) => {
  const t = await (await request.get('/robots.txt')).text(); expect(t).toContain('Allow: /'); expect(t).toContain('Sitemap: https://www.annotyra.com/sitemap-index.xml');
});

for (const path of pages) test(`SEO basics: ${path}`, async ({ page, request }) => {
  const res = await page.goto(path); expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveCount(1);
  const title = await page.title(); expect(title.length).toBeGreaterThan(10); expect(title.length).toBeLessThanOrEqual(62);
  const desc = await page.locator('meta[name=description]').getAttribute('content'); expect(desc!.length).toBeGreaterThanOrEqual(70); expect(desc!.length).toBeLessThanOrEqual(160);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://www.annotyra.com${path}`);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-cover\.png$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  for (const s of await page.locator('script[type="application/ld+json"]').allTextContents()) { const j = JSON.parse(s); expect(j['@context']).toBe('https://schema.org'); }
  for (const img of await page.locator('main img').all()) expect(await img.getAttribute('alt')).toBeTruthy();
  const links = await page.locator('a[href^="/"]').evaluateAll(as => [...new Set(as.map(a => a.getAttribute('href')!.split('#')[0].split('?')[0]))]);
  for (const l of links) expect((await request.get(l)).status(), `${path} links to ${l}`).toBe(200);
});
test('missing pages show the 404 page and are not indexed', async ({ page }) => {
  const r = await page.goto('/no-such-page/'); expect(r?.status()).toBe(404); await expect(page.locator('h1')).toHaveText('This page does not exist'); await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
});
test('titles and descriptions are unique across pages', async ({ request }) => {
  const seen = new Map<string, string>();
  for (const p of pages.filter(p => p !== '/404/')) { const h = await (await request.get(p)).text(); for (const v of [h.match(/<title>(.*?)<\/title>/)![1], h.match(/name="description" content="(.*?)"/)![1]]) { expect(seen.get(v), `${p} repeats ${seen.get(v)}`).toBeUndefined(); seen.set(v, p); } }
});
