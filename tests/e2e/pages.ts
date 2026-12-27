import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
/** Every page in the built site, as a URL path. */
export function allPages(dir = 'dist', base = ''): string[] {
  const out: string[] = [];
  for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) out.push(...allPages(p, `${base}/${f}`)); else if (f === 'index.html') out.push(`${base}/`); }
  return out.sort();
}
export const sitemapUrls = () => [...readFileSync('dist/sitemap-0.xml', 'utf8').matchAll(/<loc>https:\/\/www\.annotyra\.com([^<]*)<\/loc>/g)].map(m => m[1]).sort();
