import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import { distance, type WorldPoint } from './world';
import { alongWay, wayBetween, wayLength, type Path } from './ways';

const path = (...points: [number, number][]): Path => ({ points: points.map(([x, y]) => ({ x, y })) });
const p = (x: number, y: number): WorldPoint => ({ x, y });

describe('the way between two places (ft_1_24.AC5)', () => {
  it('ft_1_24.AC5 goes to the nearest path, along it and off it again', () => {
    expect(wayBetween([path([0, 0], [100, 0])], p(20, 10), p(70, -5))).toEqual([p(20, 10), p(20, 0), p(70, 0), p(70, -5)]);
  });

  it('ft_1_24.AC5 takes the shorter of two ways, and changes paths where they meet', () => {
    const round = path([0, 0], [0, 50], [100, 50], [100, 0]), across = path([0, 0], [100, 0]);
    expect(wayLength(wayBetween([round, across], p(0, 0), p(100, 0)))).toBeCloseTo(100);
    expect(wayLength(wayBetween([round], p(0, 0), p(100, 0)))).toBeCloseTo(200);
    // a path that ends in the grass a little before the next one is walked on to it; one far off is not
    expect(wayBetween([path([0, 0], [50, 0]), path([70, -200], [70, 100])], p(0, 0), p(70, 80))).toEqual([p(0, 0), p(50, 0), p(70, 0), p(70, 80)]);
    expect(wayBetween([path([0, 0], [50, 0]), path([200, 0], [300, 0])], p(0, 0), p(300, 0))).toEqual([p(0, 0), p(300, 0)]);
    expect(wayBetween([], p(0, 0), p(3, 4))).toEqual([p(0, 0), p(3, 4)]);
  });

  it('ft_1_24.AC5 on any grid of paths no shorter way exists: it is as long as the streets between the places, there and back', () => {
    const grid = Array.from({ length: 5 }, (_, i) => [path([0, i * 50], [200, i * 50]), path([i * 50, 0], [i * 50, 200])]).flat();
    const random = Random.derive('ways');
    for (let n = 0; n < 100; n++) {
      const corner = (): WorldPoint => p(random.int(0, 4) * 50, random.int(0, 4) * 50), a = corner(), b = corner(), way = wayBetween(grid, a, b);
      expect(wayLength(way)).toBeCloseTo(Math.abs(a.x - b.x) + Math.abs(a.y - b.y));
      expect(wayLength(wayBetween(grid, b, a))).toBeCloseTo(wayLength(way));
      way.forEach((q, i) => expect(i === 0 || q.x === way[i - 1]!.x || q.y === way[i - 1]!.y).toBe(true));
    }
  });

  it('ft_1_24.AC5 a walker is on its way at every distance, from its start to its end', () => {
    const way = [p(0, 0), p(30, 0), p(30, 40), p(10, 40)];
    expect(alongWay(way, 0)).toEqual({ at: p(0, 0), east: true });
    expect(alongWay(way, 50)).toEqual({ at: p(30, 20), east: true });
    expect(alongWay(way, 80)).toEqual({ at: p(20, 40), east: false });
    expect(alongWay(way, 500).at).toEqual(p(10, 40));
    for (let m = 1; m <= 90; m++) expect(distance(alongWay(way, m - 1).at, alongWay(way, m).at)).toBeLessThanOrEqual(1.0001);
  });
});
