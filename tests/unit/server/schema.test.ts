import { describe, it, expect } from 'vitest';
import { contactSchema, fieldErrors, LIMITS } from '../../../src/lib/contact-schema';
const ok = { kind: 'sample', name: 'Ana Silva', email: 'Ana@Example.com ', company: '', service: 'image-annotation', message: 'We need 5,000 images labeled.', callTime: '' };

describe('contact form rules', () => {
  it('accepts a normal request and tidies it', () => {
    const r = contactSchema.parse(ok);
    expect(r.email).toBe('ana@example.com'); expect(r.name).toBe('Ana Silva');
  });
  it('treats missing optional fields as empty', () => { const { company, callTime, ...rest } = ok; void company; void callTime; expect(contactSchema.parse(rest)).toMatchObject({ company: '', callTime: '' }); });
  it('rejects bad input with a message for each field', () => {
    const r = contactSchema.safeParse({ kind: 'spam', name: ' ', email: 'not-mail', service: 'nope', message: 'short' });
    expect(r.success).toBe(false);
    const e = fieldErrors(r.error!);
    expect(Object.keys(e).sort()).toEqual(['email', 'kind', 'message', 'name', 'service']);
    expect(e.email).toMatch(/valid email/); expect(e.message).toMatch(/at least 10/);
  });
  it('enforces length limits', () => {
    for (const [k, max] of Object.entries(LIMITS)) {
      if (k === 'email') continue;
      const r = contactSchema.safeParse({ ...ok, [k]: 'x'.repeat(max + 1) });
      expect(r.success, k).toBe(false);
    }
    expect(contactSchema.safeParse({ ...ok, email: `${'a'.repeat(250)}@x.com` }).success).toBe(false);
  });
  it('removes control characters and keeps one-line fields on one line', () => {
    const r = contactSchema.parse({ ...ok, name: 'Ana\r\nBcc: evil@x.com\u0007', company: 'A\tB', message: 'Line one\nLine two\u0000 ok' });
    expect(r.name).toBe('Ana Bcc: evil@x.com'); expect(r.company).toBe('A B'); expect(r.message).toBe('Line one\nLine two ok');
  });
  it('rejects values of the wrong type', () => { expect(contactSchema.safeParse({ ...ok, name: ['x'] }).success).toBe(false); expect(contactSchema.safeParse({ ...ok, message: { $gt: '' } }).success).toBe(false); });
});
