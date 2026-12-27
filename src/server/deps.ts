import { loadConfig } from './config';
import type { Deps } from './contact';
import { smtpMailer } from './mailer';
import { memoryLimiter, upstashLimiter } from './rate-limit';
import { verifyTurnstile } from './turnstile';

/** Builds the live dependencies from environment variables. Logs never include form contents. */
export function createDeps(env: Record<string, string | undefined>): Deps {
  const log = (event: string, data: Record<string, unknown> = {}) => console.info(JSON.stringify({ at: new Date().toISOString(), scope: 'contact', event, ...data }));
  const loaded = loadConfig(env);
  if ('problems' in loaded) return { configProblems: loaded.problems, mailer: { async send() { throw new Error('not configured'); } }, limiter: memoryLimiter(1, 60), log };
  const { config } = loaded;
  const memory = memoryLimiter(config.rateLimit.max, config.rateLimit.windowSeconds);
  return {
    config, log,
    mailer: smtpMailer(config.mail),
    limiter: config.upstash ? upstashLimiter(config.upstash.url, config.upstash.token, config.rateLimit.max, config.rateLimit.windowSeconds, memory) : memory,
    verifyCaptcha: config.turnstileSecret ? (token, ip) => verifyTurnstile(config.turnstileSecret!, token, ip) : undefined,
  };
}
