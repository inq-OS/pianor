import { STAND_PICTURE } from '../../../core/layout/standPanel';
import { ART_DETAIL } from '../../../core/layout/frame';
import { blit, createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';

/**
 * Kiur's sheets of new tunes (ft_1_74): a pile that grows by a sheet a tune, each a step to the right and down. AX-3
 * provisional: a first sketch from shapes; the painter draws the real ones (the TODO in ft_1_74). In fine pixels.
 */
const SHEET = { w: 18, h: 23, fold: 5, step: { x: 6, y: 2 } } as const;
/** No pile is drawn higher than this: it shows that tunes were played, never a count to compare. */
const MOST = 12;

function sheet(): Bitmap {
  const { w, h, fold } = SHEET;
  const out = createBitmap(w, h);
  const pen = (x: number, y: number, c: number) => { out.pixels[y * w + x] = c; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cut = x - (w - 1 - fold) - y;
    if (cut > 0) continue;
    pen(x, y, x === 0 || y === 0 || x === w - 1 || y === h - 1 || cut === 0 ? C.ink : C.down);
  }
  for (const y of [11, 14, 17]) for (let x = 3; x < w - 3; x++) pen(x, y, C.downShade);
  for (let y = 8; y < 17; y++) pen(9, y, C.ink);
  for (let y = 15; y < 18; y++) for (let x = 6; x < 10; x++) pen(x, y, C.ink);
  return out;
}

/** A pile of `count` sheets. */
export function tunePile(count: number): Bitmap {
  const n = Math.max(1, Math.min(MOST, count)), one = sheet();
  const out = createBitmap(SHEET.w + (n - 1) * SHEET.step.x, SHEET.h + SHEET.step.y);
  for (let i = 0; i < n; i++) blit(out, one, i * SHEET.step.x, (i % 2) * SHEET.step.y);
  return out;
}

/** The pile as a picture of Kiur's board (`STAND_PICTURE`), beside Learn and Take turns. */
export function tunesPicture(): Bitmap {
  const out = createBitmap(STAND_PICTURE.w * ART_DETAIL, STAND_PICTURE.h * ART_DETAIL);
  const pile = tunePile(4);
  blit(out, pile, Math.floor((out.width - pile.width) / 2), Math.floor((out.height - pile.height) / 2));
  return out;
}
