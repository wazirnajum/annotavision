// Pure maths for the demo players. No DOM here, so every function is unit tested.
export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };
export const DUR = 8;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const ease = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/** Clip a box to the frame and place its name tag inside the frame. Null when too little of the object is visible. */
export function placeTag(b: Box, view: { w: number; h: number }, labelW: number, below = false, labelH = 25) {
  const x1 = Math.max(0, b.x), y1 = Math.max(0, b.y), x2 = Math.min(view.w, b.x + b.w), y2 = Math.min(view.h, b.y + b.h);
  if (x2 - x1 <= 4 || y2 - y1 <= 4) return null;
  const lx = clamp(x1 - 1.5, 0, Math.max(0, view.w - labelW));
  const ly = clamp(below ? y2 : y1 - labelH, 0, view.h - labelH);
  return { box: { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }, label: { x: lx, y: ly } };
}

export const STEPS = ['Reach', 'Grasp', 'Move', 'Place'] as const;
export const stepAt = (t: number) => (t < 25 ? 0 : t < 40 ? 1 : t < 75 ? 2 : 3);
export const TRAY: Box = { x: 400, y: 95, w: 190, h: 135 };

/** Where the cup and the right hand are at time t (0 to 100). */
export function robotPose(t: number) {
  const reach = ease(t / 25), grip = ease((t - 25) / 13) * (1 - ease((t - 78) / 8)), move = ease((t - 40) / 35), out = ease((t - 86) / 14);
  const cup: Point = { x: 285 + 210 * move, y: 262 - 92 * move };
  const hand: Point = { x: 450 + (cup.x - 450) * reach + 15 * out, y: 385 + (cup.y - 385) * reach + 110 * out };
  return { reach, grip, move, out, cup, hand, step: stepAt(t) };
}

// Each finger: quadratic curve [start x,y, control x,y, end x,y] for an open hand, then for a closed grip.
const FINGER_SHAPES = {
  f1: [[-8, 46, -12, 8, -8, -30], [10, 46, 50, 20, 36, -20]], f2: [[8, 46, 14, 8, 16, -28], [16, 50, 60, 32, 44, -2]],
  f3: [[20, 50, 34, 22, 40, -8], [18, 56, 58, 52, 46, 18]], th: [[-20, 56, -48, 44, -46, 14], [-16, 54, -58, 26, -38, -10]],
} as const;
export type Finger = keyof typeof FINGER_SHAPES;
export const FINGERS = Object.keys(FINGER_SHAPES) as Finger[];
export function fingerPath(f: Finger, grip: number) {
  const [open, shut] = FINGER_SHAPES[f], g = clamp(grip, 0, 1);
  const p = open.map((v, i) => +(v + (shut[i] - v) * g).toFixed(2));
  return `M${p[0]} ${p[1]}Q${p[2]} ${p[3]} ${p[4]} ${p[5]}`;
}

export type Vehicle = { n: string; kind: 'car' | 'truck' | 'bike'; x: number; v: number; y: number; w: number; h: number; c: string; tone: 'blue' | 'orange' | 'green' };
export const VEHICLES: Vehicle[] = [
  { n: 'car 1', kind: 'car', x: -60, v: 130, y: 72, w: 76, h: 36, c: '#e04f4f', tone: 'blue' },
  { n: 'truck 2', kind: 'truck', x: -140, v: 112, y: 134, w: 132, h: 40, c: '#f2f4f8', tone: 'orange' },
  { n: 'car 3', kind: 'car', x: 700, v: -120, y: 196, w: 78, h: 36, c: '#3c7ad6', tone: 'blue' },
  { n: 'car 4', kind: 'car', x: 900, v: -150, y: 258, w: 74, h: 36, c: '#f0c04a', tone: 'blue' },
  { n: 'car 5', kind: 'car', x: -330, v: 131, y: 72, w: 76, h: 36, c: '#4b5568', tone: 'blue' },
  { n: 'cyclist 6', kind: 'bike', x: -30, v: 88, y: 321, w: 46, h: 22, c: '#0f8a5c', tone: 'green' },
];
export const COUNT_LINE = 320;
export const secondsAt = (t: number) => (clamp(t, 0, 100) / 100) * DUR;
export const vehicleX = (v: Vehicle, s: number) => v.x + v.v * s;
/** Vehicles are counted once their centre passes the line in their own direction. Cyclists are tracked but not counted. */
export const hasCrossed = (v: Vehicle, s: number, line = COUNT_LINE) => v.kind !== 'bike' && (v.v > 0 ? vehicleX(v, s) >= line : vehicleX(v, s) <= line);
export const countCrossed = (s: number, list: Vehicle[] = VEHICLES, line = COUNT_LINE) => list.filter(v => hasCrossed(v, s, line)).length;

export function formatTime(t: number) {
  const f = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  return `${f(secondsAt(t))} / ${f(DUR)}`;
}

// ---- Home hero: annotate, review, train, predict ----
export const PIPE_STEPS = ['Annotate', 'Review', 'Train', 'Predict'] as const;
export const PIPE_OBJECTS = ['car', 'person', 'light'] as const;
export type PipeObject = (typeof PIPE_OBJECTS)[number];
export const pipeStepAt = (t: number) => (t < 30 ? 0 : t < 40 ? 1 : t < 75 ? 2 : 3);
/** Object i is labeled during [10i, 10i+10]: the cursor moves to a corner, then drags the box open. */
export function drawProgress(t: number, i: number) {
  const u = (t - i * 10) / 10;
  return { started: u >= 0, active: u >= 0 && u < 1, move: ease(u / 0.25), drag: ease((u - 0.25) / 0.6) };
}
export const labeledAt = (t: number) => PIPE_OBJECTS.filter((_, i) => drawProgress(t, i).drag >= 1).length;
export const reviewedAt = (t: number) => clamp(Math.floor(((t - 30) / 10) * 3 + 1e-9), 0, 3);
export const EPOCHS = 50;
export const epochAt = (t: number) => Math.round(EPOCHS * ease((t - 40) / 35));
export const CONFIDENCE: Record<PipeObject, number> = { car: 0.97, person: 0.94, light: 0.91 };
/** Where the moving objects stand: still while labeling, moving while the trained model detects them. */
export function scenePos(t: number) {
  const k = ease((t - 78) / 22);
  return { car: { x: 170 + 60 * k, y: 240 }, person: { x: 370 - 14 * k, y: 232 } };
}
