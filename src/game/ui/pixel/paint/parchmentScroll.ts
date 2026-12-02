import type { Bitmap } from '../bitmap';
import { createBitmap } from '../bitmap';
import { unpackBitmap } from '../pack';
import { lchOf } from './lab';
import { SCROLL_COLOURS, SCROLL_PICTURE, SCROLL_PIXELS } from './parchmentScrollPicture';

/**
 * The one parchment scroll every menu is written on (the main menu, Kiur's ask, the practice stand, later the player's
 * card and the asks): painted by us after the island-name scroll of the 1991 game's concept art, its form and its
 * masses of light and colour matched closely (d320), with no lettering on it. A fat roll lies slanted across the head, its left end
 * open toward the eye with the paper's turns showing; the sheet hangs from it, bellied at both sides, a nick in the right
 * side; at its foot the paper curls toward the eye into a lip that rises to a point at the right, torn in teeth where it
 * starts; the whole thrown as a deep indigo shadow to the lower left. Soft watercolour masses are laid in ordered dither.
 *
 * The picture is held on the reference's own grid (`parchmentScrollPicture.ts`, about 1:1 with the fine grid): the screen
 * asks for the box its words and pictures need, the picture is scaled to it and, where the box is longer or wider than the
 * reference's, only its straight middle stretches, so the roll and the curl keep their shape. The words stay upright (a
 * tilted pixel font no longer reads), so the box is the largest upright box the slanted sheet holds.
 */

const RED = 0xa02818;
/** The scroll's colours: place 0 is never painted, then the picture's colours dark to light, then the red ink. */
export const PARCHMENT_SCROLL_PALETTE: readonly number[] = [0x000000, ...SCROLL_COLOURS, RED];
const RED_AT = PARCHMENT_SCROLL_PALETTE.length - 1;

/** The reference's measure: the box the words go in, the bands that stretch, and the picture's frame. */
const REF = {
  box: { x: 80, y: 126, w: 142, h: 138 },
  stretchX: [110, 190] as const,
  stretchY: [150, 230] as const,
  frame: { x0: 2, y0: 24, x1: 276, y1: 380 },
} as const;

/** One axis of the stretch: reference to fine pixels, scaled by `s`, with `extra` pixels laid evenly over the band. */
function axis(s: number, band: readonly [number, number], extra: number) {
  const [lo, hi] = band, span = hi - lo;
  const to = (r: number) => s * r + extra * Math.max(0, Math.min(1, (r - lo) / span));
  const from = (f: number) => {
    if (f <= s * lo) return f / s;
    if (f >= s * hi + extra) return (f - extra) / s;
    return lo + (f - s * lo) / (s + extra / span);
  };
  return { to, from };
}

/** A painted scroll: its picture, its colours, and where in the picture the box asked for lies (fine pixels). */
export interface ParchmentScroll {
  picture: Bitmap;
  palette: readonly number[];
  box: { x: number; y: number; w: number; h: number };
}

/** The rows the scroll takes over its box (the roll) and under it (the curl and the shadow) at full size, in reference pixels. */
const ABOVE = REF.box.y - REF.frame.y0, BELOW = REF.frame.y1 - REF.box.y - REF.box.h;

/** The most fine rows a scroll may reach over its box and under it: its roll and curl shrink to keep to them. */
export interface ScrollRoom { above: number; below: number }
/** The least and most the scroll's roll and curl are scaled. */
const SCALE = { least: 0.55, most: 1 } as const;

/** The scroll's measure round a box: its two stretched axes, the picture's corner in fine pixels, its size, and where the box lies in it. */
function frameOf(width: number, height: number, room?: ScrollRoom) {
  const fits = room === undefined ? SCALE.most : Math.min((room.above - 1) / ABOVE, (room.below - 1) / BELOW);
  const s = Math.max(SCALE.least, Math.min(SCALE.most, fits, Math.min(width / REF.box.w, height / REF.box.h)));
  const bandX = REF.stretchX[1] - REF.stretchX[0], bandY = REF.stretchY[1] - REF.stretchY[0];
  const ex = Math.max(-0.9 * s * bandX, width - s * REF.box.w), ey = Math.max(-0.9 * s * bandY, height - s * REF.box.h);
  const X = axis(s, REF.stretchX, ex), Y = axis(s, REF.stretchY, ey);
  const ox = Math.floor(X.to(REF.frame.x0)), oy = Math.floor(Y.to(REF.frame.y0));
  const size = { w: Math.ceil(X.to(REF.frame.x1)) - ox, h: Math.ceil(Y.to(REF.frame.y1)) - oy };
  const box = { x: Math.round(X.to(REF.box.x)) - ox, y: Math.round(Y.to(REF.box.y)) - oy, w: width, h: height };
  return { X, Y, ox, oy, size, box };
}

/** Where a box of `width` by `height` fine pixels lies in its scroll's picture, and how large the picture is (as `paintParchmentScroll` paints it). */
export function parchmentScrollFrame(width: number, height: number, room?: ScrollRoom): { box: ParchmentScroll['box']; size: { w: number; h: number } } {
  const { box, size } = frameOf(width, height, room);
  return { box, size };
}

let picture: Bitmap | null = null;
const pictureOf = (): Bitmap => (picture ??= unpackBitmap(SCROLL_PIXELS, SCROLL_PICTURE.width, SCROLL_PICTURE.height));

