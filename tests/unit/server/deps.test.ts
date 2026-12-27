import { describe, it, expect, vi, afterEach } from 'vitest';
import { createDeps } from '../../../src/server/deps';
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe('live wiring', () => {
  it('reports missing settings instead of crashing', () => { const d = createDeps({}); expect(d.config).toBeUndefined(); expect(d.configProblems).toContain('SMTP_PASS'); });
  it('builds SMTP, limiter and optional Turnstile from env', () => {
    const d = createDeps({ SMTP_USER: 'wazir@annotyra.com', SMTP_PASS: 'x', TURNSTILE_SECRET_KEY: 's' });
    expect(d.config?.mail.host).toBe('smtpout.secureserver.net'); expect(typeof d.mailer.send).toBe('function'); expect(typeof d.limiter.hit).toBe('function'); expect(typeof d.verifyCaptcha).toBe('function');
    expect(createDeps({ SMTP_USER: 'wazir@annotyra.com', SMTP_PASS: 'x' }).verifyCaptcha).toBeUndefined();
  });
});
describe('Vercel function', () => {
  it('answers 503 with a fallback when email settings are missing', async () => {
    vi.stubEnv('SMTP_PASS', ''); vi.stubEnv('SMTP_USER', '');
    const fn = (await import('../../../api/contact')).default;
    const r = await fn.fetch(new Request('https://www.annotyra.com/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://www.annotyra.com' }, body: '{}' }));
    expect(r.status).toBe(503); expect((await r.json()).message).toContain('wazir@annotyra.com');
  });
  it('rejects other methods', async () => {
    vi.stubEnv('SMTP_USER', 'wazir@annotyra.com'); vi.stubEnv('SMTP_PASS', 'x');
    const fn = (await import('../../../api/contact')).default;
    for (const method of ['GET', 'PUT', 'DELETE', 'PATCH']) expect((await fn.fetch(new Request('https://x/api/contact', { method }))).status).toBe(405);
  });
});
