import { describe, expect, it } from 'vitest';
import { ART_DETAIL } from '../../../../core/layout/frame';
import { bookPages } from '../../../../core/layout/bookPages';
import { BOOK_COVER, BOOK_FORE_EDGE, BOOK_PALETTE, paintBook } from './book';

/** The open book's pages as laid out (`bookPages`) lie on its light paper, clear of the cover, the torn edge and the gutter. */
describe('the open book\'s pages', () => {
  const light = (colour: number) => ((colour >> 16) & 255) * 0.3 + ((colour >> 8) & 255) * 0.59 + (colour & 255) * 0.11 >= 125;
  for (const [w, h] of [[314, 160], [314, 175], [300, 150], [400, 160]] as const) {
    it(`are written on light paper all along their edges, in a book ${w} by ${h} cells`, () => {
      const book = paintBook(w * ART_DETAIL, h * ART_DETAIL);
      const lightAt = (x: number, y: number) => light(BOOK_PALETTE[book.pixels[y * ART_DETAIL * book.width + x * ART_DETAIL]!]!);
      const pages = bookPages({ x: 0, y: 0, w, h });
      for (const page of [pages.left, pages.right]) {
        const edges = [
          Array.from({ length: page.h }, (_, i) => lightAt(page.x, page.y + i)),
          Array.from({ length: page.h }, (_, i) => lightAt(page.x + page.w - 1, page.y + i)),
          Array.from({ length: page.w }, (_, i) => lightAt(page.x + i, page.y)),
          // the foot: the red ribbon lies across the right page's foot, so most of it, not all; the left edge runs along the torn paper
          Array.from({ length: page.w }, (_, i) => lightAt(page.x + i, page.y + page.h - 1)),
        ];
        edges.forEach((edge, i) => expect([i, edge.filter(Boolean).length / edge.length]).toEqual([i, expect.toSatisfy((f: number) => f > 0.8)]));
      }
    });
  }
});

describe('the open book is massive and loved', () => {
  const lightness = (colour: number) => ((colour >> 16) & 255) * 0.3 + ((colour >> 8) & 255) * 0.59 + (colour & 255) * 0.11;
  const warm = (colour: number) => (colour >> 16 & 255) > (colour & 255);
  const W = 628, H = 320;

  it('has no foot on the screen: it is `below` fine pixels taller, and its block of leaves runs on to its bottom row between the cover\'s sides', () => {
    const book = paintBook(W, H, 40);
    expect([book.width, book.height]).toEqual([W, H + 40]);
    const bottom = book.height - 1;
    for (let x = BOOK_COVER + BOOK_FORE_EDGE + 4; x < W - BOOK_COVER - BOOK_FORE_EDGE - 4; x++) {
      if (Math.abs(x - W / 2) < 3) continue; // the gutter
      expect([x, warm(BOOK_PALETTE[book.pixels[bottom * W + x]!]!)]).toEqual([x, true]);
    }
  });

  it('the top page\'s outer top corners are rounded: its paper starts lower at the very side than a little way in (under the gilt of the cover\'s rim)', () => {
    const book = paintBook(W, H);
    const firstPaper = (x: number) => { for (let y = BOOK_COVER - 2; y < H; y++) if (lightness(BOOK_PALETTE[book.pixels[y * W + x]!]!) >= 170) return y; return H; };
    const side = BOOK_COVER + BOOK_FORE_EDGE;
    expect(firstPaper(side + 1)).toBeGreaterThan(firstPaper(side + 12));
    expect(firstPaper(W - 1 - side - 1)).toBeGreaterThan(firstPaper(W - 1 - side - 12));
  });

  it('the top page is whole, not torn: along its top its edge never jumps more than a pixel from one column to the next', () => {
    const book = paintBook(W, H);
    const firstPaper = (x: number) => { for (let y = BOOK_COVER - 2; y < H; y++) if (lightness(BOOK_PALETTE[book.pixels[y * W + x]!]!) >= 170) return y; return H; };
    for (const [from, to] of [[BOOK_COVER + BOOK_FORE_EDGE + 12, W / 2 - 24], [W / 2 + 24, W - BOOK_COVER - BOOK_FORE_EDGE - 12]] as const) {
      for (let x = from; x < to; x++) expect([x, Math.abs(firstPaper(x + 1) - firstPaper(x))]).toEqual([x, expect.toSatisfy((d: number) => d <= 1)]);
    }
  });
});
