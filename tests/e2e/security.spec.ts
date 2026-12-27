import { test, expect } from '@playwright/test';
import { allPages } from './pages';
const pages = allPages();
const good = { kind: 'sample', name: 'Ana', email: 'ana@example.com', company: '', service: 'image-annotation', message: 'A long enough message.', callTime: '', website: '', elapsedMs: 5000 };
const H = (ip: string, extra: Record<string, string> = {}) => ({ 'Content-Type': 'application/json', Origin: 'http://localhost:4321', 'x-test-ip': ip, ...extra });

test('every page has a strict Content Security Policy and breaks none of it', async ({ page }) => {
  await page.addInitScript(() => { (window as unknown as { v: string[] }).v = []; document.addEventListener('securitypolicyviolation', e => (window as unknown as { v: string[] }).v.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  for (const p of pages) {
    await page.goto(p);
    const csp = await page.locator('meta[http-equiv="content-security-policy"]').getAttribute('content');
    expect(csp, p).toContain("default-src 'self'"); expect(csp, p).toMatch(/script-src 'self' [^;]*'sha256-/); expect(csp, p).not.toContain('unsafe-inline'); expect(csp, p).not.toContain('unsafe-eval');
    await page.waitForTimeout(50);
    expect(await page.evaluate(() => (window as unknown as { v: string[] }).v), p).toEqual([]);
  }
});
test('an injected inline script would be blocked', async ({ page }) => {
  await page.goto('/');
  const ran = await page.evaluate(async () => { const s = document.createElement('script'); s.textContent = 'window.__pwned = 1'; document.body.append(s); await new Promise(r => setTimeout(r, 50)); return (window as unknown as { __pwned?: number }).__pwned === 1; });
  expect(ran).toBe(false);
});
test('security headers are sent on pages and the API', async ({ request }) => {
  for (const p of ['/', '/contact/', '/404-missing/']) {
    const h = (await request.get(p)).headers();
    expect(h['strict-transport-security']).toContain('max-age='); expect(h['x-content-type-options']).toBe('nosniff'); expect(h['x-frame-options']).toBe('DENY');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin'); expect(h['permissions-policy']).toContain('camera=()'); expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  }
  const api = (await request.post('/api/contact', { headers: H('10.0.0.1'), data: good })).headers();
  expect(api['cache-control']).toBe('no-store'); expect(api['x-robots-tag']).toBe('noindex');
});
test('the API refuses other sites, wrong methods, wrong formats and oversized bodies', async ({ request }) => {
  expect((await request.get('/api/contact')).status()).toBe(405);
  expect((await request.post('/api/contact', { headers: H('10.0.0.2', { Origin: 'https://evil.example' }), data: good })).status()).toBe(403);
  expect((await request.post('/api/contact', { headers: { 'x-test-ip': '10.0.0.2', 'Content-Type': 'application/json' }, data: good })).status()).toBe(403);
  expect((await request.post('/api/contact', { headers: H('10.0.0.3', { 'Content-Type': 'application/x-www-form-urlencoded' }), data: 'name=x' })).status()).toBe(415);
  expect((await request.post('/api/contact', { headers: H('10.0.0.4'), data: { ...good, message: 'x'.repeat(20_000) } })).status()).toBe(413);
  expect((await request.post('/api/contact', { headers: H('10.0.0.5'), data: '{bad json' })).status()).toBe(400);
});
test('HTML in a message is escaped in the email', async ({ request }) => {
  await request.delete('/__outbox');
  const r = await request.post('/api/contact', { headers: H('10.0.0.6'), data: { ...good, name: '<img src=x onerror=alert(1)>', message: '<script>alert("x")</script> please label' } });
  expect(r.status()).toBe(200);
  const [mail] = await (await request.get('/__outbox')).json();
  expect(mail.html).not.toContain('<script>'); expect(mail.html).not.toContain('<img src=x'); expect(mail.html).toContain('&lt;script&gt;');
});
test('one visitor is limited to 5 requests, other visitors are not affected', async ({ request }) => {
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) statuses.push((await request.post('/api/contact', { headers: H('10.9.9.9'), data: good })).status());
  expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  expect((await request.post('/api/contact', { headers: H('10.9.9.10'), data: good })).status()).toBe(200);
});
test('the rate-limit message reaches the visitor', async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-test-ip': '10.7.7.7' });
  for (let i = 0; i < 5; i++) await page.request.post('/api/contact', { headers: H('10.7.7.7'), data: good });
  await page.goto('/contact/'); await page.fill('input[name=name]', 'Ana'); await page.fill('input[name=email]', 'ana@example.com'); await page.fill('textarea[name=message]', 'A long enough message.');
  await page.getByRole('button', { name: 'Request my free sample' }).click(); await expect(page.locator('#st')).toContainText('Too many requests');
});
test('the honeypot field is hidden from people and screen readers', async ({ page }) => {
  await page.goto('/contact/'); const hp = page.locator('input[name=website]');
  await expect(hp).not.toBeInViewport(); await expect(hp).toHaveAttribute('tabindex', '-1');
  expect(await hp.evaluate(e => e.closest('[aria-hidden=true]') !== null)).toBe(true);
});
test('no secrets or source maps are published', async ({ request }) => {
  for (const p of ['/.env', '/.env.example', '/vercel.json', '/package.json', '/src/server/config.ts', '/api/contact.ts']) expect((await request.get(p)).status(), p).toBe(404);
});
