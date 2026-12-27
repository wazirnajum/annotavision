import { contactSchema, fieldErrors } from '../lib/contact-schema';
import { services } from '../data/services';
import { site } from '../data/site';
import type { Config } from './config';
import { buildEmail } from './email';
import type { Mailer } from './mailer';
import { keyFor, type RateLimiter } from './rate-limit';

export type Deps = {
  config?: Config; configProblems?: string[];
  mailer: Mailer; limiter: RateLimiter;
  verifyCaptcha?: (token: string, ip: string) => Promise<boolean>;
  now?: () => number; reference?: () => string;
  clientIp?: (req: Request) => string;
  log?: (event: string, data?: Record<string, unknown>) => void;
};
export const MAX_BODY_BYTES = 16_384;
const FALLBACK = `Please email us at ${site.email} instead.`;

const json = (status: number, body: Record<string, unknown>, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });

/** On Vercel, x-real-ip and x-forwarded-for are set by Vercel itself and cannot be faked by the visitor. */
export const defaultClientIp = (req: Request) => req.headers.get('x-real-ip')?.trim() || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';

export async function handleContact(req: Request, deps: Deps): Promise<Response> {
  const now = deps.now ?? Date.now, log = deps.log ?? (() => {});
  const reference = (deps.reference ?? (() => crypto.randomUUID().slice(0, 8).toUpperCase()))();

  if (req.method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' }, { Allow: 'POST' });
  const config = deps.config;
  if (!config) { log('config_missing', { problems: deps.configProblems }); return json(503, { ok: false, error: 'unavailable', message: `The form is not available right now. ${FALLBACK}` }); }

  if (!/^application\/json(\s*;|$)/i.test(req.headers.get('content-type') ?? '')) return json(415, { ok: false, error: 'unsupported_media_type' });
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too_large' });

  // Only our own pages may post here. Browsers always send Origin on a cross-site POST, so this also stops CSRF.
  const origin = req.headers.get('origin');
  const site_ = req.headers.get('sec-fetch-site');
  if (!origin || !config.allowedOrigins.includes(origin) || (site_ && site_ !== 'same-origin')) { log('origin_rejected', { origin }); return json(403, { ok: false, error: 'forbidden' }); }

  const ip = (deps.clientIp ?? defaultClientIp)(req);
  const verdict = await deps.limiter.hit(keyFor(ip));
  if (!verdict.allowed) { log('rate_limited'); return json(429, { ok: false, error: 'rate_limited', message: `Too many requests from your network. Please wait a few minutes, or email us at ${site.email}.` }, { 'Retry-After': String(verdict.retryAfter) }); }

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too_large' });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: 'bad_json' }); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json(400, { ok: false, error: 'bad_json' });
  const b = body as Record<string, unknown>;

  // Spam traps. Bots get the same answer as people, so they cannot learn what gave them away.
  if (typeof b.website === 'string' && b.website.trim() !== '') { log('spam_honeypot', { reference }); return json(200, { ok: true, reference }); }
  if (config.minFillMs > 0 && !(typeof b.elapsedMs === 'number' && b.elapsedMs >= config.minFillMs)) { log('spam_too_fast', { reference }); return json(200, { ok: true, reference }); }

  const parsed = contactSchema.safeParse(b);
  if (!parsed.success) return json(422, { ok: false, error: 'validation', fieldErrors: fieldErrors(parsed.error) });

  if (config.turnstileSecret) {
    const human = await (deps.verifyCaptcha ?? (async () => false))(typeof b.turnstileToken === 'string' ? b.turnstileToken : '', ip);
    if (!human) return json(400, { ok: false, error: 'captcha', message: 'Please complete the security check and send again.' });
  }

  const data = parsed.data;
  const serviceName = services.find(s => s.slug === data.service)?.name ?? data.service;
  try {
    await deps.mailer.send(buildEmail(data, serviceName, { receivedAt: new Date(now()), reference }));
  } catch (e) {
    log('mail_failed', { reference, reason: e instanceof Error ? e.message.slice(0, 120) : 'unknown' });
    return json(502, { ok: false, error: 'mail_failed', message: `Your request could not be sent. ${FALLBACK}` });
  }
  log('sent', { reference, kind: data.kind });
  return json(200, { ok: true, reference });
}
