import { describe, expect, it } from 'vitest';
import { paintAboveStill } from './deepAbove';
import { layDeepLife, type DeepStill } from './deepLife';

const stills = { day: paintAboveStill('day'), night: paintAboveStill('night') };
const at = (phase: 'day' | 'night', t: number): Uint8Array => { const out = new Uint8Array(stills[phase].pixels.length); layDeepLife(out, stills[phase], phase, t); return out; };
const changed = (a: Uint8Array, b: Uint8Array): number => a.reduce((n, c, i) => n + (c === b[i] ? 0 : 1), 0);

describe('what moves over the sunken boulder', () => {
  it('looks the same at the same moment and leaves the still picture alone', () => {
    const before = stills.day.pixels.slice();
    expect(at('day', 5000)).toEqual(at('day', 5000));
    expect(stills.day.pixels).toEqual(before);
  });

  it('never swims over the rocks near the viewer', () => {
    const still: DeepStill = stills.day;
    for (const t of [0, 7000, 14000, 21000, 28000, 35000, 42000]) {
      const out = at('day', t);
      expect(out.some((c, i) => still.near[i] === 1 && c !== still.pixels[i])).toBe(false);
    }
  });

  it('moves a little from one look to the next, by day and by night', () => {
    for (const phase of ['day', 'night'] as const) for (const t of [3000, 16000, 31000]) {
      const n = changed(at(phase, t), at(phase, t + 100));
      expect(n).toBeGreaterThan(20);
      expect(n).toBeLessThan(0.06 * 640 * 360);
    }
  });
});
