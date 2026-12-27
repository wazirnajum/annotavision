import type { ContactInput } from '../lib/contact-schema';
export type OutgoingMail = { subject: string; text: string; html: string; replyTo: string };

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ENTITIES[c]);
/** Header values must be one line, or a visitor could add headers of their own. */
export const oneLine = (s: string) => s.replace(/[\r\n\u2028\u2029]+/g, ' ').replace(/\s{2,}/g, ' ').trim();

export function buildEmail(d: ContactInput, serviceName: string, meta: { receivedAt: Date; reference: string }): OutgoingMail {
  const label = d.kind === 'consultation' ? 'Free consultation' : 'Free sample';
  const rows: [string, string][] = [['Request', label], ['Name', d.name], ['Email', d.email]];
  if (d.company) rows.push(['Company', d.company]);
  rows.push(['Service', serviceName]);
  if (d.kind === 'consultation' && d.callTime) rows.push(['Best time for a call', d.callTime]);
  rows.push(['Received', meta.receivedAt.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'], ['Reference', meta.reference]);
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nMessage:\n${d.message}\n\nReply to this email to answer ${d.name} directly.`;
  const html = `<!doctype html><html><body style="margin:0;padding:24px;font:15px/1.5 Arial,sans-serif;color:#14213d">
<h2 style="margin:0 0 16px">${escapeHtml(label)} request</h2>
<table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#4a5672">${escapeHtml(k)}</td><td style="padding:4px 0"><strong>${escapeHtml(v)}</strong></td></tr>`).join('')}</table>
<h3 style="margin:24px 0 8px">Message</h3><p style="white-space:pre-wrap;margin:0">${escapeHtml(d.message)}</p>
<p style="margin-top:24px;color:#4a5672">Reply to this email to answer ${escapeHtml(d.name)} directly.</p></body></html>`;
  return { subject: oneLine(`[Annotyra] ${label} request from ${d.name}`).slice(0, 180), text, html, replyTo: d.email };
}
