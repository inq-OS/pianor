import type { DotState } from '../../../core/exchange/concept';
import { MARK } from '../../../core/text/marks';
import { blit, createBitmap, type Bitmap } from './bitmap';
import { drawnText, renderText } from './font';
import { barBitmap, panelBitmap } from './frames';
import { C } from './palette';
import { symbolBitmap } from './skillArt';

/** What is learned with a character and how far the student is in it (ft_1_22.AC25). */
export interface Learned {
  /** A concept ladder or a skill, by which its symbol is found (`symbolBitmap`). */
  readonly sign: string;
  readonly name: string;
  /** The level now, and the one before the game where it rose. */
  readonly level: number;
  readonly from?: number;
  /** A dot a level of a concept's ladder, or the share of the way to a skill's next level. */
  readonly way: readonly DotState[] | number;
}

const PAD = 4, GAP = 4, DOT = 5, BAR = { w: 48, h: 5 } as const;

/** The dots of a ladder: gold when reached, a gold ring for the next, umber after. */
function wayDots(dots: readonly DotState[]): Bitmap {
  const out = createBitmap(Math.max(1, dots.length * (DOT + 1) - 1), DOT);
  dots.forEach((state, i) => {
    for (let y = 0; y < DOT; y++) for (let x = 0; x < DOT; x++) {
      const edge = x === 0 || y === 0 || x === DOT - 1 || y === DOT - 1;
      out.pixels[y * out.width + i * (DOT + 1) + x] = state === 'reached' || (state === 'next' && edge) ? C.gold : state === 'next' ? C.clear : C.umber;
    }
  });
  return out;
}

/** The parts of a plate in a row, each on the middle line. */
export function learnRow({ sign, name, level, from, way }: Learned): Bitmap {
  const parts = [
    symbolBitmap(sign, true, 'card'),
    renderText(drawnText(name), { color: C.white }),
    renderText(drawnText(from === undefined ? String(level) : `${from} ${MARK.to} ${level}`), { color: C.gold }),
    typeof way === 'number' ? barBitmap(BAR.w, BAR.h, way) : wayDots(way),
  ];
  const h = Math.max(...parts.map((p) => p.height));
  const out = createBitmap(parts.reduce((w, p) => w + p.width + GAP, -GAP), h);
  let x = 0;
  for (const part of parts) {
    blit(out, part, x, Math.floor((h - part.height) / 2));
    x += part.width + GAP;
  }
  return out;
}

/** The row on a plate of its own, as it stands in the picture while a character talks. */
export function learnPlate(learned: Learned): Bitmap {
  const row = learnRow(learned), plate = createBitmap(row.width + 2 * PAD, row.height + 2 * PAD);
  blit(plate, panelBitmap(plate.width, plate.height, 'panel'), 0, 0);
  blit(plate, row, PAD, PAD);
  return plate;
}
