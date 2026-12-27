# Security

## How the website is protected

| Risk | Protection | Where |
| --- | --- | --- |
| Injected scripts (XSS) | Strict Content Security Policy with a SHA-256 hash for every script and style; no `unsafe-inline`, no `unsafe-eval`, no inline `style` attributes | `astro.config.mjs` |
| HTML in a message reaching your inbox | Every value the visitor types is escaped in the HTML email | `src/server/email.ts` |
| Email header injection | One-line fields lose line breaks and control characters; the visitor's address is only ever `Reply-To`, never `From` | `src/lib/contact-schema.ts`, `src/server/email.ts` |
| Other sites posting the form (CSRF) | `Origin` must match your domain, `Sec-Fetch-Site` must be same-origin, body must be JSON | `src/server/contact.ts` |
| Spam bots | Hidden honeypot field (also sent to FormSubmit as `_honey`), minimum time to fill the form, optional Cloudflare Turnstile with the own-mailbox backend | `src/pages/contact/index.astro`, `src/server/contact.ts` |
| Where form data goes | FormSubmit.co over HTTPS, the only outside address the page may contact (`connect-src`); disclosed in the privacy policy | `astro.config.mjs` |
| Flooding | 5 requests per visitor per 10 minutes (memory, or Upstash Redis across servers); IPs are hashed | `src/server/rate-limit.ts` |
| Oversized requests | 16 KB body limit, field length limits | `src/server/contact.ts` |
| Attachments or file reads through the mailer | `disableFileAccess` and `disableUrlAccess`; nodemailer 11 | `src/server/mailer.ts` |
| Mail sent unencrypted or to a fake server | TLS 1.2+, certificate always verified, password never sent before encryption | `src/server/mailer.ts` |
| Clickjacking | `X-Frame-Options: DENY`, `frame-ancestors 'none'` | `vercel.json` |
| Downgrade to HTTP | HSTS (1 year) | `vercel.json` |
| Leaking details | Errors never show server messages; logs contain no form content | `src/server/contact.ts` |
| Secrets in code | Settings only through environment variables; `.env` is git-ignored | `.env.example` |
| Vulnerable packages | `npm audit` in CI; currently 0 known vulnerabilities | `.github/workflows/ci.yml` |

## Reporting a problem
Email wazir@annotyra.com with details. Please do not open a public issue for security problems.
