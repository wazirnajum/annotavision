import { createHash } from 'node:crypto';
export type Verdict = { allowed: boolean; retryAfter: number };
export interface RateLimiter { hit(key: string): Promise<Verdict> }

/** IP addresses are hashed before use, so they are never stored in readable form. */
export const keyFor = (ip: string) => `contact:${createHash('sha256').update(ip).digest('hex').slice(0, 32)}`;

/** Sliding window kept in this server instance's memory. */
export function memoryLimiter(max: number, windowSeconds: number, now: () => number = Date.now, maxKeys = 10_000): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    async hit(key) {
      const t = now(), w = windowSeconds * 1000;
      const recent = (hits.get(key) ?? []).filter(x => t - x < w);
      if (recent.length >= max) { hits.set(key, recent); return { allowed: false, retryAfter: Math.max(1, Math.ceil((recent[0] + w - t) / 1000)) }; }
      recent.push(t); hits.delete(key); hits.set(key, recent);
      if (hits.size > maxKeys) hits.delete(hits.keys().next().value!);
      return { allowed: true, retryAfter: 0 };
    },
  };
}

/**
 * Shared counter in Upstash Redis, so the limit holds across every serverless instance.
 * If Upstash cannot be reached, the in-memory limiter takes over instead of blocking real visitors.
 */
export function upstashLimiter(url: string, token: string, max: number, windowSeconds: number, fallback: RateLimiter, fetchFn: typeof fetch = fetch): RateLimiter {
  return {
    async hit(key) {
      try {
        const r = await fetchFn(`${url}/pipeline`, {
          method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify([['INCR', key], ['EXPIRE', key, windowSeconds, 'NX'], ['TTL', key]]), signal: AbortSignal.timeout(3000),
        });
        if (!r.ok) throw new Error(`upstash ${r.status}`);
        const [count, , ttl] = (await r.json()) as { result: number }[];
        if (typeof count?.result !== 'number') throw new Error('upstash shape');
        return count.result <= max ? { allowed: true, retryAfter: 0 } : { allowed: false, retryAfter: Math.max(1, ttl?.result ?? windowSeconds) };
      } catch { return fallback.hit(key); }
    },
  };
}
