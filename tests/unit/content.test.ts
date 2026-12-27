import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { services, pathOf } from '../../src/data/services';
import { industries } from '../../src/data/industries';
import { site, generalFaqs, leadership } from '../../src/data/site';
const seo = (title: string, desc: string) => { expect(`${title} | Annotyra`.length, title).toBeLessThanOrEqual(62); expect(desc.length, desc).toBeGreaterThanOrEqual(70); expect(desc.length, desc).toBeLessThanOrEqual(160); };

describe('services', () => {
  it('have unique slugs and titles', () => { expect(new Set(services.map(s => s.slug)).size).toBe(services.length); expect(new Set(services.map(s => s.title)).size).toBe(services.length); });
  it('have search-friendly titles and descriptions', () => { for (const s of services) seo(s.title, s.description); });
  it('link only to services that exist, never to themselves', () => { for (const s of services) for (const r of s.related) { expect(services.some(x => x.slug === r), `${s.slug} -> ${r}`).toBe(true); expect(r).not.toBe(s.slug); } });
  it('are complete', () => { for (const s of services) { expect(s.items.length).toBeGreaterThanOrEqual(3); expect(s.faqs.length).toBeGreaterThan(0); for (const k of ['send', 'get', 'quality', 'intro'] as const) expect(s[k].length).toBeGreaterThan(20); } });
  it('build URLs in the right section', () => { expect(pathOf(services.find(s => s.slug === 'egocentric-video')!)).toBe('/robotics-data-collection/egocentric-video/'); expect(pathOf(services.find(s => s.slug === 'image-annotation')!)).toBe('/services/image-annotation/'); });
  it('slugs are URL safe', () => { for (const s of [...services, ...industries]) expect(s.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/); });
});
describe('industries', () => {
  it('are unique, complete and search-friendly', () => { expect(new Set(industries.map(i => i.slug)).size).toBe(industries.length); for (const i of industries) { seo(i.title, i.description); expect(i.uses.length).toBe(4); expect(i.faqs.length).toBeGreaterThan(0); } });
  it('use real services', () => { for (const i of industries) for (const s of i.services) expect(services.some(x => x.slug === s), `${i.slug} -> ${s}`).toBe(true); });
});
describe('site details', () => {
  it('has valid contact details', () => { expect(site.email).toMatch(/^[^@\s]+@annotyra\.com$/); expect(site.whatsapp).toBe(`https://wa.me/${site.phone.replace(/\D/g, '')}`); expect(site.url).toBe('https://www.annotyra.com'); });
  it('lists the leadership and a valid Upwork agency link', () => {
    expect(leadership.map(p => p.role)).toEqual(['CEO', 'QA lead', 'Business manager']);
    expect(site.upworkAgency).toMatch(/^https:\/\/www\.upwork\.com\/agencies\/\d+\/$/);
    expect(site.profiles.map(p => p.url)).toContain(site.upworkAgency);
  });
  it('FAQs are unique questions', () => { expect(new Set(generalFaqs.map(f => f.q)).size).toBe(generalFaqs.length); });
});
describe('guides', () => {
  const dir = 'src/content/guides', files = readdirSync(dir);
  it('each has valid front matter pointing to a real page', () => {
    const real = new Set(['/robotics-data-collection/', '/services/', ...services.map(pathOf)]);
    for (const f of files) {
      const fm = readFileSync(`${dir}/${f}`, 'utf8').match(/^---\n([\s\S]*?)\n---/)![1];
      const get = (k: string) => fm.match(new RegExp(`^${k}: (.*)$`, 'm'))?.[1] ?? '';
      seo(get('title'), get('description')); expect(Number.isNaN(Date.parse(get('date')))).toBe(false); expect(real.has(get('service')), get('service')).toBe(true);
    }
  });
});
describe('redirects from the old site', () => {
  const lines = readFileSync('public/_redirects', 'utf8').trim().split('\n').map(l => l.split(' '));
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')).redirects as { source: string; destination: string }[];
  it('cover every old page with a permanent redirect', () => { for (const p of ['index', 'services', 'portfolio', 'team', 'contact', 'privacy-policy']) expect(lines.some(([s, , c]) => s === `/${p}.html` && c === '301')).toBe(true); });
  it('agree between Netlify and Vercel', () => { expect(vercel.map(r => [r.source, r.destination])).toEqual(lines.map(([s, d]) => [s, d])); });
  it('are mirrored in .htaccess', () => { const h = readFileSync('public/.htaccess', 'utf8'); for (const [s, d] of lines) { expect(h).toContain(s.slice(1).replace('.', '\\.')); expect(h).toContain(`RewriteRule ^ ${d} [R=301,L]`); } });
});
