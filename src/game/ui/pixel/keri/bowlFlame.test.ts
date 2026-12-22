import { describe, expect, it } from 'vitest';
import { bowlFlameAt, FIRE_PAN, FLAME_GRID } from './bowlFlame.ts';

const { w, h } = FLAME_GRID;

describe('the fire in the statue pan', () => {
  it('is the same picture for the same moment and seed, and moves as time goes on', () => {
    const a = bowlFlameAt(1234, FIRE_PAN, 1, 7), b = bowlFlameAt(1234, FIRE_PAN, 1, 7), later = bowlFlameAt(1834, FIRE_PAN, 1, 7);
    expect([...a.fire]).toEqual([...b.fire]);
    expect([...a.fire]).not.toEqual([...later.fire]);
  });

  it('shows no fire at or under the pan rim, which hides what is in the bowl', () => {
    for (const t of [0, 700, 2900]) {
      const { fire } = bowlFlameAt(t);
      for (let y = FIRE_PAN.rim; y < h; y++) for (let x = 0; x < w; x++) expect(fire[y * w + x]).toBe(0);
    }
  });

  it('is turned left for right when the wind blows the other way', () => {
    const right = bowlFlameAt(900, FIRE_PAN, 1), left = bowlFlameAt(900, FIRE_PAN, -1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const xx = 2 * FIRE_PAN.cx - x;
      if (xx >= 0 && xx < w) expect(left.fire[y * w + xx]).toBe(right.fire[y * w + x]);
    }
  });

  it('is curls and a wrapping flame with sky between them, never one filled ball', () => {
    for (const t of [0, 1500, 3000]) {
      const { fire } = bowlFlameAt(t);
      let inside = 0, clear = 0;
      const r = FIRE_PAN.half * 1.1, cy = FIRE_PAN.rim - 11;
      for (let y = 0; y < FIRE_PAN.rim; y++) for (let x = 0; x < w; x++) {
        if (Math.hypot(x + 0.5 - FIRE_PAN.cx, y + 0.5 - cy) > r) continue;
        inside++;
        if (!fire[y * w + x]) clear++;
      }
      expect(clear / inside).toBeGreaterThan(0.2);
    }
  });
});
