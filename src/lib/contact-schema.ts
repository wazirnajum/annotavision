// One set of rules for the contact form, used by the browser (instant feedback)
// and by the server (the check that counts). Never trust only the browser.
import { z } from 'zod';
// No runtime code generation: keeps the strict Content Security Policy intact (no 'unsafe-eval').
z.config({ jitless: true });
import { services } from '../data/services';

export const SERVICE_SLUGS = services.map(s => s.slug) as [string, ...string[]];
export const LIMITS = { name: 100, email: 254, company: 120, message: 5000, callTime: 120 } as const;

// Control characters other than tab and newlines are removed; they have no place in a message
// and are a common trick to break headers or logs.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const missingToEmpty = (v: unknown) => (v === undefined || v === null ? '' : v);

function text(max: number, opts: { min?: number; minMsg?: string; singleLine?: boolean } = {}) {
  return z.preprocess(missingToEmpty, z
    .string({ error: 'Enter text here.' })
    .transform(v => { let s = v.replace(CONTROL, ''); if (opts.singleLine) s = s.replace(/[\r\n\t]+/g, ' '); return s.trim(); })
    .pipe(z.string().min(opts.min ?? 0, opts.minMsg ?? 'This field is required.').max(max, `Keep this under ${max} characters.`)));
}

export const contactSchema = z.object({
  kind: z.enum(['sample', 'consultation'], { error: 'Choose a free sample or a free consultation.' }),
  name: text(LIMITS.name, { min: 1, minMsg: 'Enter your name.', singleLine: true }),
  email: z.preprocess(missingToEmpty, z.string().trim().toLowerCase().max(LIMITS.email, 'Enter a shorter email address.').pipe(z.email('Enter a valid email address, like name@company.com.'))),
  company: text(LIMITS.company, { singleLine: true }),
  service: z.enum(SERVICE_SLUGS, { error: 'Choose a service.' }),
  message: text(LIMITS.message, { min: 10, minMsg: 'Tell us a little more: at least 10 characters.' }),
  callTime: text(LIMITS.callTime, { singleLine: true }),
});
export type ContactInput = z.infer<typeof contactSchema>;

/** First error message for each field, ready to show next to that field. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) { const key = String(issue.path[0] ?? 'form'); out[key] ??= issue.message; }
  return out;
}
