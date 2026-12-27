import nodemailer from 'nodemailer';
import type { Config } from './config';
import type { OutgoingMail } from './email';

export interface Mailer { send(mail: OutgoingMail): Promise<void> }

/** Sends through your own mailbox (GoDaddy by default) over TLS. */
/** `trust` adds certificate authorities; only tests use it. Untrusted certificates are always refused. */
export function smtpMailer(c: Config['mail'], trust?: { ca: (string | Buffer)[] }): Mailer {
  const transport = nodemailer.createTransport({
    host: c.host, port: c.port, secure: c.secure, requireTLS: !c.secure,
    auth: { user: c.user, pass: c.pass },
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true, ...(trust ? { ca: trust.ca } : {}) },
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
  });
  return {
    async send(m) {
      await transport.sendMail({
        from: { name: 'Annotyra website', address: c.from }, to: c.to, replyTo: m.replyTo,
        subject: m.subject, text: m.text, html: m.html,
        // A message can never make the server read local files or fetch URLs as attachments.
        disableFileAccess: true, disableUrlAccess: true,
      });
    },
  };
}

/** Keeps messages in memory instead of sending them. For local testing only. */
export function memoryMailer(outbox: OutgoingMail[] = []): Mailer & { outbox: OutgoingMail[] } {
  return { outbox, async send(m) { outbox.push(m); } };
}
