import type { Rect } from './rect';

/**
 * The row under the staff of the grind screen (ft_1_67 rule 11): the mistakes as chips from its left end, with an arrow at each
 * side when they do not all fit, and at its right end the rings of the laps held and, for a lap with the click, its start.
 * Pure, in layout cells. `AX-3 provisional:` the sizes (a young student's finger, d293).
 */
export const GRIND_ROW = { rows: 21, chip: { w: 31, h: 17 }, gap: 4, side: 5, arrow: 11, ring: 11, ringGap: 2, start: 19, ringsMost: 4 } as const;

export interface GrindRowLayout {
  /** The chips in sight, each by its place in the row of all. */
  chips: { index: number; box: Rect }[];
  /** The arrows to the chips before and after those in sight; null when every chip is. */
  arrows: { before: Rect; after: Rect } | null;
  /** One circle per lap the chip needs, left to right; none when they are too many (`ringsMost`): `count` stands for them. */
  rings: { cx: number; cy: number; r: number }[];
  /** The rings' place as a whole, where a count is written when they are too many. */
  ringsBox: Rect;
  start: Rect;
}

/** How many chips stand side by side in a row `width` wide, all of them or those between two arrows. */
function chipsInSight(width: number, count: number): number {
  const G = GRIND_ROW;
  const right = G.start + G.gap + G.ringsMost * (G.ring + G.ringGap) + G.gap;
  const room = width - 2 * G.side - right;
  const fit = (w: number) => Math.max(1, Math.floor((w + G.gap) / (G.chip.w + G.gap)));
  return count <= fit(room) ? count : fit(room - 2 * (G.arrow + G.gap));
}

/** The first chip in sight so that chip `at` is, keeping `from` where it can. */
export function chipWindow(width: number, count: number, at: number, from: number): number {
  const shown = chipsInSight(width, count);
  return Math.max(0, Math.min(count - shown, Math.min(at, Math.max(from, at - shown + 1))));
}

/** The row at `y` across a screen `width` wide: `from` the first chip in sight, `laps` the laps the chip needs. */
export function grindRow(width: number, y: number, count: number, from: number, laps: number): GrindRowLayout {
  const G = GRIND_ROW;
  const shown = chipsInSight(width, count);
  const cy = y + G.rows / 2, top = Math.floor(cy - G.chip.h / 2);
  const paged = shown < count;
  const arrowAt = (x: number): Rect => ({ x, y: top, w: G.arrow, h: G.chip.h });
  const left = G.side + (paged ? G.arrow + G.gap : 0);
  const chips = Array.from({ length: shown }, (_, i) => ({ index: from + i, box: { x: left + i * (G.chip.w + G.gap), y: top, w: G.chip.w, h: G.chip.h } }));
  const start = { x: width - G.side - G.start, y: Math.floor(cy - G.start / 2), w: G.start, h: G.start };
  const ringsW = G.ringsMost * (G.ring + G.ringGap) - G.ringGap;
  const ringsBox = { x: start.x - G.gap - ringsW, y: Math.floor(cy - G.ring / 2), w: ringsW, h: G.ring };
  // the rings end by the start, so they stay in place from one lap to the next
  const rings = laps > G.ringsMost ? [] : Array.from({ length: laps }, (_, i) => ({ cx: ringsBox.x + ringsW - G.ring / 2 - (laps - 1 - i) * (G.ring + G.ringGap), cy, r: G.ring / 2 }));
  return { chips, arrows: paged ? { before: arrowAt(G.side), after: arrowAt(left + shown * (G.chip.w + G.gap)) } : null, rings, ringsBox, start };
}
