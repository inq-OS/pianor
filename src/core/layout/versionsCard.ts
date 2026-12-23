import { pageOf, type PageSlice } from './paging';
import type { Rect } from './rect';

/** The versions card's measures in layout cells (ft_1_80 rule 8): AX-3 provisional. */
const CARD = { margin: 6, pad: 8, width: 280, heading: 14, row: 20, gap: 3, foot: 16, footGap: 4, side: 22, apart: 6 } as const;

export interface VersionsCardLayout {
  panel: Rect;
  heading: { x: number; y: number; w: number };
  /** The rows of this page, each with the room for a small button at its right end. */
  rows: { row: Rect; side: Rect }[];
  slice: PageSlice;
  /** The buttons at the foot: the card's own at the left, the last change taken back beside it, the page buttons and the page's number in the middle, the way out at the right. */
  foot: { left: Rect; undo: Rect; previous: Rect; page: { x: number; y: number }; next: Rect; right: Rect };
}

/**
 * The card that lists `total` pieces over a screen `width` by `height`, on page `page` (or the page that holds row `of`): as many rows as fit, the card no
 * higher than they need. With `apart` the last row of all stands away from the others (the piece about to leave the song).
 */
export function versionsCardLayout(width: number, height: number, total: number, page: number | { of: number }, apart = false): VersionsCardLayout {
  const { margin, pad, row, gap } = CARD;
  const w = Math.min(width - 2 * margin, CARD.width);
  const rest = 2 * pad + CARD.heading + CARD.footGap + CARD.foot + (apart ? CARD.apart : 0);
  const fit = Math.max(1, Math.floor((height - 2 * margin - rest + gap) / (row + gap)));
  const slice = pageOf(total, typeof page === 'number' ? page : page.of / fit, { singlePageMax: fit, perPage: fit });
  // every page as high as a full one, so the page buttons stay under the pointer
  const lines = slice.paged ? fit : slice.count;
  const h = rest + lines * (row + gap) - gap;
  const x = Math.floor((width - w) / 2);
  const y = Math.max(margin, Math.floor((height - h) / 2));
  const inner = w - 2 * pad;
  const rows = Array.from({ length: slice.count }, (_, i) => {
    const away = apart && slice.first + i === total - 1 ? CARD.apart : 0;
    const top = y + pad + CARD.heading + i * (row + gap) + away;
    return {
      row: { x: x + pad, y: top, w: inner - CARD.side - gap, h: row },
      side: { x: x + pad + inner - CARD.side, y: top, w: CARD.side, h: row },
    };
  });
  const footY = y + h - pad - CARD.foot;
  const middle = x + Math.floor(w / 2);
  const button = (left: number, wide: number): Rect => ({ x: left, y: footY, w: wide, h: CARD.foot });
  return {
    panel: { x, y, w, h }, heading: { x: x + pad, y: y + pad, w: inner }, rows, slice,
    foot: { left: button(x + pad, 34), undo: button(x + pad + 37, 22), previous: button(middle - 42, 22), page: { x: middle, y: footY + 5 }, next: button(middle + 20, 22), right: button(x + pad + inner - 56, 56) },
  };
}
