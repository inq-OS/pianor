import { describe, expect, it } from 'vitest';
import { planLines, rowTags } from './navLines';

const TAG = { w: 15, h: 13 }, WIDTH = 320;
const box = (x: number, y: number, w = 20) => ({ x, y, w, h: 12, boxed: true, bar: false });
const word = (x: number, y: number, w = 60) => ({ x, y, w, h: 12, boxed: false, bar: false });

describe('the notes on a page of close lines', () => {
  it('ft_1_90.AC17 in a form each line of several things is chosen first, a line of one thing at once', () => {
    const things = [box(170, 40), box(195, 40), box(170, 53), box(195, 53), box(170, 66), { ...box(280, -20), bar: true }];
    const { lines, tags } = planLines(things, TAG, WIDTH);
    expect(lines.map((l) => l.things)).toEqual([[0, 1], [2, 3]]);
    // the tag stands after the line's last box, level with it
    expect(lines[0]!.tag).toEqual({ x: 223.5, y: 46, tail: false });
    expect([...tags.keys()]).toEqual([4, 5]);
    // the toolbar's own hangs under it
    expect(tags.get(5)!.y).toBeGreaterThan(-8);
  });

  it('ft_1_90.AC17 one row of tabs is no form, nor are rows with room between them', () => {
    expect(planLines([box(10, 20), box(40, 20), box(70, 20)], TAG, WIDTH)).toEqual({ lines: [], tags: new Map() });
    expect(planLines([box(10, 20), box(40, 20), box(10, 60), box(40, 60)], TAG, WIDTH)).toEqual({ lines: [], tags: new Map() });
  });

  it('ft_1_90.AC17 each line of a list has its small tag after its words, inside the page at its edge', () => {
    const { lines, tags } = planLines([word(10, 20), word(10, 33), word(200, 20, 115), word(200, 33)], TAG, WIDTH);
    expect(lines).toEqual([]);
    expect(tags.get(0)).toEqual({ x: 78.5, y: 26, tail: false });
    expect(tags.get(2)!.x).toBe(311.5);
  });

  it('ft_1_90.AC17 a row on both pages of a book is two lines', () => {
    const { lines } = planLines([box(10, 40), box(35, 40), box(170, 40), box(195, 40), box(170, 53), box(195, 53)], TAG, WIDTH);
    expect(lines.map((l) => l.things)).toEqual([[0, 1], [2, 3], [4, 5]]);
  });

  it('ft_1_90.AC17 the tags of a line stand in a row over it, apart from one another, under it at the head of the page', () => {
    const row = [0, 1, 2, 3, 4, 5].map((i) => box(100 + 12 * i, 60, 10));
    const tags = rowTags(row, TAG, WIDTH);
    tags.slice(1).forEach((t, i) => expect(t.x - tags[i]!.x).toBeGreaterThanOrEqual(TAG.w));
    expect(tags.every((t) => t.y + TAG.h / 2 < 60 && t.tail)).toBe(true);
    expect(rowTags([box(10, 4)], TAG, WIDTH)[0]!.y).toBeGreaterThan(16);
  });

  it('ft_1_90.AC17 the letters of a register, close beside one another, have small tags in a row over them', () => {
    const { tags } = planLines(Array.from({ length: 18 }, (_, i) => word(30 + 14 * i, 160, 12)), TAG, WIDTH);
    expect(tags.size).toBe(18);
    expect(tags.get(0)!.y).toBeLessThan(160);
  });

  it('ft_1_90.AC17 the lines of two lists side by side are lines of their own, and those closer than a tag have theirs in two columns', () => {
    const { lines, tags } = planLines([word(5, 20, 105), word(150, 20, 105), word(5, 29, 105), word(150, 29, 105)], TAG, WIDTH);
    expect(lines).toEqual([]);
    expect(tags.size).toBe(4);
    const [a, b] = [tags.get(0)!, tags.get(2)!];
    expect(b.x - a.x).toBe(TAG.w);
  });

  it('ft_1_90.AC17 a box with its name after it has its tag before it', () => {
    const { tags } = planLines([box(30, 20, 40), box(30, 46, 40)], TAG, WIDTH, true);
    expect(tags.get(0)).toEqual({ x: 23.5, y: 26, tail: false });
  });

  it('ft_1_90.AC17 a wide line of a list has its tag after its words, not at its far end', () => {
    const { tags } = planLines([{ ...word(5, 20, 150), end: 60 }, { ...word(5, 33, 150), end: 80 }], TAG, WIDTH);
    expect([tags.get(0)!.x, tags.get(1)!.x]).toEqual([68.5, 88.5]);
  });

  it('ft_1_90.AC17 the tags of a line stand under it when nothing is close under it, off the lines over it', () => {
    const row = [box(100, 60), box(125, 60)];
    expect(rowTags(row, TAG, WIDTH, [box(100, 47)])[0]!.y).toBeGreaterThan(72);
    expect(rowTags(row, TAG, WIDTH, [box(100, 47), box(100, 73)])[0]!.y).toBeLessThan(60);
  });
});
