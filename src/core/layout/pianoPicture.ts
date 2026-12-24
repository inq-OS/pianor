/** A small picture of a piano's keys from `low` to `high`, filling a box (the piano setup, ft_1_88). Pure: the screen draws the rectangles. */
import { isWhiteKey } from '../chart/pitch';
import type { Rect } from './rect';

export interface PictureKey {
  readonly midi: number;
  readonly white: boolean;
  readonly rect: Rect;
}

/** A black key's width over a white key's, and its height over the picture's. */
const BLACK = { w: 0.6, h: 0.6 } as const;

/** The keys, white ones first so that the black ones are drawn over them. A black key at either end keeps inside the box. */
export function pianoPicture(low: number, high: number, box: Rect): PictureKey[] {
  const midis = Array.from({ length: Math.max(0, high - low + 1) }, (_, i) => low + i);
  const whites = midis.filter(isWhiteKey);
  if (whites.length === 0) return [];
  const w = box.w / whites.length;
  const blackWidth = w * BLACK.w;
  const keys: PictureKey[] = whites.map((midi, i) => ({ midi, white: true, rect: { x: box.x + i * w, y: box.y, w, h: box.h } }));
  for (const midi of midis) {
    if (isWhiteKey(midi)) continue;
    const middle = box.x + whites.filter((m) => m < midi).length * w;
    const x = Math.min(box.x + box.w - blackWidth, Math.max(box.x, middle - blackWidth / 2));
    keys.push({ midi, white: false, rect: { x, y: box.y, w: blackWidth, h: box.h * BLACK.h } });
  }
  return keys;
}
