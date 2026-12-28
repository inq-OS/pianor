import { describe, expect, it } from 'vitest';
import { FLIGHT, flightWay, OUTSIDE, WINDOW } from './kiurFlight';
import { PERCHES, PERCH_IDS, type RoomPoint } from './kiurPerches';

const far = (a: RoomPoint, b: RoomPoint) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const spot = ({ x, y, z }: RoomPoint): RoomPoint => ({ x, y, z });
const SEEDS = [1, 77, 4242, 918273];
const WAYS = PERCH_IDS.flatMap((from) => PERCH_IDS.filter((to) => to !== from).flatMap((to) => SEEDS.map((seed) => ({ from: spot(PERCHES[from]), to: spot(PERCHES[to]), seed, name: `${from} to ${to}, ${seed}` }))));

describe('the way Kiur flies (ft_1_66)', () => {
  it('ft_1_66.AC7 he leaves one perch and lands on the other, and no way across the room takes much over a second', () => {
    for (const { from, to, seed, name } of WAYS) {
      const { ms, at } = flightWay(from, to, seed);
      expect(at(0), name).toEqual(from);
      expect(at(ms), name).toEqual(to);
      expect(ms, name).toBeLessThan(1700);
      expect(ms, name).toBeGreaterThan(150);
    }
  });

  it('ft_1_66.AC7 he is off at once, fastest in the middle and slow as he touches down, with no jump on the way', () => {
    for (const { from, to, seed, name } of WAYS) {
      const { ms, at } = flightWay(from, to, seed), speed = (t: number) => far(at(t), at(t + 10)) * 100;
      for (let t = 0; t < ms - 10; t += 10) expect(speed(t), name).toBeLessThan(FLIGHT.most * 1.05);
      expect(speed(10), name).toBeGreaterThan(1.4);
      expect(speed(ms - 12), name).toBeLessThan(1.4);
      if (far(from, to) > 2) expect(speed(ms / 2), name).toBeGreaterThan(3.5);
    }
  });

  it('ft_1_66.AC7 two flights the same way differ, and a long one is never a straight line', () => {
    const from = spot(PERCHES.sill), to = spot(PERCHES.easel);
    const aside = SEEDS.map((seed) => {
      const { ms, at } = flightWay(from, to, seed);
      let most = 0;
      for (let t = 0; t < ms; t += 10) {
        const p = at(t), part = (p.x - from.x) / (to.x - from.x);
        most = Math.max(most, Math.abs(p.z - (from.z + (to.z - from.z) * part)));
      }
      return most;
    });
    for (const most of aside) expect(most).toBeGreaterThan(0.08);
    expect(new Set(aside).size).toBe(SEEDS.length);
  });

  it('ft_1_66.AC13 out and in he goes through the middle of the open window', () => {
    for (const seed of SEEDS) for (const [from, to] of [[spot(PERCHES.sill), OUTSIDE], [spot(PERCHES.easel), OUTSIDE], [OUTSIDE, spot(PERCHES.sill)]] as const) {
      const { ms, at } = flightWay(from, to, seed);
      let nearest = 9;
      for (let t = 0; t < ms; t += 5) nearest = Math.min(nearest, far(at(t), WINDOW));
      expect(nearest).toBeLessThan(0.3);
    }
  });
});
