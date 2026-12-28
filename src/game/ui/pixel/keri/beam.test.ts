import { describe, expect, it } from 'vitest';
import { MAP_BEAM, MAP_LAMP } from '../../../../core/layout/keriMap';
import { BEAM_HALF_TURN_MS, BEAM_LEVELS, drawBeam } from './beam';

describe("the lighthouse's beam on the map (ft_1_18.AC2)", () => {
  const at = (t: number, lit = true): Uint8Array => { const out = new Uint8Array(MAP_BEAM.w * MAP_BEAM.h); drawBeam({ ...MAP_BEAM, lamp: MAP_LAMP, lit }, t, out); return out; };

  it('ft_1_18.AC2 has two arms that turn, brightest at the lamp, with every level drawn', () => {
    const now = at(0), later = at(BEAM_HALF_TURN_MS / 4);
    expect(new Set(now)).toEqual(new Set([0, 1, 2, BEAM_LEVELS]));
    expect(later).not.toEqual(now);
    expect(at(BEAM_HALF_TURN_MS)).toEqual(now);
    const half = MAP_BEAM.w / 2, lights = (left: boolean): number => now.filter((v, i) => v > 0 && i % MAP_BEAM.w < half === left).length;
    expect(lights(true)).toBeGreaterThan(200);
    expect(lights(false)).toBeGreaterThan(200);
  });

  it('ft_1_18.AC2 by day only a glint blinks on the glass', () => {
    expect(at(0, false).every((v) => v === 0)).toBe(true);
    expect(at(600, false).filter((v) => v > 0)).toHaveLength(5);
  });
});
