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
 * starts; the whole throwing a near-black see-through shadow to the lower left. Soft watercolour masses are laid in ordered dither.
 *
 * The picture is held on the reference's own grid (`parchmentScrollPicture.ts`, about 1:1 with the fine grid): the screen
 * asks for the box its words and pictures need, the picture is scaled to it and, where the box is longer or wider than the
 * reference's, only its straight middle stretches, so the roll and the curl keep their shape. The words stay upright (a
 * tilted pixel font no longer reads), so the box is the largest upright box the slanted sheet holds.
 */

/** How many degrees the sheet's lines rise to the right, as the roll and the curled foot do (measured on the painted
 * sheet): a name written on it in the display lettering rises with them. */
export const PARCHMENT_SCROLL_TURN = 8;
/** The rows the sheet's lines rise for each pixel to the right. */
export const SCROLL_SLOPE = Math.tan((PARCHMENT_SCROLL_TURN * Math.PI) / 180);

const RED = 0xa02818;
/** The scroll's colours: place 0 is never painted, then the picture's colours dark to light, then the red ink. */
export const PARCHMENT_SCROLL_PALETTE: readonly number[] = [0x000000, ...SCROLL_COLOURS, RED];
const RED_AT = PARCHMENT_SCROLL_PALETTE.length - 1;
/**
 * The shadow the scroll throws: not painted into the picture but laid over whatever scenery lies under it, a near-black
 * that lets a little of the scenery through, so it darkens the sky, the sea or the room as it falls on them.
 */
export const PARCHMENT_SHADOW = { palette: [0x000000, 0x0a0818] as readonly number[], alpha: 0.72 } as const;
/** The picture's shadow colours: dark and bluer than red (the painting lays its shadow in indigo). */
const isShadow = (c: number): boolean => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 < 90 && (c & 255) > ((c >> 16) & 255) + 20;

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
  /** The scroll's shadow alone (index 1 where it falls), laid over the scenery under it as `PARCHMENT_SHADOW` says. */
  shadow: Bitmap;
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

/**
 * Where the picture is soft paper, far from any edge, line or shadow: there a stretched scroll may take a place up to two
 * away from where it falls, so its ordered dither keeps the screen's own four-by-four beat instead of doubling into streaks.
 */
let soft: Uint8Array | null = null;
function softPlaces(src: Bitmap): Uint8Array {
  if (soft) return soft;
  const firm = (i: number) => i === 0 || isShadow(PARCHMENT_SCROLL_PALETTE[i]!) || lchOf(PARCHMENT_SCROLL_PALETTE[i]!).l < 45;
  const hard = PARCHMENT_SCROLL_PALETTE.map((_, i) => firm(i));
  soft = new Uint8Array(src.width * src.height);
  for (let y = 2; y < src.height - 2; y++) for (let x = 2; x < src.width - 2; x++) {
    let ok = 1;
    for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2; dx++) if (hard[src.pixels[(y + dy) * src.width + x + dx]!]) { ok = 0; break; }
    soft[y * src.width + x] = ok;
  }
  return soft;
}
/** The place up to two away from `at` whose place in the four-by-four beat is the screen pixel's own. */
const onBeat = (at: number, screen: number): number => at + ((((screen - at) % 4) + 5) % 4) - 1;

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
      const d = (c.l - WORD_FLOOR) ** 2 + (c.chroma - lch[i]!.chroma) ** 2 + Math.min(Math.abs(c.hue - lch[i]!.hue), 360 - Math.abs(c.hue - lch[i]!.hue)) ** 2 * 2;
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

/** The swash's shape: how far along the sheet its right curl stands (a share of its width), and the pen's widest stroke in fine pixels. */
const SWASH = { reach: 0.9, pen: 5 } as const;

/**
 * The red swash under the pictures at the scroll's head, as the 1991 game's scrolls flourish under a title: a broad pen
 * stroke that leaves a small curl at its left, dips a little and sweeps up across nearly the whole sheet to its right,
 * where (`SWASH.reach` of `width` fine pixels along, under the gear) it rolls up and over into a larger curl; thin at its
 * ends, swelling to `SWASH.pen` fine pixels across where it sweeps. Points along it, y up from its line, each with the
 * pen's half width there; it keeps within about 7 pixels under its line and 10 over it.
 */
