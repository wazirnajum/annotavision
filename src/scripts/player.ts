import { type Box, DUR, placeTag, robotPose, fingerPath, FINGERS, VEHICLES, vehicleX, countCrossed, formatTime, PIPE_OBJECTS, pipeStepAt, drawProgress, labeledAt, reviewedAt, epochAt, EPOCHS, CONFIDENCE, scenePos } from '../lib/anim';
const NS = 'http://www.w3.org/2000/svg';
const TONE = { blue: '#1d46e0', orange: '#a84f00', green: '#0b7a50', pink: '#b81f6c', ink: '#14213d' };
const el = (tag: string, a: Record<string, string | number>, parent: Element) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, String(a[k])); parent.append(n); return n as SVGGraphicsElement; };
const set = (n: Element, a: Record<string, number>) => { for (const k in a) n.setAttribute(k, a[k].toFixed(2)); };

/** Exact box of a group: every shape's geometry plus half its stroke, moved by the group's own position. */
function measure(g: SVGGElement, dx = 0, dy = 0): Box {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const c of g.children) {
    const b = (c as SVGGraphicsElement).getBBox(), s = getComputedStyle(c);
    const m = s.stroke === 'none' ? 0 : parseFloat(s.strokeWidth) / 2;
    x1 = Math.min(x1, b.x - m); y1 = Math.min(y1, b.y - m); x2 = Math.max(x2, b.x + b.width + m); y2 = Math.max(y2, b.y + b.height + m);
  }
  return { x: x1 + dx, y: y1 + dy, w: x2 - x1, h: y2 - y1 };
}
class Tag {
  g; r; bg; t;
  constructor(layer: Element, key: string, name: string, public color: string, private H: number, private below = false, dash = '', private W = 640) {
    this.g = el('g', {}, layer); this.g.dataset.box = key;
    this.r = el('rect', { fill: 'none', stroke: color, 'stroke-width': 3, ...(dash ? { 'stroke-dasharray': dash } : {}) }, this.g);
    this.bg = el('rect', { fill: color }, this.g);
    this.t = el('text', {}, this.g); this.t.textContent = name;
  }
  look(name: string, color: string) { if (this.t.textContent !== name) this.t.textContent = name; if (color !== this.color) { this.color = color; this.r.setAttribute('stroke', color); this.bg.setAttribute('fill', color); } }
  hide() { this.g.style.display = 'none'; }
  put(b: Box) {
    // The label grows with the text size, which grows on small screens (see fitText).
    const fs = parseFloat(getComputedStyle(this.t).fontSize) || 16, lh = Math.round(fs * 1.55), pad = fs / 2;
    const w = (this.t as SVGTextElement).getComputedTextLength() + pad * 2, p = placeTag(b, { w: this.W, h: this.H }, w, this.below, lh);
    this.g.style.display = p ? '' : 'none'; if (!p) return;
    set(this.r, { x: p.box.x, y: p.box.y, width: p.box.w, height: p.box.h }); set(this.bg, { x: p.label.x, y: p.label.y, width: w, height: lh }); set(this.t, { x: p.label.x + pad, y: p.label.y + fs * 1.12 });
  }
}

function robot(root: HTMLElement) {
  const k = (s: string) => root.querySelector<SVGGElement>(`[data-k="${s}"]`)!, o = (s: string) => root.querySelector<SVGGElement>(`[data-o="${s}"]`)!;
  const L = k('labels'), steps = [...root.querySelectorAll<HTMLButtonElement>('.track button')];
  const tags = { tray: new Tag(L, 'tray', 'tray', TONE.green, 430), plate: new Tag(L, 'plate', 'plate', TONE.pink, 430), left: new Tag(L, 'left', 'left hand', TONE.ink, 430), cup: new Tag(L, 'cup', 'cup', TONE.orange, 430), right: new Tag(L, 'right', 'right hand', TONE.blue, 430, true) };
  return (t: number) => {
    const p = robotPose(t);
    k('cup').setAttribute('transform', `translate(${p.cup.x} ${p.cup.y})`); k('hand').setAttribute('transform', `translate(${p.hand.x} ${p.hand.y})`); k('arm').setAttribute('d', `M620 560L${p.hand.x} ${p.hand.y + 78}`);
    for (const f of FINGERS) k(f).setAttribute('d', fingerPath(f, p.grip));
    tags.tray.put(measure(o('tray'))); tags.plate.put(measure(o('plate'))); tags.left.put(measure(o('left'))); tags.cup.put(measure(o('cup'), p.cup.x, p.cup.y)); tags.right.put(measure(o('right'), p.hand.x, p.hand.y));
    steps.forEach((x, n) => x.setAttribute('aria-pressed', String(n === p.step)));
  };
}

