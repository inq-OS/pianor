import { describe, expect, it } from 'vitest';
import { placeTags, signSpot, tagTail } from './navTags';

const AREA = { x: 0, y: 0, w: 340, h: 180 }, SIZE = { w: 24, h: 20 };
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) >= SIZE.w || Math.abs(a.y - b.y) >= SIZE.h;

describe('the tags of the piano navigation', () => {
  it('ft_1_90.AC6 a tag stands under its thing, or over one at the foot of the screen', () => {
    expect(placeTags([{ x: 100, y: 50, w: 20, h: 30 }], SIZE, AREA)[0]).toMatchObject({ x: 98, y: 81 });
    expect(placeTags([{ x: 100, y: 140, w: 20, h: 40 }], SIZE, AREA)[0]!.y).toBeLessThan(140);
  });

  it('ft_1_90.AC6 a large thing carries its tag on its foot', () => {
    expect(placeTags([{ x: 100, y: 40, w: 60, h: 80 }], SIZE, AREA)[0]).toEqual({ x: 118, y: 99, ...SIZE });
  });

  it('ft_1_90.AC6 tags of things close together never cover one another, nor what is kept free', () => {
    const things = Array.from({ length: 8 }, (_, i) => ({ x: 100 + 9 * i, y: 60, w: 8, h: 8 }));
    const taken = { x: 100, y: 69, w: 24, h: 20 };
    const tags = placeTags(things, SIZE, AREA, [taken]);
    tags.forEach((a, i) => {
      expect(apart(a, taken)).toBe(true);
      tags.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true));
    });
  });

  it('ft_1_90.AC6 a tail leads from a tag into its thing, and there is none when the tag stands on it', () => {
    expect(tagTail({ x: 0, y: 0, w: 20, h: 20 }, { x: 50, y: 0, w: 10, h: 20 })).toEqual({ from: { x: 20, y: 10 }, to: { x: 51.5, y: 10 } });
    // well inside a large thing, just inside the edge of a button, whose mark stays in sight
    expect(tagTail({ x: 0, y: 0, w: 20, h: 20 }, { x: 0, y: 40, w: 20, h: 40 })!.to.y).toBe(52);
    expect(tagTail({ x: 0, y: 0, w: 20, h: 20 }, { x: 2, y: 40, w: 16, h: 16 })!.to).toEqual({ x: 10, y: 41.5 });
    expect(tagTail({ x: 10, y: 10, w: 20, h: 20 }, { x: 0, y: 0, w: 40, h: 40 })).toBeNull();
  });

  it('ft_1_90.AC25 the sign of an end key stands in its corner, and over a small thing there, never far from it', () => {
    const at = { x: 2, y: 163, w: 31, h: 15 };
    expect(signSpot(at, AREA, [])).toEqual(at);
    // a list's pager in the corner stays in sight
    const pager = { x: 4, y: 164, w: 40, h: 12 };
    const moved = signSpot(at, AREA, [pager]);
    expect(moved.x).toBe(2);
    expect(moved.y).toBeLessThan(at.y);
    expect(moved.y).toBeGreaterThan(at.y - 16);
    // the foot of a large thing may be covered, and a corner full to the middle gives no better place
    expect(signSpot(at, AREA, [{ x: 0, y: 60, w: 90, h: 120 }])).toEqual(at);
    expect(signSpot(at, AREA, Array.from({ length: 12 }, (_, i) => ({ x: 0, y: i * 15, w: 40, h: 14 })))).toEqual(at);
  });
});
