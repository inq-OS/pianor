/**
 * The exercise suggested on the room's tucked map (core_26 rule 9): a small gold card by the title, with a note on staff lines
 * for the note names, an ear for the notes by ear, notes going up for a scale and stacked on one stem for a chord, so it is never taken for the pointer to a piece. A plain sketch:
 * TODO(painter, R2) in core_26 draws it.
 */
import { blit, createBitmap, fromAscii, type Bitmap } from './bitmap';
import { ICONS } from './iconArt';
import { C } from './palette';

export const EXERCISE_CARD = { w: 15, h: 14 } as const;

function card(symbol: Bitmap): Bitmap {
  const { w, h } = EXERCISE_CARD;
  const out = createBitmap(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sideX = x === 0 || x === w - 1, sideY = y === 0 || y === h - 1;
    if (sideX && sideY) continue;
    out.pixels[y * w + x] = sideX || sideY ? C.ink : y === h - 2 ? C.brown : C.goldDark;
  }
  blit(out, symbol, Math.floor((w - symbol.width) / 2), Math.floor((h - symbol.height) / 2));
  return out;
}

const STAFF_NOTE = ['.......k...', 'bbbbbbbkbbb', '.......k...', 'bbbbbbbkbbb', '.......k...', 'bbbbbbbkbbb', '....kkkk...', 'bbbkkkkkbbb', '....kkk....', 'bbbbbbbbbbb'];

// the stand's own pictures of the two (`standArt.ts`), small: three notes going up in steps, and three on one stem
const NOTES_UP = ['.........k.', '.........k.', '.....k...k.', '.....k...k.', '.k...k.kkk.', '.k...k.kkk.', '.k.kkk.....', '.k.kkk.....', 'kkk........', 'kkk........'];
const NOTES_STACKED = ['......k', '......k', '.kkkkkk', 'kkkkkkk', '......k', '.kkkkkk', 'kkkkkkk', '......k', '.kkkkkk', 'kkkkkk.'];

export const scaleCard = (): Bitmap => card(fromAscii(NOTES_UP, { k: C.ink }));
export const chordCard = (): Bitmap => card(fromAscii(NOTES_STACKED, { k: C.ink }));
export const noteCard = (): Bitmap => card(fromAscii(STAFF_NOTE, { k: C.ink, b: C.brownDark }));
export const earCard = (): Bitmap => card(ICONS.ear);
