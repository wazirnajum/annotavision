import { describe, it, expect, vi } from 'vitest';
import { handleContact, defaultClientIp, MAX_BODY_BYTES, type Deps } from '../../../src/server/contact';
import { loadConfig, type Config } from '../../../src/server/config';
import { memoryMailer } from '../../../src/server/mailer';
import { memoryLimiter } from '../../../src/server/rate-limit';

const ORIGIN = 'https://www.annotyra.com';
const cfg = (extra: Record<string, string> = {}): Config => { const r = loadConfig({ SMTP_USER: 'wazir@annotyra.com', SMTP_PASS: 'x', ...extra }); if (!('config' in r)) throw new Error(); return r.config; };
const good = { kind: 'sample', name: 'Ana', email: 'ana@example.com', company: 'Acme', service: 'video-annotation', message: 'Track 200 clips please.', callTime: '', website: '', elapsedMs: 9000 };
function setup(over: Partial<Deps> = {}, config = cfg()) {
  const mailer = memoryMailer(); const log = vi.fn();
  const deps: Deps = { config, mailer, limiter: memoryLimiter(5, 600), log, reference: () => 'REF12345', now: () => Date.parse('2026-12-25T10:00:00Z'), ...over };
  return { deps, mailer, log };
}
const req = (body: unknown = good, headers: Record<string, string> = {}, method = 'POST') => new Request('https://www.annotyra.com/api/contact', {
  method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'Sec-Fetch-Site': 'same-origin', 'X-Real-IP': '203.0.113.1', ...headers },
  body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
});
const call = async (r: Request, d: Deps) => { const res = await handleContact(r, d); return { status: res.status, body: await res.json() as Record<string, unknown>, res }; };

describe('contact API: happy path', () => {
  it('sends one email and returns a reference', async () => {
    const { deps, mailer, log } = setup();
    const r = await call(req(), deps);
    expect(r.status).toBe(200); expect(r.body).toEqual({ ok: true, reference: 'REF12345' });
    expect(mailer.outbox).toHaveLength(1); expect(mailer.outbox[0].subject).toBe('[Annotyra] Free sample request from Ana'); expect(mailer.outbox[0].text).toContain('Service: Video annotation');
    expect(log).toHaveBeenCalledWith('sent', { reference: 'REF12345', kind: 'sample' });
    expect(r.res.headers.get('cache-control')).toBe('no-store'); expect(r.res.headers.get('x-content-type-options')).toBe('nosniff');
  });
  it('never writes form contents to the logs', async () => {
    const { deps, log } = setup(); await call(req({ ...good, message: 'my secret project details' }), deps);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret project|ana@example\.com/);
  });
});

describe('contact API: requests it refuses', () => {
  it.each([
    ['GET', () => req(undefined, {}, 'GET'), 405],
    ['form-encoded body', () => req('a=b', { 'Content-Type': 'application/x-www-form-urlencoded' }), 415],
    ['plain text body', () => req('{}', { 'Content-Type': 'text/plain' }), 415],
    ['no Origin header', () => { const r = req(); const h = new Headers(r.headers); h.delete('origin'); return new Request(r.url, { method: 'POST', headers: h, body: JSON.stringify(good) }); }, 403],
    ['another site', () => req(good, { Origin: 'https://evil.example' }), 403],
    ['look-alike origin', () => req(good, { Origin: 'https://www.annotyra.com.evil.example' }), 403],
    ['cross-site fetch', () => req(good, { 'Sec-Fetch-Site': 'cross-site' }), 403],
    ['huge Content-Length', () => req(good, { 'Content-Length': String(MAX_BODY_BYTES + 1) }), 413],
    ['huge body', () => req({ ...good, message: 'x'.repeat(MAX_BODY_BYTES) }), 413],
    ['broken JSON', () => req('{"name":'), 400],
    ['JSON array', () => req([good]), 400],
    ['JSON null', () => req('null'), 400],
  ])('%s', async (_, make, status) => { const { deps, mailer } = setup(); expect((await call(make(), deps)).status).toBe(status); expect(mailer.outbox).toHaveLength(0); });

  it('returns field errors for invalid data', async () => {
    const { deps, mailer } = setup();
    const r = await call(req({ ...good, email: 'x', message: 'hi' }), deps);
    expect(r.status).toBe(422); expect(r.body.fieldErrors).toEqual({ email: expect.any(String), message: expect.any(String) }); expect(mailer.outbox).toHaveLength(0);
  });
  it('answers 503 with a fallback when email is not set up', async () => {
    const { deps } = setup({ config: undefined, configProblems: ['SMTP_PASS'] });
    const r = await call(req(), deps); expect(r.status).toBe(503); expect(String(r.body.message)).toContain('wazir@annotyra.com');
  });
  it('answers 502 when the mail server fails, without leaking details', async () => {
    const { deps, log } = setup({ mailer: { send: async () => { throw new Error('535 auth failed for wazir@annotyra.com pass=hunter2'); } } });
    const r = await call(req(), deps);
    expect(r.status).toBe(502); expect(JSON.stringify(r.body)).not.toContain('535'); expect(log).toHaveBeenCalledWith('mail_failed', expect.objectContaining({ reference: 'REF12345' }));
  });
});

