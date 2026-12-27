import { createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';

/**
 * The three things at the head of the main menu's scroll, painted as the 1991 game paints a thing in the inventory: a
 * small object with its own ramps, lit from the upper left, a dark outline round it, on the fine grid (two to a cell).
 * Each is painted upright and then stood on the sheet's slanted line (`onSheet`), its sides upright, as a thing set
 * on the scroll would be. Pure: no Phaser.
 */

/** A picture to paint: `put` a colour at a fine pixel (outside it is ignored). */
function canvas(width: number, height: number): { bitmap: Bitmap; put: (x: number, y: number, colour: number) => void } {
  const bitmap = createBitmap(width, height);
  const put = (x: number, y: number, colour: number) => {
    if (x >= 0 && y >= 0 && x < width && y < height) bitmap.pixels[y * width + x] = colour;
  };
  return { bitmap, put };
}

/** Every painted pixel beside an empty one (or the picture's edge) becomes `colour`: the dark line round a thing. */
function outlined(bitmap: Bitmap, colour: number): Bitmap {
  const { width, height, pixels } = bitmap;
  const out = createBitmap(width, height);
  const empty = (x: number, y: number) => x < 0 || y < 0 || x >= width || y >= height || pixels[y * width + x] === 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = pixels[y * width + x]!;
      if (p === 0) continue;
      out.pixels[y * width + x] = empty(x - 1, y) || empty(x + 1, y) || empty(x, y - 1) || empty(x, y + 1) ? colour : p;
    }
  return out;
}

/**
 * `bitmap` stood on a line rising `slope` rows for each pixel to the right: each column raised by the rise up to it,
 * sides upright, the picture taller by the whole rise; its foot's left corner stays at the bottom left.
 */
export function onSheet(bitmap: Bitmap, slope: number): Bitmap {
  const rise = Math.round(bitmap.width * slope);
  const out = createBitmap(bitmap.width, bitmap.height + rise);
  for (let x = 0; x < bitmap.width; x++) {
    const lift = Math.round(x * slope);
    for (let y = 0; y < bitmap.height; y++) out.pixels[(y + rise - lift) * out.width + x] = bitmap.pixels[y * bitmap.width + x]!;
  }
  return out;
}

/**
 * The button of the own pieces: a small keyboard of one octave in a wooden case, seen from the front and a little above. The case's
 * back rail and front are lit along their top edges; seven ivory keys, rounded off at the front, with five black keys
 * standing on them, each catching the light on its upper left. `width` fine pixels wide.
 */
export function scrollPiano(width = 64): Bitmap {
  const keys = 7, side = Math.floor((width - keys * 8) / 2), height = 22;
  const { bitmap, put } = canvas(width, height);
  const right = width - 1;
  // the case: the back rail over the keys, the sides, and the front under them
  for (let x = 1; x < right; x++) {
    for (let y = 1; y <= 3; y++) put(x, y, y === 1 ? C.brownLight : C.brown);
    for (let y = 17; y <= 20; y++) put(x, y, y === 17 ? C.brownLight : y === 20 ? C.brownDark : C.brown);
    put(x, 0, C.brown);
    put(x, 21, C.brownDark);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < side; x++) put(x, y, x === 1 ? C.brownLight : C.brown);
    for (let x = side + keys * 8; x < width; x++) put(x, y, C.brownDark);
  }
  // the dark gap where the keys slide under the rail
  for (let x = side; x < side + keys * 8; x++) put(x, 4, C.groove);
  // the white keys: ivory, lit at the back, shaded toward their rounded front, a thin shade between each
  for (let k = 0; k < keys; k++) {
    const x0 = side + k * 8;
    for (let y = 5; y <= 16; y++)
      for (let x = x0; x < x0 + 8; x++) {
        const seam = x === x0 + 7;
        put(x, y, y === 16 ? C.buffDark : seam ? C.downShade : y >= 14 ? C.downShade : y <= 6 ? C.downLight : C.down);
      }
    // the rounded front corners of each key
    put(x0, 16, C.buffDeep);
    put(x0 + 7, 16, C.buffDeep);
  }
  // the black keys after C, D, F, G and A, on the seams between white keys
  for (const k of [0, 1, 3, 4, 5]) {
    const cx = side + (k + 1) * 8 - 1;
    for (let y = 5; y <= 11; y++)
      for (let x = cx - 1; x <= cx + 2; x++) put(x, y, y === 11 ? C.duskDark : y === 5 && x < cx + 2 ? C.duskLight : x === cx - 1 ? C.duskDark : C.groove);
    // its shadow falls on the ivory under it
    for (let x = cx; x <= cx + 2; x++) put(x, 12, C.downShade);
  }
  return outlined(bitmap, C.groove);
}

