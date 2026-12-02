import { createBitmap, type Bitmap } from '../bitmap';
import { clamp01 } from './ease';
import { fineRun } from './lab';
import { bayer, noise2 } from './noise';

/**
 * Polished brass for the choices laid on parchment (Kiur's question, the stand): the corners that mark the
 * choice under the pointer, and a small plate a choice's word is engraved on. Painted by rule
 * on the fine grid for any size, from one run of brass tones, with a hard ordered dither (metal, not paper). Imports
 * neither Phaser nor the DOM.
 */

/** Brass, dark to light: the shade in a hollow, old brass, polished brass, and the white of a glint. */
const BRASS_TONES = [0x24160a, 0x4a3010, 0x7a5418, 0xa87c22, 0xcda036, 0xe6c35a, 0xf6e08e, 0xfff8dc] as const;
const BRASS = fineRun(BRASS_TONES, 7);
/** The dark line round a brass piece. */
const INK = 0x1a0f0a;

/** Brass's colours: place 0 is never painted, then the brass run, then the ink line. */
export const BRASS_PALETTE: readonly number[] = [0x000000, ...BRASS, INK];
const FIRST = 1;
const INK_PLACE = 1 + BRASS.length;

/** A brass tone for a lightness `value` (0 to 1), dithered in an ordered pattern between its two nearest tones. */
function tone(value: number, x: number, y: number): number {
  const at = clamp01(value) * (BRASS.length - 1);
  const low = Math.floor(at);
  return FIRST + Math.min(BRASS.length - 1, at - low > bayer(x, y) ? low + 1 : low);
}

/**
 * The polish on a flat face of brass at (x, y): broad bands of light running across it on the slant, as a rubbed
 * plate catches a window, with the fine grain of the rubbing along its length. `lit` brightens it (the pointer is over it).
 */
function polish(x: number, y: number, w: number, lit: boolean): number {
  const across = (x * 0.8 - y * 1.1) / Math.max(24, w);
  const band = 0.5 + 0.5 * Math.cos(across * Math.PI * 2.4 + 0.6);
  const grain = (noise2(x / 9, y * 1.7, 601) - 0.5) * 0.1;
  return (lit ? 0.6 : 0.48) + band * (lit ? 0.34 : 0.24) + grain;
}

/** A rivet's dome of radius `r` at (cx, cy): its lightness at (x, y), lit from the upper left, or null outside it. */
function rivet(x: number, y: number, cx: number, cy: number, r: number, lit: boolean): number | null {
  const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
  if (d > r) return null;
  if (d > r - 0.8) return 0.12;
  const facing = -(dx + dy) / (r * 1.4);
  return clamp01((lit ? 0.62 : 0.52) + facing * 0.45 + (dx < -0.4 && dy < -0.4 && d < r * 0.6 ? 0.3 : 0));
}

/** How long each arm of the brass corners is, and how thick, in fine pixels. */
export const CORNER = { arm: 12, thick: 4 } as const;

/**
 * The mark of the choice under the pointer or the keyboard's focus: four brass corner pieces round its picture, as on
 * a brass-bound chest, each an L with a dark line round it, lit along its top and left, and a rivet where its arms meet.
 * `width` by `height` fine pixels; what lies between the corners is left bare, so the choice is never boxed in.
 */
export function brassCorners(width: number, height: number): Bitmap {
  const out = createBitmap(width, height);
  const { arm, thick } = CORNER;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    // fold every corner onto the top left one
    const fx = Math.min(x, width - 1 - x), fy = Math.min(y, height - 1 - y);
    const on = (fx < thick && fy < arm) || (fy < thick && fx < arm);
    if (!on) continue;
    const edge = fx === 0 || fy === 0 || (fx === thick - 1 && fy >= thick - 1) || (fy === thick - 1 && fx >= thick - 1) || fx === arm - 1 || fy === arm - 1;
    const i = y * width + x;
    if (edge) { out.pixels[i] = INK_PLACE; continue; }
    const r = rivet(fx, fy, 1.5, 1.5, 1.2, true);
    // lit along the side facing the upper left of the screen
    const upperLeft = (x < width / 2 && fx === 1) || (y < height / 2 && fy === 1);
    out.pixels[i] = tone(r ?? (upperLeft ? 0.85 : polish(x, y, width, false) - 0.08), x, y);
  }
  return out;
}

/** How much room a word's plate leaves round its letters, in fine pixels: each end holds a screw. */
export const PLATE_MARGIN = { x: 10, y: 5 } as const;

/**
 * A small brass plate a choice's word is engraved on, `width` by `height` fine pixels: a dark line with its corners
 * cut, a bevel lit at the top and left, the polished face, and a slotted screw at each end.
 */
export function brassPlate(width: number, height: number, lit = false): Bitmap {
  const out = createBitmap(width, height);
  const cy = (height - 1) / 2;
  const screws = [[4.5, cy], [width - 5.5, cy]] as const;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    const d = Math.min(x, y, width - 1 - x, height - 1 - y);
    if ((x === 0 || x === width - 1) && (y === 0 || y === height - 1)) continue;
    if (d === 0) { out.pixels[i] = INK_PLACE; continue; }
    const screw = screws.map(([sx, sy]) => rivet(x, y, sx, sy, 2.2, lit)).find((v) => v !== null);
    if (screw !== undefined && screw !== null) {
      // the screw's slot, on the slant
      const slot = Math.abs((x - Math.round(screws[x < width / 2 ? 0 : 1][0])) + (y - Math.round(cy))) === 0;
      out.pixels[i] = slot ? INK_PLACE : tone(screw, x, y);
      continue;
    }
    const upperLeft = Math.min(x, y) <= Math.min(width - 1 - x, height - 1 - y);
    const value = d === 1 ? (upperLeft ? 0.86 : 0.3) : polish(x, y, width, lit) + (lit ? 0.04 : 0);
    out.pixels[i] = tone(value, x, y);
  }
  return out;
}
