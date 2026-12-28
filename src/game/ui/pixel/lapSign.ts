import { MARK } from '../../../core/text/marks';
import { blit, createBitmap, inkBounds, zoomed, type Bitmap } from './bitmap';
import { renderMarks } from './font';
import { C } from './palette';

/** "Once more" as a picture on a board: the game's mark of a lap, large, with no empty rows round it. */
export function lapSign(): Bitmap {
  const mark = renderMarks(MARK.lap, C.gold), ink = inkBounds(mark)!;
  const sign = createBitmap(ink.right - ink.left, ink.bottom - ink.top);
  blit(sign, mark, -ink.left, -ink.top);
  return zoomed(sign, 3);
}
