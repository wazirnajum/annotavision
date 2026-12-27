import { test, expect } from '@playwright/test';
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
test('a request is sent through the API and arrives as an email', async ({ page, request }) => {
  await request.delete('/__outbox');
  await page.goto('/contact/?service=image-annotation');
  await page.fill('input[name=name]', 'Ana Silva'); await page.fill('input[name=email]', 'ana@example.com'); await page.fill('input[name=company]', 'Acme'); await page.fill('textarea[name=message]', '5,000 street images, boxes for cars and people.');
  await page.getByRole('button', { name: 'Request my free sample' }).click();
  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible(); await expect(page.locator('#done')).toBeFocused();
  await expect(page.locator('#ref')).toHaveText(/^[0-9A-F]{8}$/); await expect(page.locator('#f')).toBeHidden();
  const mail = await (await request.get('/__outbox')).json();
  expect(mail).toHaveLength(1); expect(mail[0].subject).toBe('[Annotyra] Free sample request from Ana Silva'); expect(mail[0].replyTo).toBe('ana@example.com');
  expect(mail[0].text).toContain('Service: Image annotation'); expect(mail[0].text).toContain('Company: Acme');
});
test('the form shows errors next to each field before sending', async ({ page, request }) => {
  await request.delete('/__outbox');
  await page.goto('/contact/'); await page.fill('input[name=email]', 'not-an-email'); await page.fill('textarea[name=message]', 'short');
  await page.getByRole('button', { name: 'Request my free sample' }).click();
  await expect(page.locator('#e-name')).toHaveText('Enter your name.'); await expect(page.locator('#e-email')).toContainText('valid email'); await expect(page.locator('#e-message')).toContainText('at least 10');
  await expect(page.locator('input[name=name]')).toHaveAttribute('aria-invalid', 'true'); await expect(page.locator('input[name=name]')).toBeFocused();
  await expect(page.locator('#st')).toHaveText('Please fix the highlighted fields.');
  await page.fill('input[name=name]', 'Ana'); await page.fill('input[name=email]', 'ana@example.com'); await page.fill('textarea[name=message]', 'Now it is long enough.');
  await page.getByRole('button', { name: 'Request my free sample' }).click(); await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible();
  await expect(page.locator('input[name=name]')).not.toHaveAttribute('aria-invalid', 'true');
});
test('if the server is down, the visitor gets a ready email instead', async ({ page }) => {
  await page.route('**/api/contact', r => r.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ ok: false, message: 'Your request could not be sent. Please email us at wazir@annotyra.com instead.' }) }));
  await page.goto('/contact/'); await page.fill('input[name=name]', 'Ana'); await page.fill('input[name=email]', 'ana@example.com'); await page.fill('textarea[name=message]', 'Need help with LiDAR.');
  await page.getByRole('button', { name: 'Request my free sample' }).click();
  await expect(page.locator('.fallback')).toContainText('could not be sent'); const a = page.getByRole('link', { name: 'Send by email instead' });
  expect(decodeURIComponent((await a.getAttribute('href'))!)).toContain('mailto:wazir@annotyra.com?subject=Free sample request');
  await page.unroute('**/api/contact'); await page.route('**/api/contact', r => r.abort());
  await page.getByRole('button', { name: 'Request my free sample' }).click(); await expect(page.locator('.fallback')).toContainText('Check your connection');
  await expect(page.getByRole('button', { name: 'Request my free sample' })).toBeEnabled();
});
test('server-side field errors are shown on the form', async ({ page }) => {
  await page.route('**/api/contact', r => r.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'validation', fieldErrors: { email: 'Enter a valid email address, like name@company.com.' } }) }));
  await page.goto('/contact/'); await page.fill('input[name=name]', 'Ana'); await page.fill('input[name=email]', 'ana@example.com'); await page.fill('textarea[name=message]', 'Need help with LiDAR.');
  await page.getByRole('button', { name: 'Request my free sample' }).click(); await expect(page.locator('#e-email')).toContainText('like name@company.com');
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
  test.info().annotations.push({ type: 'uses', description: 'outbox' });
  await page.goto('/'); await page.getByRole('link', { name: 'Book a free consultation' }).first().click();
  await expect(page.getByLabel('A free consultation call')).toBeChecked(); await expect(page.getByLabel('Best time for a call (optional)')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Book my free consultation' })).toBeVisible();
  await page.getByLabel('A free sample on my data').check(); await expect(page.getByLabel('Best time for a call (optional)')).toBeHidden(); await expect(page.getByRole('button', { name: 'Request my free sample' })).toBeVisible();
  await page.getByLabel('A free consultation call').check(); await page.fill('input[name=name]', 'Ana'); await page.fill('input[name=email]', 'ana@example.com'); await page.fill('textarea[name=message]', 'Robot dataset'); await page.fill('input[name=callTime]', 'Tue 10 AM CET');
  await page.request.delete('/__outbox'); await page.getByRole('button', { name: 'Book my free consultation' }).click();
  await expect(page.locator('#done-text')).toContainText('free consultation call');
  const mail = await (await page.request.get('/__outbox')).json(); expect(mail[0].subject).toContain('Free consultation request'); expect(mail[0].text).toContain('Best time for a call: Tue 10 AM CET');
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
