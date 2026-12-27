import { z } from 'zod';

const email = z.email();
const envSchema = z.object({
  SMTP_HOST: z.string().default('smtpout.secureserver.net'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_SECURE: z.enum(['true', 'false']).optional(),
  SMTP_USER: email,
  SMTP_PASS: z.string().min(1),
  MAIL_TO: email.default('wazir@annotyra.com'),
  MAIL_FROM: email.optional(),
  ALLOWED_ORIGINS: z.string().default('https://www.annotyra.com,https://annotyra.com'),
  VERCEL_URL: z.string().optional(),
  VERCEL_BRANCH_URL: z.string().optional(),
  VERCEL_ENV: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.url({ protocol: /^https$/ }).optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(5),
  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(10).default(600),
  MIN_FILL_MS: z.coerce.number().int().min(0).default(3000),
});

export type Config = {
  mail: { host: string; port: number; secure: boolean; user: string; pass: string; to: string; from: string };
  allowedOrigins: string[];
  turnstileSecret?: string;
  upstash?: { url: string; token: string };
  rateLimit: { max: number; windowSeconds: number };
  minFillMs: number;
};

/** Reads settings from environment variables. Returns the names of missing or invalid ones instead of throwing. */
export function loadConfig(env: Record<string, string | undefined>): { config: Config } | { problems: string[] } {
  const present = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v.trim() !== ''));
  const r = envSchema.safeParse(present);
  if (!r.success) return { problems: [...new Set(r.error.issues.map(i => String(i.path[0])))] };
  const e = r.data;
  const origins = e.ALLOWED_ORIGINS.split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
  // Vercel preview deployments get their own address; allow it so previews can be tested. Never in production.
  if (e.VERCEL_ENV !== 'production') for (const host of [e.VERCEL_URL, e.VERCEL_BRANCH_URL]) if (host) origins.push(`https://${host}`);
  return {
    config: {
      mail: { host: e.SMTP_HOST, port: e.SMTP_PORT, secure: e.SMTP_SECURE ? e.SMTP_SECURE === 'true' : e.SMTP_PORT === 465, user: e.SMTP_USER, pass: e.SMTP_PASS, to: e.MAIL_TO, from: e.MAIL_FROM ?? e.SMTP_USER },
      allowedOrigins: [...new Set(origins)],
      turnstileSecret: e.TURNSTILE_SECRET_KEY,
      upstash: e.UPSTASH_REDIS_REST_URL && e.UPSTASH_REDIS_REST_TOKEN ? { url: e.UPSTASH_REDIS_REST_URL.replace(/\/$/, ''), token: e.UPSTASH_REDIS_REST_TOKEN } : undefined,
      rateLimit: { max: e.RATE_LIMIT_MAX, windowSeconds: e.RATE_LIMIT_WINDOW_SECONDS },
      minFillMs: e.MIN_FILL_MS,
    },
  };
}
