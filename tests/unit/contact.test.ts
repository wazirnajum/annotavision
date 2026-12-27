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
