import { describe, expect, it } from 'vitest';
import { STAR_AREA, starField } from './stars';

describe('starField', () => {
  const sky = { x0: 0, x1: 640, top: 0, bottom: 120, seed: 21 };
  const paint = (s = sky) => {
    const put = new Map<string, number>();
    const count = starField(s, [9, 8], (x, y, c) => put.set(`${x},${y}`, c));
    return { put, count };
  };

  it('sows about one star per STAR_AREA fine pixels, as the 1991 nights do', () => {
    const { count } = paint();
    const expected = (640 * 120) / STAR_AREA;
    expect(count).toBeGreaterThan(expected * 0.6);
    expect(count).toBeLessThan(expected * 1.5);
  });

  it('keeps the stars inside the dark part of the sky it is given', () => {
    const { put } = paint({ ...sky, x0: 100, x1: 300, top: 20, bottom: 60 });
    for (const key of put.keys()) {
      const [x, y] = key.split(',').map(Number) as [number, number];
      expect(x).toBeGreaterThanOrEqual(100);
      expect(x).toBeLessThan(300);
      expect(y).toBeGreaterThanOrEqual(20);
      expect(y).toBeLessThan(60);
    }
  });

  it('lays both small dabs and bright crosses, and paints the same sky every time', () => {
    const a = paint(), b = paint();
    expect([...a.put.values()]).toContain(9);
    expect([...a.put.values()]).toContain(8);
    expect([...a.put.entries()]).toEqual([...b.put.entries()]);
  });
});
