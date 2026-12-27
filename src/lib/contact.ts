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

/** Forms filled faster than this are treated as bots. */
export const MIN_FILL_MS = 3000;
/** Short reference shown to the visitor and included in the email, e.g. 3FA9C01B. */
export function newReference(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(4))) {
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}
export type FormSubmitInput = { kind: 'sample' | 'consultation'; name: string; email: string; company: string; serviceLabel: string; message: string; callTime: string };
/** Fields for FormSubmit.co. Fields starting with _ are FormSubmit settings; the email field becomes the reply-to address. */
export function formSubmitPayload(d: FormSubmitInput, reference: string, honey = '') {
  const label = d.kind === 'consultation' ? 'Free consultation' : 'Free sample';
  const p: Record<string, string> = {
    _subject: `[Annotyra] ${label} request from ${d.name}`.replace(/[\r\n]+/g, ' ').trim().slice(0, 180),
    _template: 'table', _captcha: 'false', _honey: honey,
    Request: label, name: d.name, email: d.email, Service: d.serviceLabel,
  };
  if (d.company) p.Company = d.company;
  if (d.kind === 'consultation' && d.callTime) p['Best time for a call'] = d.callTime;
  p.message = d.message; p.Reference = reference;
  return p;
}
/** FormSubmit answers 200 with success "true" (a string) when the message was accepted. */
export const formSubmitOk = (status: number, body: unknown) => status === 200 && !!body && typeof body === 'object' && [true, 'true'].includes((body as { success?: unknown }).success as never);
