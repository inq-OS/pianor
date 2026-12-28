import { describe, expect, it } from 'vitest';
import { Build, type V3 } from '../paint/stage.ts';
import { CUP } from './pierBeside.ts';
import { outlined } from './pierPan.ts';
import { LEAF, LOOP, vine } from './pierVine.ts';

const build = new Build(), outline = outlined(CUP);
vine(build, [0, 0, 0], outline.slice(2, outline.findIndex(([r]) => r > CUP.wide - 0.05)), { end: 0, under: CUP.bowl, grip: CUP.grip });
/** Every leaf and loop as one place: the middle of its triangles, which are laid one thing after another. */
function places(part: number, tris: number): V3[] {
  const own = build.tris.filter((t) => t.part === part), out: V3[] = [];
  for (let i = 0; i < own.length; i += tris) out.push([0, 1, 2].map((k) => own.slice(i, i + tris).reduce((sum, t) => sum + (t.a.p[k]! + t.b.p[k]! + t.c.p[k]!) / 3, 0) / tris) as unknown as V3);
  return out;
}

describe('the vine round the chalice', () => {
  const leaves = places(LEAF, 28), holds = [...leaves, ...places(LOOP, 2 * 6 * 8 + 4 * 6)];
  const up = (p: V3): number => p[1], out = (p: V3): number => Math.hypot(p[0], p[2]);

  it('is a way up: from the foot to the edge of the pan one hold is never more than an arm from the next', () => {
    const [first, ...rest] = [...holds].sort((a, b) => up(a) - up(b));
    const reached = [first!], left = new Set(rest);
    for (const at of reached) for (const p of left) if (Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) < 1.1) { left.delete(p); reached.push(p); }
    expect(up(first!)).toBeLessThan(CUP.stem[0]![1] + 0.6);
    expect(left.size).toBe(0);
    expect(Math.max(...reached.map(out))).toBeGreaterThan(CUP.wide - 0.4);
  });

  it('has loops to hold on to only under the pan, and no leaf where her hands close round the stem', () => {
    expect(places(LOOP, 2 * 6 * 8 + 4 * 6).every((p) => up(p) > CUP.bowl - 0.4)).toBe(true);
    expect(leaves.filter((p) => CUP.grip.some(([from, to]) => up(p) > from + 0.25 && up(p) < to - 0.1))).toEqual([]);
  });
});
