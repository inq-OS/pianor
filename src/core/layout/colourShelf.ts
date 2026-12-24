/**
 * Where the shelf of songs puts its cards (ft_1_61 rule 13): seven columns in one row, in the order of the white keys that
 * pick them, C to B, as wide as the screen allows (wider than the on-screen keys under them). Pure: the screen draws what this places, in screen pixels.
 */
export const SHELF_LAYOUT = {
  /** A card's width over its column's, its height at most over the area's and at most over its width. */
  cardOfColumn: 0.86, cardOfHeight: 0.72, tallest: 1.55,
  /** A lifted card rises this share of its height. */
  lift: 0.08,
} as const;

export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

export interface ShelfCard {
  readonly card: Box;
  /** The picture's square. */
  readonly picture: Box;
  /** The key's coloured bubble at the card's foot: its centre and radius. */
  readonly key: { readonly x: number; readonly y: number; readonly r: number };
}

/** The card of column `column` (0 to 6), `lifted` when it was pressed once. */
export function shelfCard(column: number, area: Box, lifted: boolean): ShelfCard {
  const wide = area.w / 7;
  const w = wide * SHELF_LAYOUT.cardOfColumn;
  const h = Math.min(area.h * SHELF_LAYOUT.cardOfHeight, w * SHELF_LAYOUT.tallest);
  const x = area.x + wide * column + (wide - w) / 2;
  // a little under the middle, as Kiur stands on a card
  const y = area.y + (area.h - h) * 0.7 - (lifted ? h * SHELF_LAYOUT.lift : 0);
  const r = Math.min(w * 0.24, h * 0.16);
  const pad = w * 0.08;
  const side = Math.min(w - 2 * pad, h - 2 * r - 3 * pad);
  return { card: { x, y, w, h }, picture: { x: x + (w - side) / 2, y: y + pad, w: side, h: side }, key: { x: x + w / 2, y: y + h - pad - r, r } };
}
