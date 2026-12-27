export type RequestKind = 'sample' | 'consultation';
export const KINDS: Record<RequestKind, string> = { sample: 'Free sample', consultation: 'Free consultation' };
export type ContactRequest = { kind?: RequestKind; name: string; email: string; company: string; serviceLabel: string; message: string; callTime?: string };
export function mailtoHref(to: string, r: ContactRequest) {
  const kind = r.kind ?? 'sample';
  const subject = `${KINDS[kind]} request: ${r.serviceLabel}`;
  const lines = [`Name: ${r.name.trim()}`, `Email: ${r.email.trim()}`];
  if (r.company.trim()) lines.push(`Company: ${r.company.trim()}`);
  if (kind === 'consultation' && r.callTime?.trim()) lines.push(`Best time for a call: ${r.callTime.trim()}`);
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${r.message.trim()}\n\n${lines.join('\n')}`)}`;
}
/** Values from the address bar that may prefill the form. Unknown values are ignored and messages are capped. */
export function prefill(query: string, services: string[]) {
  const q = new URLSearchParams(query), s = q.get('service'), m = q.get('message'), t = q.get('type');
  return { service: s && services.includes(s) ? s : undefined, message: m ? m.slice(0, 2000) : undefined, kind: t === 'consultation' || t === 'sample' ? (t as RequestKind) : undefined };
}
