/**
 * The adventure's tools as they lie in the backpack (ft_1_84 rules 3 and 11), on the fine grid, the size of a prize
 * (`ITEM_SIZE`): the reading lamp, the wooden mallet and the shell, each with a row of studs under it, one lit for every step
 * it has grown. Own art, plain sketches: TODO(painter) in ft_1_84.
 */
import { createBitmap, type Bitmap } from './bitmap';
import { ITEM_SIZE } from './itemArt';
import { C } from './palette';
import { aslant, blob } from './prizeArt';

/** The tools that have a picture; the others are not in the backpack yet. */
export type PicturedTool = 'lamp' | 'mallet' | 'shell';

const LINE = C.umberDeep;
/** The middle of the thing, over the studs. */
const MIDDLE = { x: 28, y: 17 } as const;

/** A box of one ink with a dark line round it. */
function box(out: Bitmap, x0: number, y0: number, w: number, h: number, ink: number): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    out.pixels[y * out.width + x] = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1 ? LINE : ink;
  }
}

const DRAW: Readonly<Record<PicturedTool, (out: Bitmap) => void>> = {
  lamp: (out) => {
    const { x, y } = MIDDLE;
    // the carrying ring, the roof, the glass with its flame, the foot
    blob(out, { x, y: y - 11 }, { x: 6, y: 6 }, LINE, (u, v) => (u * u + v * v < 0.35 ? 0 : C.brownLight));
    box(out, x - 8, y - 7, 16, 4, C.brownLight);
    blob(out, { x, y: y + 3 }, { x: 10, y: 8.5 }, LINE, (u, v) => (u * u + v * v < 0.14 ? C.downLight : u * u + v * v < 0.5 ? C.goldLight : C.gold));
    box(out, x - 9, y + 10, 18, 4, C.brownLight);
  },
  mallet: (out) => {
    aslant(out, { x: 8, y: 31 }, { x: 40, y: 7 }, LINE, () => 3, (_, v) => (v < -0.5 ? C.buff : C.brownLight));
    aslant(out, { x: 27, y: 2 }, { x: 45, y: 26 }, LINE, () => 7.5, (u, v) => (u < 0.14 || u > 0.86 ? C.brownDark : v < -2 ? C.buff : v > 4 ? C.brown : C.brownLight));
  },
  shell: (out) => {
    // a whelk's cone, its whorls winding to the tip, and its open mouth
    aslant(out, { x: 12, y: 27 }, { x: 48, y: 5 }, LINE, (u) => 12 * Math.pow(1 - u, 0.75), (u, v) => ((u * 5 + v * 0.03) % 1 < 0.2 ? C.buffDark : v < 0 ? C.downLight : C.buff));
    blob(out, { x: 17, y: 25 }, { x: 8, y: 6 }, LINE, (u, v) => (u * u + v * v < 0.45 ? C.umberDark : C.buffDark));
  },
};

/** The tool `id` in the bag, grown `step` of `steps`. */
export function toolPicture(id: PicturedTool, step: number, steps: number): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height), gap = 9;
  DRAW[id](out);
  for (let i = 0; i < steps; i++) blob(out, { x: MIDDLE.x + (i - (steps - 1) / 2) * gap, y: 36.5 }, { x: 3, y: 3 }, LINE, () => (i < step ? C.goldLight : C.umber));
  return out;
}
