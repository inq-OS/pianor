import type { TuneKind } from '../../../core/band/tune';
import { ART_DETAIL } from '../../../core/layout/frame';
import type { VoiceInstrument } from '../../../core/sound/sceneVoices';
import type { SharpIcon } from '../sharp/shapes';
import { instrumentShape, kindShape, WISH_BOX, wishBox } from '../sharp/wishShapes';
import { blit, createBitmap, type Bitmap } from './bitmap';
import { renderMarks } from './font';
import { panelBitmap } from './frames';
import { C } from './palette';
import { pixelShape } from './pixelShape';

/** What a host of the student's band wishes for, as it is told: the days until then (null once it has come), and which of it the band as it is set would bring (null while nothing is agreed). */
export interface WishTold {
  readonly days: number | null;
  readonly kind: TuneKind;
  readonly instrument: VoiceInstrument | null;
  readonly met: { readonly kind: boolean; readonly with: boolean | null } | null;
}

/** In fine pixels: the card's margin, the gap between its pictures, and a leaf of the calendar. */
const PAD = 7;
const GAP = 8;
const LEAF = { w: 30, h: 36, head: 9, zoom: 3 } as const;
const PICTURE = { w: WISH_BOX.w * ART_DETAIL, h: WISH_BOX.h * ART_DETAIL } as const;

function zoomed(bitmap: Bitmap, zoom: number): Bitmap {
  const big = createBitmap(bitmap.width * zoom, bitmap.height * zoom);
  for (let y = 0; y < big.height; y++) for (let x = 0; x < big.width; x++) big.pixels[y * big.width + x] = bitmap.pixels[Math.floor(y / zoom) * bitmap.width + Math.floor(x / zoom)]!;
  return big;
}

/** A leaf of a calendar with the number of days on it. */
function leaf(days: number): Bitmap {
  const { w, h, head, zoom } = LEAF, page = createBitmap(w, h), digits = zoomed(renderMarks(String(days), C.ink, {}), zoom);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) page.pixels[y * w + x] = x < 2 || y < 2 || x >= w - 2 || y >= h - 2 ? C.ink : y < head ? C.red : C.white;
  blit(page, digits, Math.floor((w - digits.width) / 2), head + Math.floor((h - 2 - head - digits.height) / 2));
  return page;
}

/** One of the pictures; once the evening is agreed with a box in its corner, ticked when the band as it is set brings it. */
const pictured = (shape: SharpIcon, met: boolean | null): Bitmap =>
  pixelShape(met === null ? shape : { ...shape, parts: [...shape.parts, ...wishBox(shape.width - 7, shape.height - 7, met)] }, ART_DETAIL);

/** The host's wishes on a card (ft_1_83, "Events"), in fine pixels: in how many days, the instrument, and the kind of tune. */
export function wishCard({ days, kind, instrument, met }: WishTold): Bitmap {
  const played = instrument === null ? null : instrumentShape(instrument);
  const pictures = [...(days === null ? [] : [leaf(days)]), ...(played ? [pictured(played, met && met.with === true)] : []), pictured(kindShape(kind), met && met.kind)];
  const width = pictures.reduce((sum, p) => sum + p.width + GAP, 2 * PAD - GAP), card = createBitmap(width, PICTURE.h + 2 * PAD);
  blit(card, panelBitmap(card.width, card.height, 'bubble'), 0, 0);
  let x = PAD;
  for (const p of pictures) {
    blit(card, p, x, PAD + Math.floor((PICTURE.h - p.height) / 2));
    x += p.width + GAP;
  }
  return card;
}
