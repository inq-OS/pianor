import type { Point } from '../../../core/layout/keriMap';
import type { Rect } from '../../../core/layout/rect';
import { blit, type Bitmap } from './bitmap';
import { renderText } from './font';
import { panelBitmap } from './frames';
import { C } from './palette';

/** The room round a name's letters, and how tall its plate is (fine pixels). */
const PLATE = { side: 4, rows: 14 } as const;

/** A map place's name on a small plate, its letters on single fine pixels. */
export function nameTag(name: string, lit: boolean): Bitmap {
  const letters = renderText(name, { color: C.ink }), out = panelBitmap(letters.width + 2 * PLATE.side, PLATE.rows, lit ? 'cardHover' : 'bubble');
  blit(out, letters, PLATE.side, 3);
  return out;
}

/** Where a plate lies that stands with the middle of its foot on `tag`. */
export const plateAt = (tag: Point, plate: Bitmap): Rect => ({ x: tag.x - Math.floor(plate.width / 2), y: tag.y - plate.height, w: plate.width, h: plate.height });
