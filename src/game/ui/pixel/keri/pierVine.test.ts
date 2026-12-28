import { describe, expect, it } from 'vitest';
import { Build, type V3 } from '../paint/stage.ts';
import { CUP } from './pierHold.ts';
import { outlined } from './pierPan.ts';
import { growth, HEART, LEAF, PETAL, RIB, SLOT } from './pierVine.ts';

const build = new Build(), outline = outlined(CUP);
growth(build, [0, 0, 0], outline.slice(2, outline.findIndex(([r]) => r > CUP.wide - 0.05)), { end: 0, under: CUP.bowl, ...CUP.grows });
const places = (part: number): V3[] => build.tris.filter((t) => t.part === part).flatMap((t) => [t.a.p, t.b.p, t.c.p]), thick = (p: V3): number => Math.hypot(p[0], p[2]);
/** How far a place lies from the chalice's own skin. */
const off = (p: V3): number => Math.min(...outline.slice(1).map(([r1, y1], i) => {
  const [r0, y0] = outline[i]!, l = (r1 - r0) ** 2 + (y1 - y0) ** 2, t = l ? Math.max(0, Math.min(1, ((thick(p) - r0) * (r1 - r0) + (p[1] - y0) * (y1 - y0)) / l)) : 0;
  return Math.hypot(thick(p) - r0 - t * (r1 - r0), p[1] - y0 - t * (y1 - y0));
}));

describe('the growth in the chalice', () => {
  it('is part of the chalice: no rib and no leaf stands off its iron further than a hand is thick', () => {
    expect(Math.max(...places(RIB).map(off), ...places(LEAF).map(off))).toBeLessThan(0.21);
  });

  it('runs in one piece from the foot to the edge of the pan', () => {
    const ribs = places(RIB);
    expect(Math.min(...ribs.map((p) => p[1]))).toBeLessThan(CUP.stem[0]![1] + 0.2);
    expect(Math.max(...ribs.map(thick))).toBeGreaterThan(CUP.wide - 0.3);
  });

  it('ends in five blossoms on the edge of the pan, half of each out past it and standing up over it', () => {
    const petals = places(PETAL), of = (k: number): V3[] => petals.filter((p) => Math.cos(Math.atan2(p[2], p[0]) - (k * 2 * Math.PI) / 5) > Math.cos(Math.PI / 5));
    expect(new Set(places(HEART).map((p) => Math.round((Math.atan2(p[2], p[0]) * 5) / (2 * Math.PI) + 5) % 5)).size).toBe(5);
    for (let k = 0; k < 5; k++) {
      const mine = of(k), past = mine.filter((p) => thick(p) > CUP.wide).length / mine.length;
      expect(past).toBeGreaterThan(0.35);
      expect(past).toBeLessThan(0.65);
      expect(Math.max(...mine.map((p) => p[1]))).toBeGreaterThan(CUP.rim + 0.25);
    }
  });

  it('has holes a tool could be pushed into, under the pan and between her hands', () => {
    const holes = places(SLOT);
    expect(holes.some((p) => p[1] > CUP.bowl)).toBe(true);
    expect(holes.some((p) => p[1] < 12.4 && p[1] > 11.6)).toBe(true);
  });

  it('can be climbed: under the pan the next thing to hold is always within an arm', () => {
    const holds = [...places(RIB), ...places(LEAF)].filter((p) => p[1] > CUP.bowl);
    for (let r = 0.5; r < CUP.wide - 0.3; r += 0.3) for (let k = 0; k < 24; k++) {
      const x = r * Math.cos((k * Math.PI) / 12), z = r * Math.sin((k * Math.PI) / 12);
      expect(Math.min(...holds.map((p) => Math.hypot(p[0] - x, p[2] - z)))).toBeLessThan(0.75);
    }
  });
});
