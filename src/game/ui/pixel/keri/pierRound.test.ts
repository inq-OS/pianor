import { describe, expect, it } from 'vitest';
import { PIER_FRONT, PIER_STANDS, PIER_WALK } from '../../../../core/layout/pier.ts';
import { CRAG_COLOURS } from './pierCrag.ts';
import { F, SHARED } from './pierInks.ts';
import { paintPierRound, SCREEN } from './pierRound.ts';

const { w: W, h: H, horizon } = SCREEN;
const share = (pixels: Uint8Array, run: readonly number[], [x0, y0, x1, y1]: readonly [number, number, number, number]): number => {
  const places = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (places.has(pixels[y * W + x]!)) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the walk round the lower platform', () => {
  const turns = [PIER_WALK.from, PIER_STANDS[PIER_FRONT].at, 60, PIER_WALK.round], pictures = turns.map((turn) => paintPierRound(turn).pixels);

  it('is a whole screen at every turn, in colours its palette holds', () => {
    const last = SHARED.at('day').length;
    for (const p of pictures) { expect(p.length).toBe(W * H); expect(p.every((c) => c > 0 && c < last)).toBe(true); }
  });

  it('keeps her rock in the middle all the way round, on the stones of the platform', () => {
    for (const [k, p] of pictures.entries()) {
      expect(share(p, CRAG_COLOURS, [270, 5, 372, 130]), `rock at ${turns[k]}`).toBeGreaterThan(0.97);
      if (k) expect(share(p, [...CRAG_COLOURS, ...F.bush, ...F.iron, ...F.rust], [200, 300, 440, 340]), `platform at ${turns[k]}`).toBeGreaterThan(0.8);
    }
  });

  it('starts at the stairs, with open sea on the far side', () => {
    expect(share(pictures[0]!, [...CRAG_COLOURS, ...F.bush], [20, 130, 300, 340]), 'the stairs').toBeGreaterThan(0.85);
    expect(share(pictures[2]!, F.sea, [4, horizon + 4, 80, horizon + 60]), 'the sea').toBeGreaterThan(0.9);
  });

  it('is no bare stone: the stones are of more than one colour and something grows in their joints at every stretch', () => {
    for (let at = PIER_WALK.from; at <= PIER_WALK.to; at += 34) {
      const p = paintPierRound(at).pixels, ground = [0, horizon + 20, W, H] as const;
      expect(share(p, F.bush, ground), `green at ${at}`).toBeGreaterThan(0.004);
      expect(share(p, [...F.iron, ...F.rust, ...F.far, ...F.lime.slice(0, 11), ...F.tan], ground), `colour at ${at}`).toBeGreaterThan(0.03);
    }
  });

  it('takes the fire\'s light where the view from the sea shows it: on the stairs and the pier, never on her rock in the pan\'s shadow', () => {
    const [stairs, front] = [PIER_WALK.from, PIER_STANDS[PIER_FRONT].at].map((turn) => paintPierRound(turn).warm);
    expect(share(stairs!, F.ember, [0, 95, 200, 180]), 'the stairs\' outer edge').toBeGreaterThan(0.03);
    expect(share(front!, F.ember, [180, 120, 440, 250]), 'her rock').toBeLessThan(0.005);
  });

  it('leaves the circle at the end: sheltered water with a free berth, where a visitor\'s boat can lie', () => {
    const berth = [200, 200, 400, 300] as const, free = paintPierRound(PIER_WALK.to).pixels, taken = paintPierRound(PIER_WALK.to, true).pixels;
    expect(share(free, F.sea, berth)).toBeGreaterThan(0.98);
    expect(share(free, [...CRAG_COLOURS, ...F.bush], [0, 220, 60, 300]), 'the platform is still there').toBeGreaterThan(0.8);
    expect(share(taken, F.boards, berth)).toBeGreaterThan(0.25);
  });

  it('keeps what is painted on the stone where it is: a small step turns the picture and does not paint it anew', () => {
    // the middle of the rock moves a few pixels with half a degree; found again there, most of it is the same
    const [a, b] = [paintPierRound(20).pixels, paintPierRound(20.5).pixels], same = (dx: number): number => { let n = 0; for (let y = 60; y < 180; y++) for (let x = 260; x < 380; x++) if (a[y * W + x] === b[y * W + x + dx]) n++; return n / (120 * 120); };
    expect(Math.max(...[-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map(same))).toBeGreaterThan(0.45);
  });
});
