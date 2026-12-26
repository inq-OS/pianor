import { describe, expect, it } from 'vitest';
import keriJson from '../../../../../content/world/keri.json';
import knollJson from '../../../../../content/scenes/knoll.json';
import { KNOLL_FIRE, knollPlan } from '../../../../core/layout/knoll';
import { loadWorld } from '../../../../core/world/world';
import { createBitmap } from '../bitmap';
import { BLAZE_BOX, blazeGlow, blazeLight, layBlaze, paintRack, RACK } from './knollFeast';
import { paintKnoll } from './knollPicture';

describe('the knoll on a jolly evening (ft_1_82 rule 22)', () => {
  const EMBER = [101, 102, 103, 104, 105, 106, 107, 108];
  const OPEN = { ember: EMBER, front: { x: 0, y: 0, frames: [createBitmap(1, 1)] } };
  const rack = paintRack({ earth: [1, 2, 3, 4], shingle: [5, 6, 7, 8], ember: EMBER, ink: 9 });

  it('ft_1_82.AC28 five herrings hang on the rack, inside its box, and its feet are on the grass', () => {
    const { width: w, height: h, pixels } = rack.frames[0]!;
    const edge = [...pixels].filter((c, i) => c !== 0 && (i % w === 0 || i % w === w - 1 || i < w));
    expect(edge).toEqual([]);
    // fish by fish: runs of columns that carry the fishes' own tones
    const fishy = Array.from({ length: w }, (_, x) => Array.from({ length: h }, (_, y) => pixels[y * w + x]!).some((c) => EMBER.includes(c)));
    expect(fishy.filter((on, x) => on && !fishy[x - 1]).length).toBe(5);
    expect(rack.y + h).toBeGreaterThan(RACK.y);
  });

  it('ft_1_82.AC28 the rack stands where nobody has a place round the fire', () => {
    for (const { id, x } of knollJson.places.filter((p) => Math.abs(p.y - RACK.y) < 20)) expect(Math.abs(x - RACK.x), id).toBeGreaterThan(RACK.wide / 2 + 10);
  });

  it('ft_1_82.AC28 the fire stands high in its ring, never the same, in the picture\'s own tones, with a glow round it', () => {
    const seen = new Set<string>();
    for (const t of [0, 400, 1700, 5200, 9100]) {
      const out = new Uint8Array(BLAZE_BOX.w * BLAZE_BOX.h), lamps = layBlaze(out, OPEN, 1, t);
      const rows = [...out].flatMap((c, i) => (c ? [Math.floor(i / BLAZE_BOX.w)] : []));
      expect([...new Set(out)].every((c) => c === 0 || EMBER.includes(c))).toBe(true);
      expect(Math.max(...rows) - Math.min(...rows)).toBeGreaterThan(30);
      expect(Math.abs(BLAZE_BOX.y + Math.max(...rows) - KNOLL_FIRE.y)).toBeLessThan(16);
      expect(blazeGlow(lamps, 'dusk').length).toBeGreaterThan(0);
      seen.add(rows.join());
    }
    expect(seen.size).toBe(5);
  });

  it('ft_1_19.AC16 the fire sinks to nothing and its light with it, as those around it leave', () => {
    const top = (high: number): number => { const out = new Uint8Array(BLAZE_BOX.w * BLAZE_BOX.h); layBlaze(out, OPEN, 1, 1700, high); const at = out.findIndex((c) => c !== 0); return at < 0 ? BLAZE_BOX.h : Math.floor(at / BLAZE_BOX.w); };
    expect(top(0.5)).toBeGreaterThan(top(1));
    expect(top(0.2)).toBeGreaterThan(top(0.5));
    expect(top(0)).toBe(BLAZE_BOX.h);
    expect(layBlaze(new Uint8Array(BLAZE_BOX.w * BLAZE_BOX.h), OPEN, 1, 1700, 0)).toEqual([]);
    expect(blazeLight('night', 0).strength).toBe(0);
    expect(blazeLight('day').strength).toBe(0);
  });

  it('ft_1_19.AC16 the flames rise from behind the near wood, coals and stones, and never end in a straight edge laid over them', () => {
    const { feast } = paintKnoll(loadWorld(keriJson), knollPlan(), 'dusk'), { x: left, y: top, frames: [mask] } = feast.front, { x: bx, y: by, w, h } = BLAZE_BOX;
    const before = (x: number, y: number): boolean => x >= left && y >= top && x < left + mask!.width && y < top + mask!.height && mask!.pixels[(y - top) * mask!.width + x - left] !== 0;
    for (const t of [0, 1700, 5200, 9100]) {
      const out = new Uint8Array(w * h);
      layBlaze(out, feast, -1, t);
      const feet: number[] = [];
      for (let x = 0; x < w; x++) {
        let foot = -1;
        for (let y = 0; y < h; y++) if (out[y * w + x]) { foot = y; if (y > h - 30) expect(before(bx + x, by + y), `a flame before the stones at ${bx + x}, ${by + y}`).toBe(false); }
        if (foot > h - 30) feet.push(foot);
      }
      // however wide the fire, no more than half of its foot lies on one row
      expect(feet.length).toBeGreaterThan(20);
      expect(Math.max(...feet.map((row) => feet.filter((f) => f === row).length)) / feet.length).toBeLessThan(0.5);
    }
  });
});
