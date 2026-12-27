import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
export default defineConfig({
  site: 'https://www.annotyra.com',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  integrations: [sitemap()],
  // Content Security Policy: Astro adds a hash for every script and style it emits, so nothing injected can run.
  security: {
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'", "img-src 'self' data:", "font-src 'self' data:", "connect-src 'self' https://formsubmit.co",
        "frame-src https://challenges.cloudflare.com", "base-uri 'self'", "form-action 'self' mailto:", "object-src 'none'",
      ],
      scriptDirective: { resources: ["'self'", 'https://challenges.cloudflare.com'] },
      styleDirective: { resources: ["'self'"] },
    },
  },
});
