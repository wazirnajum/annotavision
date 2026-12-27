import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { allPages } from './pages';
for (const path of allPages()) for (const [name, w, h] of [['desktop', 1360, 900], ['phone', 390, 844]] as const)
  test(`accessibility (${name}): ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await page.goto(path);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
  });
test('keyboard users can skip to content and see focus', async ({ page }) => {
  await page.goto('/'); await page.keyboard.press('Tab');
  const skip = page.locator('.skip'); await expect(skip).toBeFocused(); expect(await skip.evaluate(e => e.getBoundingClientRect().left)).toBeGreaterThanOrEqual(0);
  await page.keyboard.press('Enter'); await expect(page).toHaveURL(/#main$/);
  await page.keyboard.press('Tab'); expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).not.toBe('none');
});
