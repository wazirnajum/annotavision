// Runs Lighthouse (mobile, throttled) on key pages and fails if any score drops below the target.
import { spawn } from 'node:child_process';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
const TARGET = { performance: 90, accessibility: 100, 'best-practices': 95, seo: 100 };
const PAGES = ['/', '/robotics-data-collection/', '/services/image-annotation/', '/pricing/', '/contact/', '/guides/coco-vs-yolo-vs-pascal-voc/'];
const server = spawn('npx', ['tsx', 'scripts/serve.ts'], { stdio: 'ignore', env: { ...process.env, PORT: '4322', QUIET: '1', SMTP_PASS: '' } });
await new Promise(r => { setTimeout(r, 4000); });
const chrome = await chromeLauncher.launch({ chromePath: process.env.CHROME_PATH, chromeFlags: ['--headless=new', '--no-sandbox'] });
let failed = false;
try {
  for (const p of PAGES) {
    const { lhr } = await lighthouse(`http://localhost:4322${p}`, { port: chrome.port, output: 'json', logLevel: 'error' });
    const s = Object.fromEntries(Object.keys(TARGET).map(k => [k, Math.round(lhr.categories[k].score * 100)]));
    const bad = Object.keys(TARGET).filter(k => s[k] < TARGET[k]); if (bad.length) failed = true;
    console.log(`${bad.length ? 'FAIL' : 'ok  '} ${p.padEnd(42)} ${Object.entries(s).map(([k, v]) => `${k} ${v}`).join('  ')}`);
    for (const k of bad) for (const a of lhr.categories[k].auditRefs.map(r => lhr.audits[r.id]).filter(a => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative').slice(0, 5)) console.log(`       ${k}: ${a.title}`);
  }
} finally { chrome.kill(); server.kill(); }
process.exit(failed ? 1 : 0);
