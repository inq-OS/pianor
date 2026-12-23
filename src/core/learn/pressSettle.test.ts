// Covers ft_1_32.AC30 (the press that ends the piece heard first is not judged).
import { describe, expect, it } from 'vitest';
import { PRESS_SETTLE, PressSettle } from './pressSettle';

const on = (midi: number) => ({ kind: 'on' as const, midi, velocity: 80 });
const off = (midi: number) => ({ kind: 'off' as const, midi, velocity: 0 });

describe('the press that ended the piece heard first (ft_1_32 rule 25)', () => {
  it('ft_1_32.AC30 is over once its keys are up and none followed a moment', () => {
    const press = new PressSettle(1000);
    press.hear(on(60), 1000);
    expect(press.over(1300)).toBe(false);
    press.hear(off(60), 1300);
    expect(press.over(1300 + PRESS_SETTLE.quietMs - 1)).toBe(false);
    expect(press.over(1300 + PRESS_SETTLE.quietMs)).toBe(true);
  });

  it('ft_1_32.AC30 takes in the second finger that lands after the first, and a note-on with no velocity lifts its key', () => {
    const press = new PressSettle(1000);
    press.hear(on(60), 1000);
    press.hear(on(64), 1040);
    press.hear(off(60), 1100);
    expect(press.over(1100 + PRESS_SETTLE.quietMs)).toBe(false);
    press.hear({ kind: 'on', midi: 64, velocity: 0 }, 1200);
    expect(press.over(1200 + PRESS_SETTLE.quietMs)).toBe(true);
  });

  it('ft_1_32.AC30 never waits longer than its limit for a key held on or a release that was lost', () => {
    const press = new PressSettle(1000);
    press.hear(on(60), 1000);
    expect(press.over(1000 + PRESS_SETTLE.mostMs - 1)).toBe(false);
    expect(press.over(1000 + PRESS_SETTLE.mostMs)).toBe(true);
  });
});