function traffic(root: HTMLElement) {
  const layer = root.querySelector('[data-k="cars"]')!, L = root.querySelector('[data-k="labels"]')!, ct = root.querySelector('.ct')!;
  const list = VEHICLES.map(d => {
    const color = TONE[d.tone], f = d.v > 0 ? 1 : -1;
    const trail = el('path', { fill: 'none', stroke: color, 'stroke-width': 4, opacity: .45 }, layer), g = el('g', {}, layer) as unknown as SVGGElement; g.dataset.id = d.n;
    if (d.kind === 'bike') { el('rect', { x: -23, y: -2.5, width: 46, height: 5, rx: 2.5, fill: '#14213d' }, g); el('ellipse', { rx: 9, ry: 11, fill: d.c }, g); el('circle', { cx: 2, r: 6, fill: '#ffd9a8' }, g); }
    else { el('rect', { x: -d.w / 2, y: -d.h / 2, width: d.w, height: d.h, rx: 9, fill: d.c }, g);
      if (d.kind === 'truck') { el('rect', { x: d.w / 2 - 34, y: -d.h / 2, width: 34, height: d.h, rx: 8, fill: '#d66a2c' }, g); el('rect', { x: d.w / 2 - 16, y: -14, width: 8, height: 28, rx: 3, fill: '#2a3550' }, g); }
      else { el('rect', { x: f > 0 ? 8 : -18, y: -13, width: 10, height: 26, rx: 3, fill: '#1c2740' }, g); el('rect', { x: f > 0 ? -27 : 20, y: -12, width: 7, height: 24, rx: 3, fill: '#1c2740' }, g); } }
    return { d, g, trail, tag: new Tag(L, d.n, d.n, color, 380) };
  });
  return (t: number) => {
    const s = t / 100 * DUR;
    for (const { d, g, trail, tag } of list) { const x = vehicleX(d, s); g.setAttribute('transform', `translate(${x} ${d.y})`); tag.put(measure(g, x, d.y)); trail.setAttribute('d', `M${x - d.v * Math.min(s, .9)} ${d.y}H${x}`); }
    ct.textContent = `Vehicles counted: ${countCrossed(s)}`;
  };
}

