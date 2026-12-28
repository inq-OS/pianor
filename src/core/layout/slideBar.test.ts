import { describe, expect, it } from 'vitest';
import { rectBottom, rectRight, type Rect } from './rect';
import { WHEEL_STEPS_IDLE, slideBarLayout, slideFraction, slideValueAt, wheelSteps } from './slideBar';

const SCREEN = { x: 0, y: 0, w: 320, h: 180 };
const PERCENT = { min: 30, max: 150, step: 10 };
const apart = (a: Rect, b: Rect) => rectRight(a) <= b.x || rectRight(b) <= a.x;

describe('ft_1_20.AC33 one button for one number', () => {
  it.each([4, 130, 290])('the bar stands over its button at x %i, whole on the screen, its minus, track and plus apart', (x) => {
    const anchor = { x, y: 164, w: 28, h: 15 };
    const bar = slideBarLayout({ anchor, screen: SCREEN });
    expect(rectBottom(bar.panel)).toBeLessThan(anchor.y);
    expect([bar.panel.x >= 0, bar.panel.y >= 0, rectRight(bar.panel) <= SCREEN.w]).toEqual([true, true, true]);
    expect(apart(bar.minus, bar.hit) && apart(bar.hit, bar.plus)).toBe(true);
    for (const box of [bar.minus, bar.hit, bar.plus]) expect(box.h).toBeGreaterThanOrEqual(15);
  });

  it('every step of the tempo percent has its own place on the track, and a press there gives it back', () => {
    const { track } = slideBarLayout({ anchor: { x: 100, y: 164, w: 50, h: 15 }, screen: SCREEN });
    for (let value = PERCENT.min; value <= PERCENT.max; value += PERCENT.step) {
      expect(slideValueAt(track.x + slideFraction(value, PERCENT) * track.w, track, PERCENT)).toBe(value);
    }
    expect(slideValueAt(track.x - 50, track, PERCENT)).toBe(30);
    expect(slideValueAt(track.x + track.w + 50, track, PERCENT)).toBe(150);
  });

  it('ft_1_20.AC34 opens under a button at the top of the screen, which stays seen', () => {
    const anchor = { x: 30, y: 2, w: 56, h: 16 }, { panel } = slideBarLayout({ anchor, screen: { x: 0, y: 0, w: 320, h: 180 } });
    expect(panel.y).toBeGreaterThanOrEqual(anchor.y + anchor.h);
    expect(panel.x).toBeGreaterThanOrEqual(0);
  });

  it('a value past the track, as a tempo ramp reaches, stands at its end', () => {
    expect(slideFraction(180, PERCENT)).toBe(1);
  });

  it('each notch of a mouse wheel is a step, up is more', () => {
    expect(wheelSteps(WHEEL_STEPS_IDLE, -100, 0).step).toBe(1);
    expect(wheelSteps(WHEEL_STEPS_IDLE, 80, 0).step).toBe(-1);
  });

  it('a touchpad\'s swipe of many small deltas makes a few steps, never one for each', () => {
    let state = WHEEL_STEPS_IDLE;
    const steps = Array.from({ length: 40 }, (_, i) => {
      const next = wheelSteps(state, -6, i * 10);
      state = next.state;
      return next.step as number;
    });
    expect(steps.reduce((a, b) => a + b, 0)).toBe(4);
  });

  it('a pause or a turn back starts the gathering anew', () => {
    const { state } = wheelSteps(WHEEL_STEPS_IDLE, -40, 0);
    expect(wheelSteps(state, -40, 1000).step).toBe(0);
    expect(wheelSteps(state, 40, 10).step).toBe(0);
  });
});
