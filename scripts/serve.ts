// Local server that behaves like Vercel: serves dist/, applies vercel.json headers and redirects,
// and runs the real contact handler at /api/contact. Emails are kept in memory unless SMTP_PASS is set.
//   npx tsx scripts/serve.ts          (after npm run build)
import { createServer, type IncomingMessage } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { handleContact, type Deps } from '../src/server/contact';
import { loadConfig } from '../src/server/config';
import { createDeps } from '../src/server/deps';
import { memoryMailer } from '../src/server/mailer';
import { memoryLimiter } from '../src/server/rate-limit';

const PORT = Number(process.env.PORT ?? 4321), ROOT = join(process.cwd(), 'dist'), TEST = process.env.TEST_MODE === '1';
const vercel = JSON.parse(await readFile('vercel.json', 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[]; redirects: { source: string; destination: string }[] };
const toRegex = (src: string) => new RegExp(`^${src.replace(/\(\.\*\)/g, '(.*)')}$`);
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain', '.woff2': 'font/woff2', '.json': 'application/json', '.ico': 'image/x-icon' };

let deps: Deps;
const mailer = memoryMailer();
if (process.env.SMTP_PASS) deps = createDeps(process.env);
else {
  const loaded = loadConfig({ SMTP_USER: 'test@annotyra.com', ALLOWED_ORIGINS: `http://localhost:${PORT},http://127.0.0.1:${PORT}`, ...process.env, SMTP_PASS: 'unused' });
  if (!('config' in loaded)) throw new Error(loaded.problems.join(', '));
  deps = { config: loaded.config, mailer, limiter: memoryLimiter(loaded.config.rateLimit.max, loaded.config.rateLimit.windowSeconds), log: (e, d) => process.env.QUIET ? 0 : console.log('[contact]', e, d ?? '') };
}
// Tests can pretend to be different visitors. Never used on Vercel.
if (TEST) deps.clientIp = req => req.headers.get('x-test-ip') ?? '127.0.0.1';

async function body(req: IncomingMessage) { const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer); return Buffer.concat(parts); }

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`), path = decodeURIComponent(url.pathname);
  const extra: Record<string, string> = {};
  for (const rule of vercel.headers) if (toRegex(rule.source).test(path)) for (const h of rule.headers) extra[h.key] = h.value;
  const send = (status: number, data: string | Buffer, headers: Record<string, string> = {}) => { res.writeHead(status, { ...extra, ...headers }); res.end(data); };

  if (/^\/api\/contact\/?$/.test(path)) {
    const r = await handleContact(new Request(url, { method: req.method, headers: req.headers as Record<string, string>, body: ['GET', 'HEAD'].includes(req.method ?? 'GET') ? undefined : await body(req) }), deps);
    return send(r.status, Buffer.from(await r.arrayBuffer()), Object.fromEntries(r.headers));
  }
  if (TEST && path === '/__outbox') {
    if (req.method === 'DELETE') mailer.outbox.length = 0;
    return send(200, JSON.stringify(mailer.outbox), { 'Content-Type': 'application/json' });
  }
  const redirect = vercel.redirects.find(r => r.source === path);
  if (redirect) return send(308, '', { Location: redirect.destination });

  const safe = normalize(path).replace(/^(\.\.[/\\])+/, '');
  let file = join(ROOT, safe);
  if (!file.startsWith(ROOT)) return send(400, 'Bad request');
  try {
    const s = await stat(file);
    if (s.isDirectory()) { if (!path.endsWith('/')) return send(308, '', { Location: `${path}/${url.search}` }); file = join(file, 'index.html'); }
    return send(200, await readFile(file), { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  } catch {
    return send(404, await readFile(join(ROOT, '404.html')), { 'Content-Type': TYPES['.html'] });
  }
}).listen(PORT, () => console.log(`Annotyra running at http://localhost:${PORT}${process.env.SMTP_PASS ? ' (real email)' : ' (emails kept in memory)'}`));
