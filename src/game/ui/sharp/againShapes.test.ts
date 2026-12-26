import { describe, expect, it } from 'vitest';
import { AGAIN_KEYS, againShape, countStartShape } from './againShapes';
import { partsBounds } from './shapes';

const slips = (n: number, allowed: number) => againShape({ kind: 'slips', slips: n, allowed });

describe('the sign that any key starts the count (core_01 rule 10)', () => {
  it('counts the beats that will be counted, each in its own room inside the box', () => {
    for (const beats of [2, 3, 4, 6]) {
      const s = countStartShape(beats), box = partsBounds(s.parts);
      expect(s.parts.flatMap((p) => (p.kind === 'text' ? [p.text] : []))).toEqual(Array.from({ length: beats }, (_, i) => `${i + 1}`));
      expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(s.width);
      expect(box.bottom).toBeLessThanOrEqual(s.height);
    }
  });
});

describe('the picture of why a run is asked again (ft_1_32 rule 22)', () => {
  it('ft_1_32.AC32 each picture is its own and stays inside its box', () => {
    const shapes = [...(['uneven', 'rushed', 'names'] as const).map((kind) => againShape({ kind })), slips(2, 1), slips(3, 0), slips(12, 5)];
    expect(new Set(shapes.map((s) => JSON.stringify(s))).size).toBe(shapes.length);
    for (const s of shapes) {
      const box = partsBounds(s.parts);
      expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(s.width);
      expect(box.bottom).toBeLessThanOrEqual(s.height);
    }
  });

  it('ft_1_32.AC32 uneven keys fall both late and early, rushed ones ever further ahead of the beat', () => {
    const off = (keys: readonly number[]) => keys.map((at, i) => at - i);
    expect(off(AGAIN_KEYS.uneven).some((d) => d > 0) && off(AGAIN_KEYS.uneven).some((d) => d < 0)).toBe(true);
    expect(off(AGAIN_KEYS.rushed).every((d, i, all) => i === 0 || d < all[i - 1]!)).toBe(true);
  });

  it('ft_1_32.AC32 a few slips are a cross each, two strokes; many are a number and one cross', () => {
    const strokes = (n: number, allowed: number) => slips(n, allowed).parts.filter((p) => p.kind === 'line').length;
    expect([strokes(3, 1), strokes(12, 5)]).toEqual([6, 4]);
    expect(slips(12, 5).parts.flatMap((p) => (p.kind === 'text' ? [p.text] : []))).toEqual(['5', '7']);
  });
});
