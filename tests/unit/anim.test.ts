import { describe, it, expect } from 'vitest';
import { ease, clamp, placeTag, stepAt, robotPose, TRAY, fingerPath, FINGERS, VEHICLES, countCrossed, hasCrossed, formatTime, secondsAt, DUR } from '../../src/lib/anim';
const view = { w: 640, h: 430 };

describe('ease', () => {
  it('starts at 0, ends at 1 and clamps outside the range', () => { expect(ease(0)).toBe(0); expect(ease(1)).toBe(1); expect(ease(-3)).toBe(0); expect(ease(9)).toBe(1); expect(ease(.5)).toBe(.5); });
  it('never moves backwards', () => { let p = -1; for (let x = 0; x <= 1; x += .01) { expect(ease(x)).toBeGreaterThanOrEqual(p); p = ease(x); } });
  it('clamp keeps values in range', () => { expect(clamp(5, 0, 3)).toBe(3); expect(clamp(-1, 0, 3)).toBe(0); });
});

describe('placeTag', () => {
  it('keeps a box that is fully inside the frame unchanged', () => {
    const p = placeTag({ x: 100, y: 100, w: 50, h: 40 }, view, 60)!;
    expect(p.box).toEqual({ x: 100, y: 100, w: 50, h: 40 }); expect(p.label).toEqual({ x: 98.5, y: 75 });
  });
  it('clips a box that leaves the frame', () => {
    const p = placeTag({ x: -30, y: 400, w: 100, h: 80 }, view, 60)!;
    expect(p.box).toEqual({ x: 0, y: 400, w: 70, h: 30 });
  });
  it('hides the box when almost nothing is visible', () => { expect(placeTag({ x: 638, y: 10, w: 50, h: 50 }, view, 60)).toBeNull(); expect(placeTag({ x: -100, y: 0, w: 50, h: 50 }, view, 60)).toBeNull(); });
  it('always keeps the label inside the frame', () => {
    for (const b of [{ x: 0, y: 0, w: 40, h: 40 }, { x: 610, y: 5, w: 30, h: 30 }, { x: 300, y: 420, w: 40, h: 10 }]) for (const below of [false, true]) {
      const l = placeTag(b, view, 90, below)!.label;
      expect(l.x).toBeGreaterThanOrEqual(0); expect(l.x + 90).toBeLessThanOrEqual(640); expect(l.y).toBeGreaterThanOrEqual(0); expect(l.y + 25).toBeLessThanOrEqual(430);
    }
  });
  it('puts a "below" label under the box', () => { expect(placeTag({ x: 100, y: 100, w: 50, h: 40 }, view, 60, true)!.label.y).toBe(140); });
});

describe('robot clip', () => {
  it('maps time to the four steps', () => { expect([0, 24.9, 25, 39.9, 40, 74.9, 75, 100].map(stepAt)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]); });
  it('the hand reaches the cup by the grasp step', () => { for (const t of [25, 30, 39]) { const p = robotPose(t); expect(p.hand.x).toBeCloseTo(p.cup.x, 6); expect(p.hand.y).toBeCloseTo(p.cup.y, 6); } });
  it('the hand is fully closed while carrying the cup', () => { for (const t of [40, 55, 75]) expect(robotPose(t).grip).toBe(1); expect(robotPose(0).grip).toBe(0); expect(robotPose(100).grip).toBe(0); });
  it('the cup ends inside the tray', () => {
    const { cup } = robotPose(100), r = 34;
    expect(cup.x - r).toBeGreaterThan(TRAY.x); expect(cup.x + r).toBeLessThan(TRAY.x + TRAY.w); expect(cup.y - r).toBeGreaterThan(TRAY.y); expect(cup.y + r).toBeLessThan(TRAY.y + TRAY.h);
  });
  it('the cup does not move before it is grasped', () => { expect(robotPose(0).cup).toEqual(robotPose(39).cup); });
  it('finger paths are valid curves for any grip', () => { for (const f of FINGERS) for (const g of [-1, 0, .5, 1, 2]) expect(fingerPath(f, g)).toMatch(/^M-?[\d.]+ -?[\d.]+Q-?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+$/); });
});

describe('traffic counting', () => {
  it('starts at 0 and ends with all 5 vehicles', () => { expect(countCrossed(0)).toBe(0); expect(countCrossed(DUR)).toBe(5); });
  it('never counts down', () => { let p = 0; for (let s = 0; s <= DUR; s += .05) { const c = countCrossed(s); expect(c).toBeGreaterThanOrEqual(p); p = c; } });
  it('does not count the cyclist', () => { const bike = VEHICLES.find(v => v.kind === 'bike')!; expect(hasCrossed(bike, DUR)).toBe(false); });
  it('counts vehicles going in either direction', () => { expect(VEHICLES.some(v => v.v < 0 && hasCrossed(v, DUR))).toBe(true); expect(VEHICLES.some(v => v.v > 0 && hasCrossed(v, DUR))).toBe(true); });
  it('every ID is unique', () => { expect(new Set(VEHICLES.map(v => v.n)).size).toBe(VEHICLES.length); });
});

describe('time display', () => {
  it('formats the clip clock', () => { expect(formatTime(0)).toBe('0:00 / 0:08'); expect(formatTime(50)).toBe('0:04 / 0:08'); expect(formatTime(100)).toBe('0:08 / 0:08'); expect(formatTime(150)).toBe('0:08 / 0:08'); });
  it('converts percent to seconds', () => { expect(secondsAt(25)).toBe(2); expect(secondsAt(-5)).toBe(0); });
});

import { pipeStepAt, drawProgress, labeledAt, reviewedAt, epochAt, EPOCHS, scenePos } from '../../src/lib/anim';
describe('annotate-to-model clip', () => {
  it('maps time to the four steps', () => { expect([0, 29.9, 30, 39.9, 40, 74.9, 75, 100].map(pipeStepAt)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]); });
  it('labels the three objects one after another', () => {
    expect([0, 8, 9, 18, 19, 28, 29].map(labeledAt)).toEqual([0, 0, 1, 1, 2, 2, 3]);
    expect(drawProgress(5, 1).started).toBe(false); expect(drawProgress(12, 1).drag).toBe(0); expect(drawProgress(19, 1).drag).toBe(1);
  });
  it('checks every label before training starts', () => { expect(reviewedAt(29)).toBe(0); expect(reviewedAt(35)).toBe(1); expect(reviewedAt(40)).toBe(3); expect(epochAt(40)).toBe(0); expect(reviewedAt(100)).toBe(3); });
  it('trains for 50 epochs', () => { expect(epochAt(75)).toBe(EPOCHS); expect(epochAt(100)).toBe(EPOCHS); let p = 0; for (let t = 40; t <= 75; t++) { expect(epochAt(t)).toBeGreaterThanOrEqual(p); p = epochAt(t); } });
  it('objects stay still while labeled, then move', () => { expect(scenePos(0)).toEqual(scenePos(77)); expect(scenePos(100).car.x).toBeGreaterThan(scenePos(0).car.x); });
  it('the car never runs into the person', () => { for (let t = 0; t <= 100; t++) { const p = scenePos(t); expect(p.car.x + 62).toBeLessThan(p.person.x - 11); } });
});
