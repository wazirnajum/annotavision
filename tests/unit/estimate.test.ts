import { describe, it, expect } from 'vitest';
import { estimate, formatUSD } from '../../src/lib/estimate';
import { METHODS, RATES } from '../../src/data/pricing';
import { services } from '../../src/data/services';
const priced = Object.fromEntries(METHODS.map(m => [m.id, 0.05])) as typeof RATES;

describe('estimate', () => {
  it('shows no price while rates are not set', () => { expect(estimate({ method: 'box', qty: 1000, review: 'second' }, { ...RATES, box: null }).total).toBeNull(); });
  it('multiplies quantity, rate and review level', () => {
    expect(estimate({ method: 'box', qty: 1000, review: 'single' }, priced).total).toBe(50);
    expect(estimate({ method: 'box', qty: 1000, review: 'second' }, priced).total).toBe(65);
    expect(estimate({ method: 'box', qty: 1000, review: 'consensus' }, priced).total).toBe(110);
  });
  it('treats bad quantities safely', () => {
    expect(estimate({ method: 'box', qty: -5, review: 'single' }, priced)).toMatchObject({ qty: 0, total: null });
    expect(estimate({ method: 'box', qty: NaN, review: 'single' }, priced).qty).toBe(0);
    expect(estimate({ method: 'box', qty: 1e12, review: 'single' }, priced).qty).toBe(10_000_000);
    expect(estimate({ method: 'box', qty: 2.6, review: 'single' }, priced).qty).toBe(3);
  });
  it('falls back to defaults for unknown options', () => { const e = estimate({ method: 'nope' as never, qty: 10, review: 'nope' as never }); expect(e.method.id).toBe('box'); expect(e.review.id).toBe('second'); });
  it('writes a readable summary with correct plurals', () => {
    expect(estimate({ method: 'audio', qty: 1, review: 'single' }).summary).toBe('1 minute of audio transcription, one annotator');
    expect(estimate({ method: 'robot-video', qty: 3, review: 'second' }).summary).toBe('3 hours of footage of robot-learning video collection, annotator plus second reviewer');
    expect(estimate({ method: 'box', qty: 12000, review: 'single' }).summary).toContain('12,000 labels');
  });
  it('builds a contact link that prefills service and message', () => {
    const u = new URL(estimate({ method: 'cuboid', qty: 50, review: 'single' }).contactUrl, 'https://x.test');
    expect(u.pathname).toBe('/contact/'); expect(u.searchParams.get('service')).toBe('lidar-3d-point-cloud-annotation'); expect(u.searchParams.get('message')).toContain('50 labels of 3d cuboids');
  });
  it('every method points to a real service', () => { for (const m of METHODS) expect(services.some(s => s.slug === m.service)).toBe(true); });
  it('formats dollars', () => { expect(formatUSD(65)).toBe('$65.00'); expect(formatUSD(1234.5)).toBe('$1,235'); });
});
