import { describe, expect, it } from 'vitest';
import { seen } from '../paint/stage.ts';
import { paintAboveStill } from './deepAbove.ts';
import { aboveCamera, cavernCamera } from './deepStones.ts';
import { F as DEEP_F } from './deepInks.ts';
import { downView, DOWN_W, paintPierDown, SIGHT } from './pierDown.ts';
import { SHARED } from './pierInks.ts';
import { BED, STONES } from './pierStones.ts';

const wet = STONES.filter(({ top }) => top < 0);

describe('the heap of rocks from the pier down to the bed', () => {
  it('comes into both pictures under the water from above and ends on their sand', () => {
    for (const camera of [aboveCamera, cavernCamera]) {
      const way = wet.map(({ at: [x, z], top }) => camera([x, top, z]));
      expect(way[0]![1]).toBeLessThan(40);
      way.slice(1).forEach(([, y], k) => { expect(y).toBeGreaterThan(way[k]![1]); });
      expect(way[way.length - 1]![1]).toBeGreaterThan(50);
    }
    expect(wet[wet.length - 1]!.top - BED).toBeLessThan(0.8);
  });

  it('is rock, not dark water, where the view from the top shows its lowest steps', () => {
    const { pixels } = paintAboveStill('day'), rock = new Set<number>([...DEEP_F.reef.slice(1), ...DEEP_F.teal.slice(1)]);
    for (const { at: [x, z], top } of wet.slice(-3)) {
      const [px, py] = aboveCamera([x, top, z]).map(Math.round) as [number, number];
      let hits = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -4; dx <= 4; dx++) if (rock.has(pixels[(py + dy) * 640 + px + dx]!)) hits++;
      expect(hits).toBeGreaterThan(30);
    }
  });
});

describe('the look down from the rocks without the diving gear', () => {
  const { pixels } = paintPierDown(), day = SHARED.at('day');
  const light = (x: number, y: number): number => { let sum = 0; for (let dy = -6; dy <= 6; dy++) for (let dx = -14; dx <= 14; dx++) { const c = day[pixels[(Math.round(y) + dy) * DOWN_W + Math.round(x) + dx]!]!; sum += ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255); } return sum / (13 * 29 * 3); };

  it('shows the next rocks each dimmer than the last, and nothing past a few feet', () => {
    const near = wet.filter(({ top }) => -top < SIGHT - 0.3).map(({ at: [x, z], top }) => { const [px, py] = seen(downView(), [x, top, z]); return light(px, py); });
    expect(near.length).toBeGreaterThanOrEqual(3);
    near.slice(1).forEach((t, k) => { expect(t).toBeLessThan(near[k]!); });
    // the first stands out from the open water beside it, the bottom of the picture is dark
    expect(near[0]!).toBeGreaterThan(1.4 * light(560, 190));
    for (const x of [120, 320, 520]) expect(light(x, 345)).toBeLessThan(0.45 * near[0]!);
  });
});
