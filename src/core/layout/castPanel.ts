import type { Rect } from './rect.ts';

/** The side of a face in the panel, art pixels: small enough that the panel ends above the heads of those by the knoll's fire. */
const CAST_FACE = 20;
const PAD = 3;
const GAP = 3;
const PER_ROW = 12;

export interface CastPanel { readonly box: Rect; readonly faces: readonly Rect[]; /** Back to who stands here by the day. */ readonly undo: Rect }

/** A power user's panel of who is in the scene (ft_Y_20.AC9), hung from its `opener` in the top bar, inside the screen: a face each, twelve to a row, and the way back after the last. */
export function castPanel(width: number, opener: Rect, count: number): CastPanel {
  const cells = count + 1, across = Math.min(PER_ROW, cells), rows = Math.ceil(cells / PER_ROW), step = CAST_FACE + GAP;
  const w = across * step - GAP + 2 * PAD;
  const box = { x: Math.max(0, Math.min(opener.x, width - w)), y: opener.y + opener.h + GAP, w, h: rows * step - GAP + 2 * PAD };
  const at = (i: number): Rect => ({ x: box.x + PAD + (i % PER_ROW) * step, y: box.y + PAD + Math.floor(i / PER_ROW) * step, w: CAST_FACE, h: CAST_FACE });
  return { box, faces: Array.from({ length: count }, (_, i) => at(i)), undo: at(count) };
}
