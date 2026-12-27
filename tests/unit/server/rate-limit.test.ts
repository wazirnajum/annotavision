import { describe, it, expect, vi } from 'vitest';
import { memoryLimiter, upstashLimiter, keyFor } from '../../../src/server/rate-limit';
import { verifyTurnstile } from '../../../src/server/turnstile';

describe('memory rate limit', () => {
  it('allows the limit, blocks the next, and recovers after the window', async () => {
    let t = 0; const l = memoryLimiter(3, 60, () => t);
    for (let i = 0; i < 3; i++) expect((await l.hit('a')).allowed).toBe(true);
    const blocked = await l.hit('a'); expect(blocked).toEqual({ allowed: false, retryAfter: 60 });
    expect((await l.hit('b')).allowed).toBe(true);
    t = 30_000; expect((await l.hit('a')).retryAfter).toBe(30);
    t = 60_001; expect((await l.hit('a')).allowed).toBe(true);
  });
  it('does not grow without limit', async () => { const l = memoryLimiter(1, 60, () => 0, 100); for (let i = 0; i < 1000; i++) await l.hit(`k${i}`); expect((await l.hit('k0')).allowed).toBe(true); });
  it('hashes IP addresses', () => { const k = keyFor('203.0.113.7'); expect(k).toMatch(/^contact:[0-9a-f]{32}$/); expect(k).not.toContain('203'); expect(keyFor('203.0.113.7')).toBe(k); });
});

describe('Upstash rate limit', () => {
  const ok = (count: number, ttl: number) => vi.fn(async () => new Response(JSON.stringify([{ result: count }, { result: 1 }, { result: ttl }])));
  it('allows up to the limit and reports the wait after', async () => {
    const fb = memoryLimiter(1, 60);
    expect(await upstashLimiter('https://u', 't', 5, 600, fb, ok(5, 500) as unknown as typeof fetch).hit('k')).toEqual({ allowed: true, retryAfter: 0 });
    expect(await upstashLimiter('https://u', 't', 5, 600, fb, ok(6, 420) as unknown as typeof fetch).hit('k')).toEqual({ allowed: false, retryAfter: 420 });
  });
  it('sends the token and an expiry', async () => {
    const f = ok(1, 600); await upstashLimiter('https://u', 'tok', 5, 600, memoryLimiter(1, 60), f as unknown as typeof fetch).hit('k');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://u/pipeline'); expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok'); expect(JSON.parse(String(init.body))[1]).toEqual(['EXPIRE', 'k', 600, 'NX']);
  });
  it('falls back to memory when Upstash fails', async () => {
    const fb = { hit: vi.fn(async () => ({ allowed: true, retryAfter: 0 })) };
    for (const f of [async () => { throw new Error('down'); }, async () => new Response('x', { status: 500 }), async () => new Response('{}')]) await upstashLimiter('https://u', 't', 5, 600, fb, f as unknown as typeof fetch).hit('k');
    expect(fb.hit).toHaveBeenCalledTimes(3);
  });
});

describe('Turnstile check', () => {
  it('passes only on success true', async () => {
    const f = (b: unknown) => (async () => new Response(JSON.stringify(b))) as unknown as typeof fetch;
    expect(await verifyTurnstile('s', 'tok', '1.2.3.4', f({ success: true }))).toBe(true);
    expect(await verifyTurnstile('s', 'tok', '1.2.3.4', f({ success: 'true' }))).toBe(false);
    expect(await verifyTurnstile('s', 'tok', '1.2.3.4', f({ success: false }))).toBe(false);
  });
  it('fails closed on errors, empty or huge tokens', async () => {
    const boom = (async () => { throw new Error('x'); }) as unknown as typeof fetch;
    expect(await verifyTurnstile('s', 'tok', '', boom)).toBe(false);
    expect(await verifyTurnstile('s', '', '', boom)).toBe(false);
    expect(await verifyTurnstile('s', 'x'.repeat(3000), '', boom)).toBe(false);
  });
  it('sends the secret, token and IP', async () => {
    const f = vi.fn(async () => new Response('{"success":true}'));
    await verifyTurnstile('sec', 'tok', '9.9.9.9', f as unknown as typeof fetch);
    const body = (f.mock.calls[0] as unknown as [string, RequestInit])[1].body as URLSearchParams;
    expect(Object.fromEntries(body)).toEqual({ secret: 'sec', response: 'tok', remoteip: '9.9.9.9' });
  });
});