/** Where the words are written no colour is darker than this lightness, so the ink reads on it (AX-0). */
const WORD_FLOOR = 72;
/** Each colour as it is laid under the words: itself when light enough, else the light colour nearest it in hue. */
let lifted: Uint8Array | null = null;
function liftedColours(): Uint8Array {
  if (lifted) return lifted;
  const lch = PARCHMENT_SCROLL_PALETTE.map((c) => lchOf(c));
  lifted = new Uint8Array(PARCHMENT_SCROLL_PALETTE.length).map((_, i) => {
    if (i === 0 || lch[i]!.l >= WORD_FLOOR) return i;
    let best = i, bestD = Infinity;
    lch.forEach((c, j) => {
      if (j === 0 || j === RED_AT || c.l < WORD_FLOOR) return;
      const d = (c.l - WORD_FLOOR) ** 2 + (c.chroma - lch[i]!.chroma) ** 2 * 0.5 + Math.min(Math.abs(c.hue - lch[i]!.hue), 360 - Math.abs(c.hue - lch[i]!.hue)) ** 2 * 0.05;
      if (d < bestD) { bestD = d; best = j; }
    });
    return best;
  });
  return lifted;
}

/** The scroll's colours as red, green and blue, by palette place (place 0 unused). */
let tones: Float32Array | null = null;
function toneColours(): Float32Array {
  if (tones) return tones;
  tones = new Float32Array((SCROLL_COLOURS.length + 1) * 3);
  SCROLL_COLOURS.forEach((colour, i) => {
    for (let c = 0; c < 3; c++) tones![(i + 1) * 3 + c] = (colour >> (16 - 8 * c)) & 255;
  });
  return tones;
}
/** The colour under a span of the picture: the one place's own, or the colour nearest their average (0 where they are mostly empty). */
function toneUnder(src: Bitmap, rgb: Float32Array, x0: number, x1: number, y0: number, y1: number): number {
  if (x1 - x0 === 1 && y1 - y0 === 1) return src.pixels[y0 * src.width + x0]!;
  let r = 0, g = 0, b = 0, n = 0, empty = 0;
  for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) {
    const t = src.pixels[sy * src.width + sx]!;
    if (t === 0) { empty++; continue; }
    r += rgb[t * 3]!; g += rgb[t * 3 + 1]!; b += rgb[t * 3 + 2]!; n++;
  }
  return n <= empty ? 0 : nearestTone(r / n, g / n, b / n, rgb);
}
function nearestTone(r: number, g: number, b: number, rgb: Float32Array): number {
  let best = 1, bestD = Infinity;
  for (let t = 1; t <= SCROLL_COLOURS.length; t++) {
    const d = (rgb[t * 3]! - r) ** 2 + (rgb[t * 3 + 1]! - g) ** 2 + (rgb[t * 3 + 2]! - b) ** 2;
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

/**
 * The scroll round a box of `width` by `height` fine pixels (what the screen writes on it). `rule`, if given, is the row
 * in the box (fine pixels from its top) of a red flourish drawn across it, under the pictures at its head. `room`, if
 * given, is the most fine rows the picture may reach over the box and under it: the roll and the curl shrink (never under
 * `SCALE.least`) so the scroll keeps to it.
 */
export function paintParchmentScroll(width: number, height: number, rule?: number, room?: ScrollRoom): ParchmentScroll {
  const { X, Y, ox, oy, size, box } = frameOf(width, height, room);
  const out = createBitmap(size.w, size.h);
  const src = pictureOf(), rgb = toneColours(), lift = liftedColours();
  // each screen pixel takes the picture's place under it; where the scroll is shrunk it takes the colour nearest the
  // average of every place under it, so a thin line or the roll's open end is not dropped but blended
  const xs = Array.from({ length: out.width + 1 }, (_, x) => X.from(x + ox) - REF.frame.x0);
  const ys = Array.from({ length: out.height + 1 }, (_, y) => Y.from(y + oy) - REF.frame.y0);
  const span = (a: number, b: number, n: number) => [Math.max(0, Math.floor(a)), Math.min(n, Math.max(Math.floor(a) + 1, Math.round(b)))] as const;
  for (let y = 0; y < out.height; y++) {
    const [y0, y1] = span(ys[y]!, ys[y + 1]!, src.height);
    if (y0 >= y1) continue;
    for (let x = 0; x < out.width; x++) {
      const [x0, x1] = span(xs[x]!, xs[x + 1]!, src.width);
      if (x0 >= x1) continue;
      const tone = toneUnder(src, rgb, x0, x1, y0, y1);
      if (tone === 0) continue;
      const words = x >= box.x - 3 && x < box.x + box.w + 3 && y >= box.y - 3 && y < box.y + box.h + 3;
      out.pixels[y * out.width + x] = words ? lift[tone]! : tone;
    }
  }
  if (rule !== undefined) {
    const put = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < out.width && y < out.height && out.pixels[y * out.width + x]) out.pixels[y * out.width + x] = RED_AT; };
    const y = box.y + rule, half = Math.floor(box.w / 2) - 4, cx = box.x + Math.floor(box.w / 2);
    for (let k = -half; k <= half; k++) {
      const t = k / half, wave = Math.round(Math.sin(t * Math.PI * 1.5) * 1.6);
      put(cx + k, y + wave);
      if (Math.abs(t) < 0.55) put(cx + k, y + wave + 1);
    }
  }
  return { picture: out, palette: PARCHMENT_SCROLL_PALETTE, box };
}
