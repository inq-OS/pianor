import { describe, expect, it } from 'vitest';
import { CRAG_COLOURS } from './pierCrag.ts';
import { F, SHARED } from './pierInks.ts';
import { paintPierRound, SCREEN, WALK } from './pierRound.ts';

const { w: W, h: H, horizon } = SCREEN;
const share = (pixels: Uint8Array, run: readonly number[], [x0, y0, x1, y1]: readonly [number, number, number, number]): number => {
  const places = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (places.has(pixels[y * W + x]!)) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the walk round the lower platform', () => {
  const turns = [WALK.from, WALK.front, 60, WALK.round], pictures = turns.map((turn) => paintPierRound(turn).pixels);

  it('is a whole screen at every turn, in colours its palette holds', () => {
    const last = SHARED.at('day').length;
    for (const p of pictures) { expect(p.length).toBe(W * H); expect(p.every((c) => c > 0 && c < last)).toBe(true); }
  });

  it('keeps her rock in the middle all the way round, on the stones of the platform', () => {
    for (const [k, p] of pictures.entries()) {
      expect(share(p, CRAG_COLOURS, [240, 5, 400, 150]), `rock at ${turns[k]}`).toBeGreaterThan(0.97);
      if (k) expect(share(p, F.crag, [200, 300, 440, 340]), `platform at ${turns[k]}`).toBeGreaterThan(0.8);
    }
  });

  it('starts at the stairs, with open sea on the far side', () => {
    expect(share(pictures[0]!, F.crag, [20, 130, 300, 340]), 'the stairs').toBeGreaterThan(0.85);
    expect(share(pictures[2]!, F.sea, [4, horizon + 4, 80, horizon + 60]), 'the sea').toBeGreaterThan(0.9);
  });

  it('leaves the circle at the end: sheltered water with a free berth, where a visitor\'s boat can lie', () => {
    const berth = [200, 200, 400, 300] as const, free = paintPierRound(WALK.to).pixels, taken = paintPierRound(WALK.to, true).pixels;
    expect(share(free, F.sea, berth)).toBeGreaterThan(0.98);
    expect(share(free, F.crag, [0, 220, 60, 300]), 'the platform is still there').toBeGreaterThan(0.8);
    expect(share(taken, F.boards, berth)).toBeGreaterThan(0.25);
  });

  it('keeps what is painted on the stone where it is: a small step turns the picture and does not paint it anew', () => {
    // the middle of the rock moves a few pixels with half a degree; found again there, most of it is the same
    const [a, b] = [paintPierRound(20).pixels, paintPierRound(20.5).pixels], same = (dx: number): number => { let n = 0; for (let y = 60; y < 180; y++) for (let x = 260; x < 380; x++) if (a[y * W + x] === b[y * W + x + dx]) n++; return n / (120 * 120); };
    expect(Math.max(...[-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map(same))).toBeGreaterThan(0.45);
  });
});
