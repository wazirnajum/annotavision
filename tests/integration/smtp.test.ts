// Sends real emails through the production mail code to a local TLS mail server.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { SMTPServer } from 'smtp-server';
import { simpleParser, type ParsedMail } from 'mailparser';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { smtpMailer } from '../../src/server/mailer';
import { buildEmail } from '../../src/server/email';
import { handleContact } from '../../src/server/contact';
import { loadConfig } from '../../src/server/config';
import { memoryLimiter } from '../../src/server/rate-limit';

const dir = mkdtempSync(join(tmpdir(), 'smtp-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(dir, 'k.pem'), '-out', join(dir, 'c.pem'), '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
const key = readFileSync(join(dir, 'k.pem')), cert = readFileSync(join(dir, 'c.pem'));
const received: { mail: ParsedMail; user?: string; secure: boolean }[] = [];
const PORT = 24650;
const server = new SMTPServer({
  secure: true, key, cert, authMethods: ['PLAIN', 'LOGIN'], disabledCommands: [],
  onAuth(auth, _s, cb) { return auth.username === 'wazir@annotyra.com' && auth.password === 'right-pass' ? cb(null, { user: auth.username }) : cb(new Error('535 Invalid login')); },
  onData(stream, session, cb) { simpleParser(stream).then(mail => { received.push({ mail, user: session.user as string | undefined, secure: session.secure }); cb(); }, cb); },
});
const mailCfg = (pass = 'right-pass') => ({ host: 'localhost', port: PORT, secure: true, user: 'wazir@annotyra.com', pass, to: 'wazir@annotyra.com', from: 'wazir@annotyra.com' });
const input = { kind: 'sample' as const, name: 'Ana <i>S</i>', email: 'ana@example.com', company: 'Acme', service: 'image-annotation', message: '<script>x</script> 5k images', callTime: '' };

server.on('error', () => {}); // the refused-certificate test closes a connection on purpose
beforeAll(async () => { await new Promise<void>(r => server.listen(PORT, 'localhost', r)); });
afterAll(() => new Promise<void>(r => server.close(() => r())));

describe('real SMTP delivery', () => {
  it('refuses a mail server whose certificate is not trusted', async () => {
    await expect(smtpMailer(mailCfg()).send(buildEmail(input, 'Image annotation', { receivedAt: new Date(), reference: 'R1' }))).rejects.toThrow(/certificate/i);
  });
  it('delivers over TLS with login, the right headers and escaped HTML', async () => {
    await smtpMailer(mailCfg(), { ca: [cert] }).send(buildEmail(input, 'Image annotation', { receivedAt: new Date('2026-12-25T10:00:00Z'), reference: 'R2' }));
    const m = received.at(-1)!;
    expect(m.secure).toBe(true); expect(m.user).toBe('wazir@annotyra.com');
    expect(m.mail.subject).toBe('[Annotyra] Free sample request from Ana <i>S</i>');
    expect(m.mail.from?.value[0]).toMatchObject({ name: 'Annotyra website', address: 'wazir@annotyra.com' });
    expect(m.mail.replyTo?.value[0].address).toBe('ana@example.com');
    expect(String(m.mail.html)).toContain('&lt;script&gt;x&lt;/script&gt;'); expect(String(m.mail.html)).not.toContain('<script>');
    expect(m.mail.text).toContain('Reference: R2'); expect(m.mail.attachments).toHaveLength(0);
  });
  it('reports a wrong password as a failed send, through the API as 502', async () => {
      const loaded = loadConfig({ SMTP_USER: 'wazir@annotyra.com', SMTP_PASS: 'wrong', MIN_FILL_MS: '0' }); if (!('config' in loaded)) throw new Error();
      const res = await handleContact(new Request('https://www.annotyra.com/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://www.annotyra.com' }, body: JSON.stringify(input) }),
        { config: loaded.config, mailer: smtpMailer(mailCfg('wrong'), { ca: [cert] }), limiter: memoryLimiter(5, 60) });
      expect(res.status).toBe(502);
  });
});
