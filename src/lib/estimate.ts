import { METHODS, REVIEW, RATES, type MethodId, type ReviewId } from '../data/pricing';
export type EstimateInput = { method: MethodId; qty: number; review: ReviewId };
const plural = (unit: string, n: number) => (n === 1 ? unit : unit.replace(/^(\w+)/, '$1s'));
export const formatUSD = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n < 100 ? 2 : 0 });

export function estimate(i: EstimateInput, rates: Record<MethodId, number | null> = RATES) {
  const m = METHODS.find(x => x.id === i.method) ?? METHODS[0];
  const r = REVIEW.find(x => x.id === i.review) ?? REVIEW[1];
  const qty = Number.isFinite(i.qty) ? Math.max(0, Math.min(10_000_000, Math.round(i.qty))) : 0;
  const rate = rates[m.id];
  const total = rate == null || qty === 0 ? null : Math.round(qty * rate * r.factor * 100) / 100;
  const summary = `${qty.toLocaleString('en-US')} ${plural(m.unit, qty)} of ${m.label.toLowerCase()}, ${r.label.toLowerCase()}`;
  const message = `Estimate request: ${summary}.${total != null ? ` Website estimate: ${formatUSD(total)}.` : ''}\n\nAbout the data: `;
  return { method: m, review: r, qty, total, summary, message, contactUrl: `/contact/?service=${m.service}&message=${encodeURIComponent(message)}` };
}
