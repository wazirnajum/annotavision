import { describe, it, expect } from 'vitest';
import { mailtoHref, prefill } from '../../src/lib/contact';
const r = { name: ' Ana ', email: 'ana@x.com', company: '', serviceLabel: 'Image annotation', message: 'Need 5k boxes & masks?' };
describe('mailtoHref', () => {
  it('addresses the email and encodes special characters', () => {
    const h = mailtoHref('wazir@annotyra.com', r);
    expect(h.startsWith('mailto:wazir@annotyra.com?subject=Free%20sample%20request%3A%20Image%20annotation&body=')).toBe(true);
    const body = decodeURIComponent(h.split('&body=')[1]);
    expect(body).toBe('Need 5k boxes & masks?\n\nName: Ana\nEmail: ana@x.com');
  });
  it('adds the company only when given', () => { expect(decodeURIComponent(mailtoHref('a@b.c', { ...r, company: 'Acme' }))).toContain('Company: Acme'); });
  it('marks consultation requests and adds the call time', () => {
    const h = decodeURIComponent(mailtoHref('a@b.c', { ...r, kind: 'consultation', callTime: 'Mon 3 PM CET' }));
    expect(h).toContain('subject=Free consultation request: Image annotation'); expect(h).toContain('Best time for a call: Mon 3 PM CET');
    expect(decodeURIComponent(mailtoHref('a@b.c', { ...r, callTime: 'ignored' }))).not.toContain('Best time');
  });
});
describe('prefill', () => {
  const s = ['image-annotation', 'egocentric-video'];
  it('accepts known services only', () => { expect(prefill('?service=egocentric-video', s).service).toBe('egocentric-video'); expect(prefill('?service=<script>', s).service).toBeUndefined(); });
  it('reads and caps the message', () => { expect(prefill('?message=hello%20there', s).message).toBe('hello there'); expect(prefill('?message=' + 'a'.repeat(5000), s).message).toHaveLength(2000); });
  it('returns nothing for an empty query', () => { expect(prefill('', s)).toEqual({ service: undefined, message: undefined, kind: undefined }); });
});
describe('request type', () => {
  it('accepts sample or consultation only', () => { expect(prefill('?type=consultation', []).kind).toBe('consultation'); expect(prefill('?type=sample', []).kind).toBe('sample'); expect(prefill('?type=other', []).kind).toBeUndefined(); });
});

import { formSubmitPayload, formSubmitOk, newReference, MIN_FILL_MS } from '../../src/lib/contact';
import { site } from '../../src/data/site';
describe('FormSubmit delivery', () => {
  const d = { kind: 'consultation' as const, name: 'Ana\r\nBcc: x', email: 'ana@example.com', company: 'Acme', serviceLabel: 'Video annotation', message: 'Track 200 clips', callTime: 'Tue 10 AM' };
  it('uses the old site FormSubmit address over HTTPS', () => { expect(site.formEndpoint).toBe('https://formsubmit.co/ajax/wazir@annotyra.com'); });
  it('builds the fields FormSubmit expects', () => {
    const p = formSubmitPayload(d, 'AB12CD34', '');
    expect(p).toMatchObject({ _template: 'table', _captcha: 'false', _honey: '', Request: 'Free consultation', email: 'ana@example.com', Service: 'Video annotation', Company: 'Acme', 'Best time for a call': 'Tue 10 AM', message: 'Track 200 clips', Reference: 'AB12CD34' });
    expect(p._subject).toBe('[Annotyra] Free consultation request from Ana Bcc: x'); expect(p._subject).not.toMatch(/[\r\n]/);
  });
  it('leaves out empty company and the call time for samples, and passes the honeypot through', () => {
    const p = formSubmitPayload({ ...d, kind: 'sample', company: '' }, 'R', 'bot-text');
    expect(p).not.toHaveProperty('Company'); expect(p).not.toHaveProperty('Best time for a call'); expect(p._honey).toBe('bot-text'); expect(p.Request).toBe('Free sample');
  });
  it('accepts only a real success answer', () => {
    expect(formSubmitOk(200, { success: 'true' })).toBe(true); expect(formSubmitOk(200, { success: true })).toBe(true);
    expect(formSubmitOk(200, { success: 'false', message: 'This form needs Activation.' })).toBe(false);
    expect(formSubmitOk(500, { success: 'true' })).toBe(false); expect(formSubmitOk(200, null)).toBe(false); expect(formSubmitOk(200, 'ok')).toBe(false);
  });
  it('makes 8-character references', () => { expect(newReference(new Uint8Array([0, 15, 171, 255]))).toBe('000FABFF'); expect(newReference()).toMatch(/^[0-9A-F]{8}$/); expect(MIN_FILL_MS).toBe(3000); });
});
