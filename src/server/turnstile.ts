/** Checks a Cloudflare Turnstile token. Any failure, including a timeout, counts as "not human". */
export async function verifyTurnstile(secret: string, token: string, ip: string, fetchFn: typeof fetch = fetch): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== 'unknown') body.set('remoteip', ip);
  try {
    const r = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(5000) });
    const j = (await r.json()) as { success?: unknown };
    return j.success === true;
  } catch { return false; }
}
