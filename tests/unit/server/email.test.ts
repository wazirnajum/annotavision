import { describe, it, expect } from 'vitest';
import { buildEmail, escapeHtml, oneLine } from '../../../src/server/email';
const d = { kind: 'consultation' as const, name: 'Ana <b>Silva</b>', email: 'ana@example.com', company: 'Acme & Co', service: 'image-annotation', message: '<script>alert(1)</script>\nSecond line', callTime: 'Tue 10 AM' };
const meta = { receivedAt: new Date('2026-12-25T10:30:00Z'), reference: 'AB12CD34' };

describe('notification email', () => {
  const m = buildEmail(d, 'Image annotation', meta);
  it('escapes everything the visitor typed in the HTML version', () => {
    expect(m.html).not.toContain('<script>'); expect(m.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(m.html).not.toContain('<b>Silva</b>'); expect(m.html).toContain('Acme &amp; Co');
  });
  it('keeps the plain text version readable', () => { expect(m.text).toContain('Message:\n<script>alert(1)</script>\nSecond line'); expect(m.text).toContain('Best time for a call: Tue 10 AM'); expect(m.text).toContain('Reference: AB12CD34'); expect(m.text).toContain('Received: 2026-12-25 10:30 UTC'); });
  it('sets reply-to to the visitor and a one-line subject', () => { expect(m.replyTo).toBe('ana@example.com'); expect(m.subject).toBe('[Annotyra] Free consultation request from Ana <b>Silva</b>'); expect(m.subject).not.toMatch(/[\r\n]/); });
  it('leaves out empty optional rows and the call time for samples', () => {
    const s = buildEmail({ ...d, kind: 'sample', company: '' }, 'Image annotation', meta);
    expect(s.text).not.toContain('Company:'); expect(s.text).not.toContain('Best time'); expect(s.subject).toContain('Free sample request');
  });
  it('caps the subject length', () => { expect(buildEmail({ ...d, name: 'x'.repeat(500) }, 'X', meta).subject.length).toBeLessThanOrEqual(180); });
});
describe('helpers', () => {
  it('escapeHtml covers all five characters', () => { expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;'); });
  it('oneLine removes every kind of line break', () => { expect(oneLine('a\r\nb\nc\u2028d   e')).toBe('a b c d e'); });
});
