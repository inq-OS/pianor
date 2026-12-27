import { describe, expect, it } from 'vitest';
import { seen } from '../paint/stage.ts';
import { DOWN_W, downView, paintPierDown, SIGHT } from './pierDown.ts';
import { SHARED } from './pierInks.ts';
import { rimAt, STATUE } from './pierShape.ts';
import { FLIGHT, onFlight, STONES } from './pierStones.ts';

describe('the look down from the rocks without the diving gear', () => {
  const { pixels } = paintPierDown(), day = SHARED.at('day');
  const light = (x: number, y: number): number => { let sum = 0; for (let dy = -5; dy <= 5; dy++) for (let dx = -14; dx <= 14; dx++) { const c = day[pixels[(Math.round(y) + dy) * DOWN_W + Math.round(x) + dx]!]!; sum += ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255); } return sum / (11 * 29 * 3); };
  const deep = (k: number): number => FLIGHT.top - k * FLIGHT.fall;

  it('lets a real stair begin where the last rock ends, in even steps', () => {
    const last = STONES[STONES.length - 1]!, [x, z] = onFlight(0.5, 0);
    expect(Math.hypot(x - last.at[0], z - last.at[1])).toBeLessThan(1.35);
    expect(last.top - deep(0)).toBeLessThan(0.5);
  });

  it('shows its first steps each dimmer than the last, and past a few feet only the dark', () => {
    const steps = [0, 1, 2, 3].map((k) => { const [x, z] = onFlight(k + 0.55, 0), [px, py] = seen(downView(), [x, deep(k), z]); return light(px, py); });
    steps.slice(1).forEach((t, k) => { expect(t).toBeLessThan(steps[k]!); });
    expect(steps[0]!).toBeGreaterThan(1.3 * light(560, 160));
    expect(-deep(7)).toBeGreaterThan(SIGHT);
    for (const x of [120, 240, 520]) expect(light(x, 348)).toBeLessThan(0.45 * steps[0]!);
  });

  it('curls round to the right, clear of the platform, instead of coming at the viewer', () => {
    const way = [0, 1, 2, 3, 4, 5, 6].map((k) => { const [x, z] = onFlight(k, 0); return seen(downView(), [x, deep(k), z]); }), slope = (k: number): number => (way[k + 1]![1] - way[k]![1]) / (way[k + 1]![0] - way[k]![0]);
    expect(slope(0)).toBeGreaterThan(0.6);
    expect(Math.abs(slope(5))).toBeLessThan(0.25);
    for (let k = 0; k <= FLIGHT.steps; k++) { const [x, z] = onFlight(k, 1), dx = x - STATUE[0], dz = z - STATUE[1]; expect(Math.hypot(dx, dz)).toBeGreaterThan(rimAt(Math.atan2(dz, dx)) + 0.1); }
  });
});