/**
 * The academic hat (the teacher's screen, d145): a mortarboard seen from the front and a little above, its board a
 * flat diamond lit on its left half, the board's thickness under its near edges, the cap under it, and the gold
 * tassel on its cord from the button to the board's right corner, hanging down past the cap.
 */
export function scrollHat(width = 32): Bitmap {
  const height = 24, cx = Math.floor(width / 2), half = cx - 1, rise = 5, top = 6;
  const { bitmap, put } = canvas(width, height);
  // the cap: a cup under the board, rounding at its foot, lit down its left side
  for (let y = top + 3; y <= top + 12; y++) {
    const inset = y > top + 9 ? y - (top + 9) : 0;
    for (let x = cx - 8 + inset; x <= cx + 7 - inset; x++) put(x, y, x <= cx - 6 + inset ? C.dusk : x >= cx + 4 ? C.duskDeep : C.duskDark);
  }
  // the board's thickness under its two near edges
  for (let x = cx - half + 2; x <= cx + half - 2; x++) {
    const edge = top + rise - Math.round((Math.abs(x - cx) * rise) / half);
    for (let y = edge; y <= edge + 1; y++) put(x, y + 1, x < cx ? C.duskDark : C.duskDeep);
  }
  // the board's top: a flat diamond, lit on its left half, with a sheen on its far left edge
  for (let y = top - rise; y <= top + rise; y++)
    for (let x = cx - half; x <= cx + half; x++) {
      if (Math.abs(x - cx) / half + Math.abs(y - top) / rise > 1) continue;
      put(x, y, x < cx ? (y < top - 1 && x < cx - 6 ? C.silverDark : C.duskLight) : C.dusk);
    }
  // the button, the cord to the right corner and the tassel down past the cap
  put(cx, top, C.goldLight);
  put(cx - 1, top, C.gold);
  for (let x = cx + 1; x <= cx + half - 1; x++) put(x, top, x % 3 === 0 ? C.goldDark : C.gold);
  const tx = cx + half - 1;
  for (let y = top + 1; y <= top + 9; y++) put(tx, y, y % 2 ? C.gold : C.goldDark);
  for (let y = top + 10; y <= top + 15; y++)
    for (let x = tx - 1; x <= tx + 1; x++) put(x, y, x === tx - 1 ? C.goldLight : y === top + 15 || x === tx + 1 ? C.goldDark : C.gold);
  return outlined(bitmap, C.groove);
}

/**
 * The gear (credits and admin): a brass cog of eight teeth with a hole through its hub, lit from the upper left, its
 * rim bevelled toward the light and the hub's ring away from it, so the hole reads sunk.
 */
export function scrollGear(width = 40): Bitmap {
  const height = 28, cx = (width - 1) / 2, cy = (height - 1) / 2, body = 9, teeth = 12.6, hole = 3.2;
  const { bitmap, put } = canvas(width, height);
  const light = { x: -0.7071, y: -0.7071 }, step = (Math.PI * 2) / 8;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy);
      if (r < hole || r > teeth) continue;
      // a tooth: a square-ended bar along each eighth's axis, a little narrower at its tip
      const a = Math.atan2(dy, dx), k = Math.round(a / step), across = Math.abs(r * Math.sin(a - k * step));
      const tooth = across < 2.6 - (0.6 * Math.max(0, r - body)) / (teeth - body);
      if (r > body && !tooth) continue;
      const lit = (dx * light.x + dy * light.y) / Math.max(1, r);
      // the rim and the teeth are bevelled toward the light; the hub's ring away from it, so the hole reads sunk
      const ring = r < hole + 1.3, edge = r > body - 1.2 || tooth;
      const face = ring ? -lit : lit;
      put(x, y, !ring && !edge ? (lit < -0.55 ? C.goldDark : C.gold) : face > 0.35 ? C.goldLight : face > -0.4 ? C.gold : face > -0.8 ? C.goldDark : C.umber);
    }
  return outlined(bitmap, C.groove);
}