describe('contact API: spam protection', () => {
  it('silently drops honeypot submissions', async () => { const { deps, mailer } = setup(); const r = await call(req({ ...good, website: 'http://spam' }), deps); expect(r.status).toBe(200); expect(r.body.ok).toBe(true); expect(mailer.outbox).toHaveLength(0); });
  it('silently drops forms filled faster than a person can', async () => {
    const { deps, mailer } = setup();
    for (const elapsedMs of [10, 2999, undefined, '9000']) expect((await call(req({ ...good, elapsedMs }), deps)).status).toBe(200);
    expect(mailer.outbox).toHaveLength(0);
    await call(req({ ...good, elapsedMs: 3000 }), deps); expect(mailer.outbox).toHaveLength(1);
  });
  it('rate limits per visitor and says when to retry', async () => {
    const { deps } = setup({ limiter: memoryLimiter(2, 600, () => 0) });
    expect((await call(req(), deps)).status).toBe(200); expect((await call(req(), deps)).status).toBe(200);
    const r = await call(req(), deps); expect(r.status).toBe(429); expect(r.res.headers.get('retry-after')).toBe('600');
    expect((await call(req(good, { 'X-Real-IP': '198.51.100.9' }), deps)).status).toBe(200);
  });
  it('counts invalid attempts toward the limit too', async () => {
    const { deps } = setup({ limiter: memoryLimiter(1, 600, () => 0) });
    await call(req('{bad'), deps); expect((await call(req(), deps)).status).toBe(429);
  });
  it('requires a valid Turnstile token when it is turned on', async () => {
    const verify = vi.fn(async (t: string) => t === 'good-token');
    const { deps, mailer } = setup({ verifyCaptcha: verify }, cfg({ TURNSTILE_SECRET_KEY: 's' }));
    expect((await call(req(good), deps)).status).toBe(400);
    expect((await call(req({ ...good, turnstileToken: 'bad' }), deps)).status).toBe(400);
    expect((await call(req({ ...good, turnstileToken: 'good-token' }), deps)).status).toBe(200);
    expect(mailer.outbox).toHaveLength(1); expect(verify).toHaveBeenLastCalledWith('good-token', '203.0.113.1');
  });
  it('fails closed if Turnstile is on but no checker exists', async () => { const { deps } = setup({}, cfg({ TURNSTILE_SECRET_KEY: 's' })); expect((await call(req({ ...good, turnstileToken: 'x' }), deps)).status).toBe(400); });
});

describe('client IP', () => {
  const r = (h: Record<string, string>) => new Request('https://x', { headers: h });
  it('prefers x-real-ip, then the first x-forwarded-for', () => {
    expect(defaultClientIp(r({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }))).toBe('1.1.1.1');
    expect(defaultClientIp(r({ 'x-forwarded-for': '2.2.2.2, 3.3.3.3' }))).toBe('2.2.2.2');
    expect(defaultClientIp(r({}))).toBe('unknown');
  });
});
