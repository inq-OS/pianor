/**
 * The adventure's tools as they lie in the backpack (ft_1_84 rules 3 and 11), on the fine grid, the size of a prize
 * (`ITEM_SIZE`): the reading lamp, the wooden mallet, the rope, the shell, the signal flags and the tune book, each with a row of studs under it, one lit for every step
 * it has grown. Own art, plain sketches: TODO(painter) in ft_1_84.
 */
import type { ToolId } from '../../../core/story';
import { createBitmap, type Bitmap } from './bitmap';
import { ITEM_SIZE } from './itemArt';
import { C } from './palette';
import { aslant, blob } from './prizeArt';

const LINE = C.umberDeep;
/** The middle of the thing, over the studs. */
const MIDDLE = { x: 28, y: 17 } as const;

/** A box of one ink with a dark line round it. */
function box(out: Bitmap, x0: number, y0: number, w: number, h: number, ink: number): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    out.pixels[y * out.width + x] = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1 ? LINE : ink;
  }
}

const DRAW: Readonly<Record<ToolId, (out: Bitmap) => void>> = {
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
  rope: (out) => {
    // a coil seen from above, its end lying out of it
    const { x, y } = MIDDLE, twist = (u: number, v: number) => (Math.floor((Math.atan2(v, u) + Math.PI) * 5) % 2 === 0 ? C.buff : C.buffDark);
    aslant(out, { x: 34, y: 27 }, { x: 52, y: 22 }, LINE, () => 3, (u) => (Math.floor(u * 6) % 2 === 0 ? C.buff : C.buffDark));
    blob(out, { x: x - 2, y }, { x: 17, y: 14 }, LINE, twist);
    blob(out, { x: x - 2, y }, { x: 11.5, y: 9 }, LINE, twist);
    blob(out, { x: x - 2, y }, { x: 6, y: 4.5 }, LINE, () => C.umberDark);
  },
  flags: (out) => {
    // three on one line, two inks each
    box(out, 4, 4, 48, 3, C.buff);
    for (const [x, one, two] of [[6, C.red, C.white], [21, C.blueLight, C.goldLight], [36, C.white, C.blueDark]] as const) {
      box(out, x, 6, 14, 22, two);
      box(out, x, 6, 14, 12, one);
    }
  },
  'tune-book': (out) => {
    // open, lines of music on both pages, a red ribbon out of it
    box(out, 6, 4, 44, 27, C.brownDark);
    for (const x of [8, 28]) {
      box(out, x, 5, 20, 24, C.cream);
      for (const y of [11, 14, 17, 20, 23]) for (let i = x + 3; i < x + 17; i++) out.pixels[y * out.width + i] = C.buffDark;
    }
    for (const [x, y] of [[13, 20], [20, 14], [33, 17], [38, 11]] as const) blob(out, { x, y }, { x: 2.5, y: 2 }, LINE, () => LINE);
    box(out, 42, 3, 5, 30, C.red);
  },
  shell: (out) => {
    // a whelk's cone, its whorls winding to the tip, and its open mouth
    aslant(out, { x: 12, y: 27 }, { x: 48, y: 5 }, LINE, (u) => 12 * Math.pow(1 - u, 0.75), (u, v) => ((u * 5 + v * 0.03) % 1 < 0.2 ? C.buffDark : v < 0 ? C.downLight : C.buff));
    blob(out, { x: 17, y: 25 }, { x: 8, y: 6 }, LINE, (u, v) => (u * u + v * v < 0.45 ? C.umberDark : C.buffDark));
  },
};

/** The tool `id` in the bag, grown `step` of `steps`. */
export function toolPicture(id: ToolId, step: number, steps: number): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height), gap = 9;
  DRAW[id](out);
  for (let i = 0; i < steps; i++) blob(out, { x: MIDDLE.x + (i - (steps - 1) / 2) * gap, y: 36.5 }, { x: 3, y: 3 }, LINE, () => (i < step ? C.goldLight : C.umber));
  return out;
}
