import { describe, it, expect } from 'vitest';
import { loadConfig } from '../../../src/server/config';
const base = { SMTP_USER: 'wazir@annotyra.com', SMTP_PASS: 'secret' };

describe('settings', () => {
  it('uses GoDaddy SSL defaults', () => {
    const r = loadConfig(base); if (!('config' in r)) throw new Error('expected config');
    expect(r.config.mail).toMatchObject({ host: 'smtpout.secureserver.net', port: 465, secure: true, to: 'wazir@annotyra.com', from: 'wazir@annotyra.com' });
    expect(r.config.allowedOrigins).toEqual(['https://www.annotyra.com', 'https://annotyra.com']);
    expect(r.config).toMatchObject({ rateLimit: { max: 5, windowSeconds: 600 }, minFillMs: 3000, turnstileSecret: undefined, upstash: undefined });
  });
  it('uses STARTTLS on port 587', () => { const r = loadConfig({ ...base, SMTP_PORT: '587' }); expect('config' in r && r.config.mail.secure).toBe(false); });
  it('names the missing or invalid settings', () => {
    const r = loadConfig({ SMTP_USER: 'not-an-email', SMTP_PORT: 'abc' });
    expect('problems' in r && r.problems.sort()).toEqual(['SMTP_PASS', 'SMTP_PORT', 'SMTP_USER']);
  });
  it('ignores empty values', () => { const r = loadConfig({ ...base, MAIL_TO: '', TURNSTILE_SECRET_KEY: ' ' }); expect('config' in r && r.config.mail.to).toBe('wazir@annotyra.com'); expect('config' in r && r.config.turnstileSecret).toBeUndefined(); });
  it('allows Vercel preview addresses only outside production', () => {
    const prev = loadConfig({ ...base, VERCEL_ENV: 'preview', VERCEL_URL: 'annotyra-abc.vercel.app' });
    const prod = loadConfig({ ...base, VERCEL_ENV: 'production', VERCEL_URL: 'annotyra-abc.vercel.app' });
    expect('config' in prev && prev.config.allowedOrigins).toContain('https://annotyra-abc.vercel.app');
    expect('config' in prod && prod.config.allowedOrigins).not.toContain('https://annotyra-abc.vercel.app');
  });
  it('accepts a custom origin list and strips trailing slashes', () => { const r = loadConfig({ ...base, ALLOWED_ORIGINS: 'https://a.com/, https://b.com' }); expect('config' in r && r.config.allowedOrigins).toEqual(['https://a.com', 'https://b.com']); });
  it('turns on Upstash only when both values are set', () => {
    expect('config' in loadConfig({ ...base, UPSTASH_REDIS_REST_URL: 'https://x.upstash.io' }) && (loadConfig({ ...base, UPSTASH_REDIS_REST_URL: 'https://x.upstash.io' }) as { config: { upstash?: unknown } }).config.upstash).toBeUndefined();
    const r = loadConfig({ ...base, UPSTASH_REDIS_REST_URL: 'https://x.upstash.io/', UPSTASH_REDIS_REST_TOKEN: 't' }); expect('config' in r && r.config.upstash).toEqual({ url: 'https://x.upstash.io', token: 't' });
    expect('problems' in loadConfig({ ...base, UPSTASH_REDIS_REST_URL: 'http://insecure.io' })).toBe(true);
  });
});
