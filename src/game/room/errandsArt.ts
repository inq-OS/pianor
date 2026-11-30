/**
 * Errands from home in the room (ft_Y_17 step 4): the carrier's placeholder in the doorway, the list sheet's tick boxes and
 * picture cells, and the names the room says. Placeholders until the painter's pictures come (TODO(painter, R3) in ft_Y_17).
 */
import wanderers from '../../../content/world/wanderers.json';
import type { Carrier, ErrandState, Prize } from '../../core/errands/errands';
import { t, type StringKey } from '../../core/text/strings';
import { createBitmap, type Bitmap } from '../ui/pixel/bitmap';
import { C } from '../ui/pixel/palette';

/** The carrier standing in the doorway, as the teacher's box is: a framed box on the door's foot. */
export const CARRIER_BOX = { w: 14, h: 34 } as const;
/** One row of the list sheet: the picture cell, the words, the tick box. */
export const SHEET = { row: 16, box: 13, picture: 13, pad: 6, w: 220 } as const;

function framed(w: number, h: number, edge: number, fill: number = C.clear): { width: number; height: number; pixels: Uint8Array } {
  const b = createBitmap(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) b.pixels[y * w + x] = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? edge : fill;
  }
  return b;
}

/** The carrier's placeholder: a framed box in the carrier's own colour. */
export function carrierBox(carrier: Carrier): Bitmap {
  const edge = carrier.kind === 'kiur' ? C.gold : carrier.kind === 'wanderer' ? C.orange : C.pink;
  return framed(CARRIER_BOX.w, CARRIER_BOX.h, edge);
}

/** A tick box in its state: empty, ticked (an ink tick), confirmed (sealed green with a white tick), sent back (red, empty). */
export function tickBox(state: ErrandState): Bitmap {
  const n = SHEET.box;
  const edge = state === 'sent-back' ? C.red : state === 'confirmed' ? C.leafDark : C.ink;
  const b = framed(n, n, edge, state === 'confirmed' ? C.leaf : C.white);
  if (state === 'ticked' || state === 'confirmed') {
    const ink = state === 'confirmed' ? C.white : C.ink;
    // a tick: down from the left, then up to the right, two pixels thick
    const points: [number, number][] = [];
    for (let i = 0; i < 3; i++) points.push([3 + i, 6 + i]);
    for (let i = 0; i < 6; i++) points.push([5 + i, 8 - i]);
    for (const [x, y] of points) {
      b.pixels[y * n + x] = ink;
      b.pixels[(y + 1) * n + x] = ink;
    }
  }
  return b;
}

/** The errand's picture cell: an empty card until the painter's pictures come. */
export function pictureCell(): Bitmap {
  return framed(SHEET.picture, SHEET.picture, C.umberDark, C.cream);
}

/** The carrier's name as the room says it. */
export function carrierLabel(carrier: Carrier): string {
  if (carrier.kind === 'kiur') return t('room.kiur');
  if (carrier.kind === 'visitor') return t(`errands.visitor.${carrier.id}` as StringKey);
  const wanderer = wanderers.wanderers.find((w) => w.id === carrier.id);
  return wanderer ? t(wanderer.name as StringKey) : carrier.id;
}

/** The prize as the carrier names it. */
export function prizeLabel(prize: Prize): string {
  if (prize.kind === 'none') return '';
  if (prize.kind === 'token') return t(`errands.token.${prize.token}` as StringKey);
  return t(prize.kind === 'game-coins' ? 'errands.prize.gameCoins' : 'errands.prize.errandCoins', { n: prize.count });
}