function swash(width: number): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  // the right curl stands under the gear at the sheet's head, clear of it, so it may rise a little over the line
  const ax = 8, ay = 2, bx = Math.round(width * SWASH.reach), by = -1.5;
  // the sweep: a curve from the left curl to the right one, lowest about a third of the way, swelling in its middle
  for (let i = 0; i <= 240; i++) {
    const t = i / 240, u = 1 - t;
    const x = u * u * u * ax + 3 * u * u * t * (ax + (bx - ax) * 0.3) + 3 * u * t * t * (ax + (bx - ax) * 0.7) + t * t * t * bx;
    const yy = u * u * u * ay + 3 * u * u * t * -3 + 3 * u * t * t * -3 + t * t * t * by;
    out.push({ x, y: yy, r: 0.55 + (SWASH.pen / 2 - 0.55) * Math.sin(Math.PI * t) ** 0.8 });
  }
  // the right curl: from the sweep's end it rolls up, over to the left and down into its eye
  const R = 4.6;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100, a = -Math.PI / 2 + t * 1.6 * Math.PI, rr = R * (1 - 0.42 * t);
    out.push({ x: bx + rr * Math.cos(a), y: by + R + rr * Math.sin(a), r: 0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.4)) });
  }
  // the left curl: from the sweep's start it rolls down to the left and round into its eye
  const r0 = 3;
  for (let i = 0; i <= 80; i++) {
    const t = i / 80, a = Math.PI / 2 + t * 1.55 * Math.PI, rr = r0 * (1 - 0.45 * t);
    out.push({ x: ax + rr * Math.cos(a), y: ay - r0 + rr * Math.sin(a), r: 0.55 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.4)) });
  }
  return out;
}

/**
 * The scroll round a box of `width` by `height` fine pixels (what the screen writes on it). `rule`, if given, is the row
 * in the box (fine pixels from its top) where a red swash (`swash`) starts at its left, rising across it with the sheet, under the pictures at its head. `room`, if
 * given, is the most fine rows the picture may reach over the box and under it: the roll and the curl shrink (never under
 * `SCALE.least`) so the scroll keeps to it.
 */
export function paintParchmentScroll(width: number, height: number, rule?: number, room?: ScrollRoom): ParchmentScroll {
  const { X, Y, ox, oy, size, box } = frameOf(width, height, room);
  const out = createBitmap(size.w, size.h), shadow = createBitmap(size.w, size.h);
  const src = pictureOf(), rgb = toneColours(), lift = liftedColours(), smooth = softPlaces(src);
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
      let tone = toneUnder(src, rgb, x0, x1, y0, y1);
      if (tone === 0) continue;
      if (x1 - x0 === 1 && y1 - y0 === 1) {
        const bx = onBeat(x0, x), by = onBeat(y0, y);
        if (bx >= 0 && by >= 0 && bx < src.width && by < src.height && smooth[by * src.width + bx] && smooth[y0 * src.width + x0]) tone = src.pixels[by * src.width + bx]!;
      }
      if (isShadow(PARCHMENT_SCROLL_PALETTE[tone]!)) { shadow.pixels[y * out.width + x] = 1; continue; }
      const words = x >= box.x - 3 && x < box.x + box.w + 3 && y >= box.y - 3 && y < box.y + box.h + 3;
      out.pixels[y * out.width + x] = words ? lift[tone]! : tone;
    }
  }
  if (rule !== undefined) {
    const put = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < out.width && y < out.height && out.pixels[y * out.width + x]) out.pixels[y * out.width + x] = RED_AT; };
    // the swash rises with the sheet's lines from its left end (`PARCHMENT_SCROLL_TURN`), as the names under it do
    const left = box.x + 4, y = box.y + rule;
    for (const p of swash(box.w - 8)) {
      const cx = left + p.x, cy = y - p.y - p.x * SCROLL_SLOPE, r = p.r + 0.5;
      for (let py = Math.floor(cy - r); py <= Math.ceil(cy + r); py++)
        for (let px = Math.floor(cx - r); px <= Math.ceil(cx + r); px++) if (Math.hypot(px + 0.5 - cx, py + 0.5 - cy) <= r) put(px, py);
    }
  }
  return { picture: out, shadow, palette: PARCHMENT_SCROLL_PALETTE, box };
}
