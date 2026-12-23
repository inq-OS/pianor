import { describe, expect, it } from 'vitest';
import { litPlaces, type LitPlace } from './fireLight';
import { hutFireBox, hutFireBurns, hutGlow, layHutFire, type HutFire } from './hutFire';
import { PAN } from './hutFairy';
import { SHARED } from './hutScene';

const W = 640;
/** A bare stand-in for what the fire lights: a wall of stone left of the pan that faces it, and a strip of water under it. */
function lit(): HutFire {
  const found = new Map<number, LitPlace>(), water: number[] = [];
  for (let y = PAN.y - 60; y < PAN.y; y++) for (let x = PAN.x - 60; x < PAN.x - 40; x++) found.set(y * W + x, { from: [x - PAN.x, y - PAN.y, 0], faces: [1, 0, 0], dim: 0, own: 0.5 });
  for (let y = PAN.y + 90; y < PAN.y + 130; y++) for (let x = PAN.x - 30; x < PAN.x + 30; x++) water.push(y * W + x);
  return { places: litPlaces(found, 13), water: { at: Uint32Array.from(water), own: new Uint8Array(water.length).fill(200) } };
}
const ember = new Set([...SHARED.run.ember, ...SHARED.fine.ember]);

describe('the docks hut\'s fire', () => {
  const fire = lit(), box = hutFireBox(fire);
  const at = (phase: 'day' | 'dusk' | 'night', t: number): Uint8Array => {
    const out = new Uint8Array(box.w * box.h);
    layHutFire(out, box, fire, phase, t);
    return out;
  };
  /** How many embers' colours lie between two columns of the picture, above or under the pan. */
  const warm = (out: Uint8Array, from: number, to: number, under = false): number => out.filter((c, i) => {
    const x = box.x + (i % box.w), y = box.y + Math.floor(i / box.w);
    return x >= from && x < to && y > PAN.y + 20 === under && ember.has(c);
  }).length;

  it('burns at dusk and night, lights the stone near it and glitters on the water', () => {
    for (const phase of ['dusk', 'night'] as const) {
      const out = at(phase, 4000);
      expect(hutFireBurns(phase)).toBe(true);
      expect(warm(out, PAN.x - 30, PAN.x + 30)).toBeGreaterThan(80);
      expect(warm(out, PAN.x - 60, PAN.x - 40)).toBeGreaterThan(200);
      expect(warm(out, 0, W, true)).toBeGreaterThan(10);
    }
  });

  it('is cold by day: no flame, no light, and it does not change', () => {
    const out = at('day', 4000);
    expect(hutFireBurns('day')).toBe(false);
    expect(warm(out, 0, W)).toBe(0);
    expect(out.some((c) => c > 0)).toBe(true);
    expect(at('day', 9000)).toEqual(out);
  });

  it('moves its light with the flame, and one moment always looks the same', () => {
    const first = at('night', 1000);
    expect(at('night', 1000)).toEqual(first);
    const moved = at('night', 2600).filter((c, i) => box.x + (i % box.w) < PAN.x - 40 && c !== first[i]).length;
    expect(moved).toBeGreaterThan(10);
  });

  it('glows in the air round its flames, too faint for a spark\'s bright heart', () => {
    const lamps = layHutFire(new Uint8Array(box.w * box.h), box, fire, 'night', 4000), glow = hutGlow(lamps, 'night');
    expect(glow.some((g) => g.glow > 0.05)).toBe(true);
    expect(glow.every((g) => g.glow <= 0.25)).toBe(true);
  });

  it('keeps cracks and faces turned from the fire out of the places it can light', () => {
    const place = (own: number, faces: LitPlace['faces']): LitPlace => ({ from: [-30, -10, 0], faces, dim: 0, own });
    expect(litPlaces(new Map([[1, place(0.5, [1, 0, 0])], [2, place(0.1, [1, 0, 0])], [3, place(0.5, [-1, 0, 0])]]), 13).at).toEqual(Uint32Array.of(1));
  });
});
