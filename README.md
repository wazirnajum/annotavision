# Annotyra website

Marketing website for Annotyra (robotics data collection, data annotation and MLOps), with a secure contact API.

| Part | Technology |
| --- | --- |
| Frontend | Astro 7 + TypeScript, static pages, no framework runtime |
| Form delivery | FormSubmit.co (`site.formEndpoint` in `src/data/site.ts`, the address the old site used); browser-side validation, honeypot and minimum fill time |
| Backend (optional) | TypeScript Vercel Function (`api/contact.ts`) for sending through your own GoDaddy mailbox: set `formEndpoint` to `''` and add the SMTP variables below |
| Hosting | Vercel (pages on the CDN, API as a serverless function) |
| Email | Your GoDaddy mailbox over SMTP |
| Tests | Vitest (unit and SMTP integration), Playwright (browser, accessibility, security, 18 screen sizes), html-validate, Lighthouse, npm audit |

Requires Node.js 22.12 or newer.

## Run it on your computer

```bash
npm install
npm run build
npm start            # http://localhost:4321, emails are kept in memory and printed
```

To send real emails locally, copy `.env.example` to `.env`, fill in `SMTP_PASS`, and run `npm start` again.
For live editing of pages use `npm run dev` (the contact API is not available in that mode).

## Tests

```bash
npx playwright install chromium   # first time only
npm run test:all                  # everything below, in order
```

| Command | What it checks |
| --- | --- |
| `npm test` | Unit tests for the animations, estimator, content, validation, email building, rate limits, Turnstile, settings and the API handler, plus real email delivery to a local TLS mail server |
| `npm run build` | Type checks every file (`astro check`), then builds the site |
| `npm run test:html` | Valid HTML on every page; inline styles are forbidden |
| `npm run test:e2e` | Every page in a real browser: SEO tags, links, accessibility (axe), keyboard use, 18 screen sizes, demo box accuracy, contact form end to end, CSP, security headers, API abuse cases |
| `npm run test:lighthouse` | Performance, accessibility, best practices and SEO scores on key pages |
| `npm run test:audit` | Known vulnerabilities in production packages |

GitHub runs all of them on every push (`.github/workflows/ci.yml`).

## Deploy to Vercel

1. **Put the code on GitHub.** Create a private repository and push this folder to it.
2. **Import it in Vercel.** At vercel.com choose *Add New → Project*, pick the repository. Vercel detects Astro; keep the defaults.
3. **Optional: send through your own mailbox instead of FormSubmit.** Set `formEndpoint: ''` in `src/data/site.ts`, then add environment variables in *Project → Settings → Environment Variables* (Production and Preview):

   | Name | Value |
   | --- | --- |
   | `SMTP_USER` | `wazir@annotyra.com` |
   | `SMTP_PASS` | your mailbox password (or app password) |
   | `SMTP_HOST` / `SMTP_PORT` | only if you use Microsoft 365 from GoDaddy: `smtp.office365.com` / `587` |

   Optional: `MAIL_TO`, `TURNSTILE_SECRET_KEY` + `PUBLIC_TURNSTILE_SITE_KEY`, `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`, `PUBLIC_GOOGLE_VERIFICATION`. See `.env.example`.
4. **Deploy**, then open the preview address and send yourself a test request from the contact page.
5. **Connect the domain.** In *Project → Settings → Domains* add `annotyra.com` and `www.annotyra.com`. Vercel shows the DNS records to add at GoDaddy.
   **Only change the records Vercel asks for (A and CNAME). Do not touch MX, TXT (SPF/DKIM) or other email records, or your email will stop working.**
6. In Google Search Console, add the site and submit `https://www.annotyra.com/sitemap-index.xml`.

### Which GoDaddy email do you have?
- **Professional Email (Titan):** the defaults already work: `smtpout.secureserver.net`, port 465, SSL.
- **Microsoft 365 from GoDaddy:** set `SMTP_HOST=smtp.office365.com` and `SMTP_PORT=587`, then turn on *SMTP Authentication* for the mailbox in the GoDaddy Email & Office Dashboard. If multi-factor sign-in is on, create an app password and use it as `SMTP_PASS`.

If a test request fails, Vercel's *Logs* show `mail_failed` with the reason (for example a wrong password); form contents are never logged.

## Edit content
- Contact details: `src/data/site.ts`
- Services: `src/data/services.ts` · Industries: `src/data/industries.ts` · Prices: `src/data/pricing.ts`
- Guides: `src/content/guides/*.md`

## Project layout
```
api/contact.ts          Vercel Function entry
src/server/             Contact handler, settings, email, mailer, rate limit, Turnstile
src/lib/                Code shared by browser and server (validation, estimator, animations)
src/pages/, src/components/, src/layouts/   Website
scripts/serve.ts        Local server that mirrors Vercel (headers, redirects, API)
tests/                  unit/, integration/, e2e/
```
See `SECURITY.md` for how the site is protected.
