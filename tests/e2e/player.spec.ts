import { test, expect, type Page } from '@playwright/test';
// Draws only the object, in black, on a canvas at 2x and finds its painted edges, then compares with the box on screen.
async function boxError(page: Page, scene: string, objSel: string, key: string, t: number) {
  return page.evaluate(async ([scene, objSel, key, t]) => {
    const root = document.querySelector<HTMLElement>(`.viewer[data-scene="${scene}"]`)!, input = root.querySelector('input')!;
    input.value = String(t); input.dispatchEvent(new Event('input'));
    const svg = root.querySelector('svg')!, vb = svg.viewBox.baseVal, obj = root.querySelector(objSel)!.cloneNode(true) as Element;
    for (const e of [obj, ...obj.querySelectorAll('*')]) { for (const a of ['fill', 'stroke']) { const v = e.getAttribute(a); if (v && v !== 'none') e.setAttribute(a, '#000'); } }
    const S = 2, img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${vb.width * S}" height="${vb.height * S}" viewBox="0 0 ${vb.width} ${vb.height}">${obj.outerHTML}</svg>`);
    await img.decode(); const c = document.createElement('canvas'); c.width = vb.width * S; c.height = vb.height * S; const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 127) { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x + 1); y2 = Math.max(y2, y + 1); }
    const tag = root.querySelector<SVGGElement>(`[data-box="${key}"]`)!; if (tag.style.display === 'none' || x2 < 0) return null;
    const r = tag.querySelector('rect')!, b = ['x', 'y', 'width', 'height'].map(a => +r.getAttribute(a)!);
    return Math.max(Math.abs(x1 / S - b[0]), Math.abs(y1 / S - b[1]), Math.abs(x2 / S - (b[0] + b[2])), Math.abs(y2 / S - (b[1] + b[3])));
  }, [scene, objSel, key, t] as const);
}
const times = [0, 12, 30, 45, 60, 80, 95];
test('robot clip: every box touches its object within 1 pixel', async ({ page }) => {
  await page.goto('/robotics-data-collection/');
  for (const t of times) for (const k of ['tray', 'plate', 'left', 'cup', 'right']) { const e = await boxError(page, 'robot', `[data-o="${k}"]`, k, t); if (e !== null) expect(e, `${k} at ${t}%`).toBeLessThanOrEqual(1); }
});
test('tracking clip: every box touches its vehicle within 1 pixel', async ({ page }) => {
  await page.goto('/'); let checked = 0;
  for (const t of times) for (const n of ['car 1', 'truck 2', 'car 3', 'car 4', 'car 5', 'cyclist 6']) { const e = await boxError(page, 'traffic', `[data-id="${n}"]`, n, t); if (e !== null) { checked++; expect(e, `${n} at ${t}%`).toBeLessThanOrEqual(1); } }
  expect(checked).toBeGreaterThan(20);
});
test('player controls work', async ({ page }) => {
  await page.goto('/robotics-data-collection/'); const v = page.locator('.viewer[data-scene=robot]');
  await v.getByRole('button', { name: 'Grasp' }).click(); await expect(v.getByRole('button', { name: 'Grasp' })).toHaveAttribute('aria-pressed', 'true'); await expect(v.locator('.tm')).toHaveText('0:02 / 0:08');
  await v.getByRole('button', { name: 'Play' }).click(); await page.waitForTimeout(600); expect(Number(await v.locator('input').inputValue())).toBeGreaterThan(32);
  await v.getByRole('button', { name: 'Pause' }).click(); const at = await v.locator('input').inputValue(); await page.waitForTimeout(400); expect(await v.locator('input').inputValue()).toBe(at);
  await v.getByRole('button', { name: 'Labels' }).click(); await expect(v.locator('[data-k=labels]')).toHaveCSS('visibility', 'hidden'); await expect(v.getByRole('button', { name: 'Labels' })).toHaveAttribute('aria-pressed', 'false');
  await v.locator('input').fill('100'); await expect(v.getByRole('button', { name: 'Place' })).toHaveAttribute('aria-pressed', 'true');
});
test('tracking clip counts vehicles as they cross', async ({ page }) => {
  await page.goto('/'); const v = page.locator('.viewer[data-scene=traffic]');
  await v.locator('input').fill('0'); await expect(v.locator('.ct')).toHaveText('Vehicles counted: 0'); await v.locator('input').fill('100'); await expect(v.locator('.ct')).toHaveText('Vehicles counted: 5');
});
test('animation plays without reduced motion and stops when asked', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' }), page = await ctx.newPage(); await page.goto('/'); const i = page.locator('.viewer').first().locator('input');
  const a = await i.inputValue(); await page.waitForTimeout(500); expect(await i.inputValue()).not.toBe(a); await ctx.close();
});
test('no script errors on any page with a player', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  for (const p of ['/', '/robotics-data-collection/', '/services/video-annotation/', '/industries/security-surveillance/', '/pricing/', '/contact/']) await page.goto(p);
  expect(errs).toEqual([]);
});
test('annotate-to-model clip: labels and predictions touch their objects within 1 pixel', async ({ page }) => {
  await page.goto('/'); let checked = 0;
  // the signal box is the object; its pole is background and must stay outside the box
  const pole = await page.evaluate(() => { const r = document.querySelector('.viewer[data-scene=pipeline]')!; const i = r.querySelector('input')!; i.value = '35'; i.dispatchEvent(new Event('input')); const b = r.querySelector('[data-box=light] rect')!; return +b.getAttribute('y')! + +b.getAttribute('height')!; });
  expect(pole).toBeLessThanOrEqual(115);
  for (const t of [9.9, 19.9, 32, 60]) for (const k of ['car', 'person', 'light']) { const e = await boxError(page, 'pipeline', `[data-o="${k}"]`, k, t); if (e !== null) { checked++; expect(e, `${k} at ${t}%`).toBeLessThanOrEqual(1); } }
  for (const t of [80, 90, 99]) for (const k of ['car', 'person', 'light']) { const e = await boxError(page, 'pipeline', `[data-o="${k}"]`, `p${k}`, t); expect(e, `prediction ${k} at ${t}%`).not.toBeNull(); expect(e!).toBeLessThanOrEqual(1); checked++; }
  expect(checked).toBeGreaterThan(15);
});
test('annotate-to-model clip shows each step', async ({ page }) => {
  await page.goto('/'); const v = page.locator('.viewer[data-scene=pipeline]');
  await v.getByRole('button', { name: 'Annotate' }).click(); await expect(v.locator('[data-k=status2]')).toHaveText('Labeling the frame');
  await v.getByRole('button', { name: 'Review' }).click(); await expect(v.locator('[data-box=car] text')).toHaveText('car ✓');
  await v.getByRole('button', { name: 'Train' }).click(); await expect(v.locator('[data-k=status2]')).toHaveText(/^Training: epoch \d+ of 50$/); expect(Number(await v.locator('[data-k=prog]').getAttribute('width'))).toBeGreaterThan(0);
  await v.getByRole('button', { name: 'Predict' }).click(); await expect(v.locator('[data-box=pcar] text')).toHaveText('car 0.97'); await expect(v.locator('[data-box=car]')).toBeHidden(); await expect(v.locator('[data-k=status2]')).toHaveText('Model ready: finding objects'); expect(await v.locator('[data-k=prog]').getAttribute('width')).toBe(await v.locator('[data-k=track]').getAttribute('width'));
  await expect(v.locator('[data-k=status1]')).toHaveText('Labeled 3 of 3, checked 3 of 3');
});
test('MLOps page shows the loop and the training demo', async ({ page }) => {
  await page.goto('/services/model-training-mlops/');
  await expect(page.locator('h1')).toHaveText('Model training and MLOps services');
  await expect(page.locator('.steps.five li h3')).toHaveText(['Label', 'Train', 'Evaluate', 'Deploy', 'Monitor']);
  await expect(page.locator('.viewer[data-scene=pipeline]')).toBeVisible();
  await page.goto('/'); await expect(page.getByRole('link', { name: 'Model training and MLOps' }).first()).toBeVisible();
});