function pipeline(root: HTMLElement) {
  const k = (s: string) => root.querySelector<SVGElement>(`[data-k="${s}"]`)!, o = (s: string) => root.querySelector<SVGGElement>(`[data-o="${s}"]`)!;
  const L = k('labels'), steps = [...root.querySelectorAll<HTMLButtonElement>('.track button')], cursor = k('cursor');
  const names: Record<string, string> = { car: 'car', person: 'person', light: 'traffic light' };
  const ann = Object.fromEntries(PIPE_OBJECTS.map(n => [n, new Tag(L, n, names[n], TONE.blue, 300, false, '', 640)])) as Record<string, Tag>;
  const pred = Object.fromEntries(PIPE_OBJECTS.map(n => [n, new Tag(L, `p${n}`, `${names[n]} ${CONFIDENCE[n].toFixed(2)}`, TONE.orange, 300, false, '9 5', 640)])) as Record<string, Tag>;
  const txt = (s: string, v: string) => { const e = k(s); if (e.textContent !== v) e.textContent = v; };
  return (t: number) => {
    const pos = scenePos(t), step = pipeStepAt(t), rev = reviewedAt(t);
    k('car').setAttribute('transform', `translate(${pos.car.x} ${pos.car.y})`); k('person').setAttribute('transform', `translate(${pos.person.x} ${pos.person.y})`);
    const box: Record<string, Box> = { car: measure(o('car'), pos.car.x, pos.car.y), person: measure(o('person'), pos.person.x, pos.person.y), light: measure(o('light')) };
    let cur: { x: number; y: number } | null = null;
    PIPE_OBJECTS.forEach((n, i) => {
      const d = drawProgress(t, i), b = box[n];
      if (step === 3 || !d.started || d.drag <= 0) ann[n].hide();
      else { ann[n].look(i < rev ? `${names[n]} ✓` : names[n], i < rev ? TONE.green : TONE.blue); ann[n].put({ x: b.x, y: b.y, w: b.w * d.drag, h: b.h * d.drag }); }
      if (d.active) { const sx = 230, sy = 150; cur = d.drag > 0 ? { x: b.x + b.w * d.drag, y: b.y + b.h * d.drag } : { x: sx + (b.x - sx) * d.move, y: sy + (b.y - sy) * d.move }; }
      if (step === 3) pred[n].put(b); else pred[n].hide();
    });
    cursor.style.display = cur ? '' : 'none'; if (cur) cursor.setAttribute('transform', `translate(${(cur as {x:number}).x} ${(cur as {y:number}).y})`);
    const ep = epochAt(t);
    txt('status1', `Labeled ${labeledAt(t)} of 3, checked ${rev} of 3`);
    txt('status2', step === 0 ? 'Labeling the frame' : step === 1 ? 'Second person checking labels' : step === 2 ? `Training: epoch ${ep} of ${EPOCHS}` : 'Model ready: finding objects');
    // Status panel sized to its text, so it stays readable when the text is enlarged on phones.
    const s1 = k('status1') as SVGTextElement, s2 = k('status2') as SVGTextElement, fs = parseFloat(getComputedStyle(s2).fontSize) || 16;
    const y2 = 14 + fs * 1.45, y1 = y2 + fs * 1.25, barY = y1 + fs * 0.55, inner = Math.max(s2.getComputedTextLength(), s1.getComputedTextLength(), 180);
    s2.setAttribute('y', y2.toFixed(1)); s1.setAttribute('y', y1.toFixed(1));
    set(k('panel'), { width: inner + 28, height: barY + 6 + fs * 0.6 - 14 }); set(k('track'), { y: barY, width: inner }); set(k('prog'), { y: barY, width: inner * ep / EPOCHS });
    steps.forEach((x, n) => x.setAttribute('aria-pressed', String(n === step)));
  };
}

document.querySelectorAll<HTMLElement>('.viewer').forEach(root => {
  const sc = root.dataset.scene, draw0 = sc === 'robot' ? robot(root) : sc === 'pipeline' ? pipeline(root) : traffic(root);
  const range = root.querySelector<HTMLInputElement>('input')!, pp = root.querySelector<HTMLButtonElement>('.pp')!, icon = pp.querySelector('path')!, tm = root.querySelector('.tm')!, lb = root.querySelector<HTMLButtonElement>('.lb')!, labels = root.querySelector<SVGGElement>('[data-k="labels"]')!;
  let t = +range.value, wanted = !matchMedia('(prefers-reduced-motion:reduce)').matches, visible = false, raf = 0, last = 0;
  const draw = () => { draw0(t); range.value = String(t); const s = formatTime(t); tm.textContent = s; range.setAttribute('aria-valuetext', s.split(' / ')[0]); };
  const tick = (n: number) => { if (last) t += (n - last) / 1000 / DUR * 100; last = n; if (t >= 100) t %= 100; draw(); raf = requestAnimationFrame(tick); };
  const sync = () => { cancelAnimationFrame(raf); last = 0; pp.setAttribute('aria-label', wanted ? 'Pause' : 'Play'); icon.setAttribute('d', wanted ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4l14 8-14 8z'); if (wanted && visible) raf = requestAnimationFrame(tick); };
  const seek = (v: number) => { t = v; wanted = false; sync(); draw(); };
  pp.onclick = () => { wanted = !wanted; sync(); };
  range.oninput = () => seek(+range.value);
  root.querySelectorAll<HTMLButtonElement>('.track button').forEach(b => b.onclick = () => seek(+b.dataset.t!));
  lb.onclick = () => { const on = lb.getAttribute('aria-pressed') !== 'true'; lb.setAttribute('aria-pressed', String(on)); labels.style.visibility = on ? '' : 'hidden'; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { threshold: .2 }).observe(root);
  // Keep demo text at least about 12px on screen: the drawing shrinks with the screen, so its text size grows to match.
  const svg = root.querySelector<SVGSVGElement>('svg[role=img]')!;
  const fitText = () => { const w = svg.clientWidth || 640; const fs = Math.min(30, Math.max(16, 12.5 * 640 / w)); svg.style.setProperty('--fs', `${fs.toFixed(1)}px`); draw(); };
  new ResizeObserver(fitText).observe(svg);
  draw(); document.fonts?.ready.then(draw);
});
