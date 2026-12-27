import { test, expect, type Page } from '@playwright/test';
test('contact form takes the service and message from the link', async ({ page }) => {
  await page.goto('/contact/?service=video-annotation&message=Hello%20team'); await expect(page.locator('select[name=service]')).toHaveValue('video-annotation'); await expect(page.locator('textarea[name=message]')).toHaveValue('Hello team');
  await page.goto('/contact/?service=bogus'); await expect(page.locator('select[name=service]')).toHaveValue('egocentric-video');
});
test('contact form requires name, email and message', async ({ page }) => {
  await page.goto('/contact/'); await page.getByRole('button', { name: 'Request my free sample' }).click();
  expect(await page.locator('input[name=name]').evaluate((e: HTMLInputElement) => e.validity.valueMissing)).toBe(true);
  await page.fill('input[name=name]', 'Ana'); await page.fill('input[name=email]', 'not-an-email'); await page.fill('textarea[name=message]', 'x');
  expect(await page.locator('input[name=email]').evaluate((e: HTMLInputElement) => e.validity.typeMismatch)).toBe(true);
});
// The contact form posts to FormSubmit; tests catch that request instead of sending real email.
type Sent = Record<string, string>;
async function catchFormSubmit(page: Page, reply: { status: number; body: unknown } = { status: 200, body: { success: 'true', message: 'The form was submitted successfully.' } }) {
  const sent: Sent[] = [];
  await page.route('https://formsubmit.co/**', async r => { sent.push(r.request().postDataJSON()); await r.fulfill({ status: reply.status, contentType: 'application/json', body: JSON.stringify(reply.body) }); });
  return sent;
}
const humanPause = (page: Page) => page.waitForTimeout(3100); // the form ignores submissions faster than a person could type
async function fill(page: Page, msg = '5,000 street images, boxes for cars and people.') {
  await page.fill('input[name=name]', 'Ana Silva'); await page.fill('input[name=email]', 'ana@example.com'); await page.fill('input[name=company]', 'Acme'); await page.fill('textarea[name=message]', msg);
}
test('a request goes to the old FormSubmit address with every detail', async ({ page }) => {
  const sent = await catchFormSubmit(page);
  await page.goto('/contact/?service=image-annotation'); await fill(page); await humanPause(page);
  await page.getByRole('button', { name: 'Request my free sample' }).click();
  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible(); await expect(page.locator('#done')).toBeFocused(); await expect(page.locator('#f')).toBeHidden();
  const ref = await page.locator('#ref').textContent(); expect(ref).toMatch(/^[0-9A-F]{8}$/);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ _subject: '[Annotyra] Free sample request from Ana Silva', _template: 'table', _captcha: 'false', _honey: '', name: 'Ana Silva', email: 'ana@example.com', Company: 'Acme', Service: 'Image annotation', Request: 'Free sample', Reference: ref });
});
test('the form shows errors next to each field before sending', async ({ page }) => {
  const sent = await catchFormSubmit(page);
  await page.goto('/contact/'); await page.fill('input[name=email]', 'not-an-email'); await page.fill('textarea[name=message]', 'short');
  await page.getByRole('button', { name: 'Request my free sample' }).click();
  await expect(page.locator('#e-name')).toHaveText('Enter your name.'); await expect(page.locator('#e-email')).toContainText('valid email'); await expect(page.locator('#e-message')).toContainText('at least 10');
  await expect(page.locator('input[name=name]')).toHaveAttribute('aria-invalid', 'true'); await expect(page.locator('input[name=name]')).toBeFocused();
  await expect(page.locator('#st')).toHaveText('Please fix the highlighted fields.'); expect(sent).toHaveLength(0);
  await fill(page, 'Now it is long enough.'); await humanPause(page);
  await page.getByRole('button', { name: 'Request my free sample' }).click(); await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible();
  await expect(page.locator('input[name=name]')).not.toHaveAttribute('aria-invalid', 'true'); expect(sent).toHaveLength(1);
});
test('if FormSubmit fails or is unreachable, the visitor gets a ready email instead', async ({ page }) => {
  await catchFormSubmit(page, { status: 500, body: { success: 'false' } });
  await page.goto('/contact/'); await fill(page, 'Need help with LiDAR.'); await humanPause(page);
  await page.getByRole('button', { name: 'Request my free sample' }).click();
  await expect(page.locator('.fallback')).toContainText('could not be sent'); const a = page.getByRole('link', { name: 'Send by email instead' });
  expect(decodeURIComponent((await a.getAttribute('href'))!)).toContain('mailto:wazir@annotyra.com?subject=Free sample request');
  await page.unroute('https://formsubmit.co/**'); await page.route('https://formsubmit.co/**', r => r.abort());
  await page.getByRole('button', { name: 'Request my free sample' }).click(); await expect(page.locator('.fallback')).toContainText('Check your connection');
  await expect(page.getByRole('button', { name: 'Request my free sample' })).toBeEnabled();
});
test('an unaccepted FormSubmit answer (e.g. activation needed) is not shown as sent', async ({ page }) => {
  await catchFormSubmit(page, { status: 200, body: { success: 'false', message: 'This form needs Activation.' } });
  await page.goto('/contact/'); await fill(page); await humanPause(page);
  await page.getByRole('button', { name: 'Request my free sample' }).click();
  await expect(page.locator('.fallback')).toContainText('could not be sent'); await expect(page.locator('#done')).toBeHidden();
});
test('bots are not sent: hidden field filled, or the form filled too fast', async ({ page }) => {
  const sent = await catchFormSubmit(page);
  await page.goto('/contact/'); await fill(page);
  await page.getByRole('button', { name: 'Request my free sample' }).click(); // under 3 seconds
  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible(); expect(sent).toHaveLength(0);
  await page.goto('/contact/'); await fill(page); await page.locator('input[name=website]').evaluate((e: HTMLInputElement) => { e.value = 'http://spam'; }); await humanPause(page);
  await page.getByRole('button', { name: 'Request my free sample' }).click();
  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible(); expect(sent).toHaveLength(0);
});
test('pricing estimator updates and links to a prefilled quote', async ({ page }) => {
  await page.goto('/pricing/'); await page.selectOption('select[name=method]', 'audio'); await page.fill('input[name=qty]', '90'); await page.getByLabel('One annotator').check();
  await expect(page.locator('#sum')).toHaveText('90 minutes of audio transcription, one annotator'); await expect(page.locator('#unit')).toHaveText('(minutes)'); await expect(page.locator('#total')).toHaveText('Quote within 24 hours');
  await page.getByRole('link', { name: 'Request this quote' }).click(); await expect(page.locator('select[name=service]')).toHaveValue('audio-annotation'); await expect(page.locator('textarea[name=message]')).toHaveValue(/90 minutes of audio transcription/);
});
test('the mobile menu opens and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/'); const m = page.locator('details.menu');
  await m.locator('summary').click(); await expect(m.getByRole('link', { name: 'Pricing' })).toBeVisible(); await m.locator('summary').click(); await expect(m.getByRole('link', { name: 'Pricing' })).toBeHidden();
});
test('FAQ answers open on click', async ({ page }) => { await page.goto('/faq/'); const d = page.locator('.faq details').first(); await d.locator('summary').click(); await expect(d.locator('p')).toBeVisible(); });
test('free consultation can be booked from any call-to-action', async ({ page }) => {
  const sent = await catchFormSubmit(page);
  await page.goto('/'); await page.getByRole('link', { name: 'Book a free consultation' }).first().click();
  await expect(page.getByLabel('A free consultation call')).toBeChecked(); await expect(page.getByLabel('Best time for a call (optional)')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Book my free consultation' })).toBeVisible();
  await page.getByLabel('A free sample on my data').check(); await expect(page.getByLabel('Best time for a call (optional)')).toBeHidden(); await expect(page.getByRole('button', { name: 'Request my free sample' })).toBeVisible();
  await page.getByLabel('A free consultation call').check(); await page.fill('input[name=name]', 'Ana'); await page.fill('input[name=email]', 'ana@example.com'); await page.fill('textarea[name=message]', 'Robot dataset'); await page.fill('input[name=callTime]', 'Tue 10 AM CET');
  await humanPause(page); await page.getByRole('button', { name: 'Book my free consultation' }).click();
  await expect(page.locator('#done-text')).toContainText('free consultation call');
  expect(sent[0]._subject).toContain('Free consultation request'); expect(sent[0]['Best time for a call']).toBe('Tue 10 AM CET'); expect(sent[0].Request).toBe('Free consultation');
});
test('the about page shows the leadership and links to Upwork', async ({ page }) => {
  await page.goto('/about/');
  const team = page.locator('.team li');
  await expect(team).toHaveCount(3);
  await expect(team.locator('h3')).toHaveText(['Wazir Ali Haideri', 'Najm Ud Deen', 'Wazir Ayaz']);
  await expect(team.locator('p')).toHaveText(['CEO', 'QA lead', 'Business manager']);
  await expect(page.locator('main')).toContainText('led by CEO Wazir Ali Haideri');
  for (const n of ['Kashif', 'Jalal', 'Basharat']) await expect(page.locator('body')).not.toContainText(n);
  await expect(page.getByRole('link', { name: 'Hire us on Upwork' })).toHaveAttribute('href', 'https://www.upwork.com/agencies/2083887998875625150/');
});
test('the consultation page and footer link to the Upwork agency', async ({ page }) => {
  await page.goto('/contact/?type=consultation');
  await expect(page.getByRole('link', { name: 'Book on Upwork' })).toHaveAttribute('href', 'https://www.upwork.com/agencies/2083887998875625150/');
  await expect(page.locator('footer').getByRole('link', { name: 'Upwork agency' })).toHaveAttribute('href', 'https://www.upwork.com/agencies/2083887998875625150/');
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(ld).toContain('"sameAs":["https://www.upwork.com/agencies/2083887998875625150/"]'); expect(ld).toContain('"jobTitle":"CEO"');
});
test('no page names the city', async ({ request }) => {
  const { allPages } = await import('./pages');
  for (const p of allPages()) { const h = await (await request.get(p)).text(); for (const w of ['Islamabad', 'Pakistan', 'linkedin.com/in/']) expect(h.includes(w), `${p} contains ${w}`).toBe(false); }
});
