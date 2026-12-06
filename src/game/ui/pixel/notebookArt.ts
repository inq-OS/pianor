/**
 * The errand list as a notebook with its cover folded back (ft_Y_17): one look for the sheet opened from the backpack and for
 * the list lying on the desk, so the two are the same thing. The cover is a leather band down the left, stitched to the
 * pages at the spine; the pages are old paper ruled for the errands, their stacked edges showing along the right and the foot.
 * On the fine grid (d110), palette indices only. No word is painted.
 */
import { createBitmap, type Bitmap } from './bitmap';
import { fbm, hash2, noise2 } from './paint/noise';
import { C } from './palette';

/** The folded-back cover's width left of the spine, the spine's width, and the stacked page edges' thickness, in fine pixels. */
export const NOTEBOOK = { cover: 22, spine: 6, stack: 3, rim: 2 } as const;
/** Where the page begins, from the notebook's left edge, in fine pixels. */
export const PAGE_FROM = NOTEBOOK.cover + NOTEBOOK.spine;

/** Old paper, dark to light. */
const PAPER = [C.orangeDark, C.buffDeep, C.buffDark, C.orangeLight, C.buff, C.buffLight, C.cream] as const;

/** A tone of `ramp` for a light `v` from 0 to 1, a scatter of the neighbouring tones in short dashes (never an ordered dither). */
function tone(ramp: readonly number[], v: number, x: number, y: number): number {
  const jitter = (hash2(x >> 1, y, 531) - 0.5) * 0.9 + (noise2(x / 3, y, 532) - 0.5) * 0.6;
  return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(Math.max(0, Math.min(0.999, v)) * ramp.length + jitter)))]!;
}

/** The folded-back cover's leather at (`x`, `y`): mottled, lit along its left edge and top, a dark rim, pale stitches round its border. */
function coverTone(x: number, y: number, h: number, seed: number): number {
  const { cover } = NOTEBOOK;
  // the cover folded back: leather, mottled and lit along its left edge and top, a dark rim, pale stitches round its border,
  // and a fold shadow where it bends toward the spine
  if (x === 0 || y === 0 || y === h - 1) return C.umberDeep;
  if (x === 1 || y === 1) return C.brownLight;
  if ((x === 4 || y === 4 || y === h - 5) && x % 4 < 2 && y > 3 && y < h - 4 && x > 3) return C.honey;
  const fold = Math.max(0, x - (cover - 6)) / 6;
  return tone([C.umberDark, C.brownDark, C.brown, C.brownLight, C.orangeLight], 0.62 + 0.5 * (fbm(x / 5, y / 7, 2, seed + 61) - 0.5) - fold * 0.4, x, y);
}

/**
 * The tone of the notebook's own parts at (`x`, `y`) of a `w` by `h` notebook (fine pixels from its top left): the cover, the
 * spine with its stitches, the stacked page edges at the right and the foot; null where the page itself lies (`paperTone`).
 */
export function notebookTone(x: number, y: number, w: number, h: number, seed = 0): number | null {
  const { cover, spine, stack, rim } = NOTEBOOK;
  if (x < cover) return coverTone(x, y, h, seed);
  if (x < PAGE_FROM) {
    // the spine: a dark band the pages are stitched to, one pale stitch every sixth row
    if (x === cover) return C.umberDeep;
    const mid = x === cover + Math.floor(spine / 2);
    if (mid && (y % 6 === 2 || y % 6 === 3)) return C.buffLight;
    return x >= PAGE_FROM - 2 ? C.umberDark : C.brownDark;
  }
  // the stacked edges of the leaves along the right and the foot: thin lines of alternating tones
  const right = w - 1 - x, foot = h - 1 - y;
  // the cover shows behind the pages as a leather rim round their top, right and foot
  if (y < rim || right < rim || foot < rim) return y === 0 || right === 0 || foot === 0 ? C.umberDeep : C.brown;
  const inRight = right - rim, inFoot = foot - rim;
  if (inRight < stack || inFoot < stack) {
    const k = Math.min(inRight < stack ? inRight : stack, inFoot < stack ? inFoot : stack);
    return inRight === 0 || inFoot === 0 ? C.buffDeep : (k + (inRight < stack ? y : x)) % 2 === 0 ? C.buffDark : C.buffLight;
  }
  return null;
}

/** The ruled page's tone at (`x`, `y`): mottled old paper, a pencil rule in each of `lines` (fine rows), a darker cast near the spine. */
export function paperTone(x: number, y: number, lines: readonly number[], seed = 0): number {
  if (lines.some((row) => Math.abs(y - row - 1.1 * Math.sin(x / 17 + row)) < 0.6 && noise2(x / 6, row, seed + 5) > 0.2)) return C.umberLight;
  const spineShade = Math.max(0, 1 - (x - PAGE_FROM) / 10) * 0.22;
  return tone(PAPER, 0.74 + 0.2 * (fbm(x / 34, y / 26, 2, seed + 2) - 0.5) - spineShade, x, y);
}

/**
 * The notebook flat, `w` by `h` fine pixels, its pages ruled at `lines` (fine rows from its top): the sheet the backpack
 * opens. Corners worn round on the right, the cover's on the left.
 */
export function notebookSheet(w: number, h: number, lines: readonly number[], seed = 3): Bitmap {
  const out = createBitmap(w, h);
  const corner = (x: number, y: number) => {
    const dx = Math.min(x, w - 1 - x), dy = Math.min(y, h - 1 - y);
    return dx < 3 && dy < 3 && Math.hypot(3 - dx - 0.5, 3 - dy - 0.5) > 3;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (corner(x, y)) continue;
      out.pixels[y * w + x] = notebookTone(x, y, w, h, seed) ?? paperTone(x, y, lines, seed);
    }
  }
  return out;
}
