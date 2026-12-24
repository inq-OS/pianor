import { describe, expect, it } from 'vitest';
import { LOOK_CHOICES, type LookPart } from '../character/studentLook';
import { bookPages } from './bookPages';
import { lookPage } from './lookPage';
import { rectBottom, rectRight, type Rect } from './rect';

const apart = (a: Rect, b: Rect): boolean => rectRight(a) <= b.x || rectRight(b) <= a.x || rectBottom(a) <= b.y || rectBottom(b) <= a.y;

describe('the page of the student\'s look (ft_1_07.AC18)', () => {
  for (const height of [157, 163, 180, 200]) it(`gives every choice a box of its own inside the right page, big enough to press (${height} rows)`, () => {
    const pages = bookPages({ x: 3, y: 17, w: 314, h: height - 17 + 10 }), layout = lookPage(pages), { right } = pages;
    const boxes = (Object.keys(LOOK_CHOICES) as LookPart[]).flatMap((part) => {
      expect(layout.choices[part]).toHaveLength(LOOK_CHOICES[part].length);
      return layout.choices[part];
    });
    for (const [i, box] of boxes.entries()) {
      expect(box.x >= right.x && box.y >= right.y && rectRight(box) <= rectRight(right) && rectBottom(box) <= rectBottom(right)).toBe(true);
      expect(Math.min(box.w, box.h)).toBeGreaterThanOrEqual(12);
      for (const other of [...boxes.slice(i + 1), ...layout.rules]) expect(apart(box, other)).toBe(true);
    }
  });

  it('stands every choice in one of four columns, so the arrow keys step from row to row past none', () => {
    const { choices } = lookPage(bookPages({ x: 3, y: 17, w: 314, h: 156 }));
    expect(new Set(Object.values(choices).flat().map((box) => box.x)).size).toBe(4);
  });
});
