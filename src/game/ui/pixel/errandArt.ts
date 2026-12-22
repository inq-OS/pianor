/**
 * The pictures of errands from home (ft_Y_17, d313): the folded list in the backpack, the opened list's sheet and its
 * tick box in four states, the twelve errand pictures, the errand coin and the three real-life tokens. Each is a painted
 * thing as the prizes are (`prizeArt.ts`): bold flat bands lit from the upper left, a dark line round each part in the
 * darkest tone of its own colour (the house rule, `docs/art-direction.md` section 1), a glint where it shines.
 *
 * Original, drawn for this project: the free packs reachable hold no household things of today (`docs/assets.md`).
 * On the fine grid (d110), palette indices only. The ids are the ones the code names (AX-3 provisional).
 * Low profile (d313): these pictures stay out of the README and every public picture.
 */
import { createBitmap, inkBounds, type Bitmap } from './bitmap';
import { ITEM_SIZE } from './itemArt';
import { parchment } from './menuArt';
import { C } from './palette';
import { errandSheetLayout } from '../../../core/layout/errandSheet';

/** An errand's picture: 24 fine pixels square, on a list row and on the parent's page. */
export const ERRAND_SIZE = 24;
/** The tick box's picture: the 24-pixel box with room above for the returned mark and to the lower right for the seal. */
export const TICK_BOX_SIZE = 28;
/** Where the box itself lies in its picture. */
export const TICK_BOX = { x: 0, y: 4, w: 24, h: 24 } as const;

export const ERRAND_IDS = ['bed', 'dishes', 'teeth', 'tidy-room', 'trash', 'homework', 'pet', 'shoes', 'laundry', 'clothes', 'table', 'plants', 'other'] as const;
export type ErrandId = (typeof ERRAND_IDS)[number];
export const TOKEN_IDS = ['movie-cassette', 'ice-cream', 'ticket'] as const;
export type TokenId = (typeof TOKEN_IDS)[number];
/** The four states of an errand's box (ft_Y_17 "Errand states"). */
export type TickState = 'open' | 'ticked' | 'confirmed' | 'sentBack';
export const TICK_STATES: readonly TickState[] = ['open', 'ticked', 'confirmed', 'sentBack'];

// --- shapes, sampled at the pixel's centre ------------------------------------------------------------------------------

type Shape = (x: number, y: number) => boolean;
/** The tone of a pixel inside a shape; `u`, `v` run -1 to 1 across the shape's box (the light is at the upper left). */
type Shade = (u: number, v: number, x: number, y: number) => number;

const union = (...shapes: Shape[]): Shape => (x, y) => shapes.some((s) => s(x, y));
const minus = (a: Shape, b: Shape): Shape => (x, y) => a(x, y) && !b(x, y);

function ell(cx: number, cy: number, rx: number, ry: number, tilt = 0): Shape {
  const c = Math.cos(tilt), s = Math.sin(tilt);
  return (x, y) => {
    const u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c;
    return (u / rx) ** 2 + (v / ry) ** 2 <= 1;
  };
}
const rect = (x0: number, y0: number, x1: number, y1: number): Shape => (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
function seg(x0: number, y0: number, x1: number, y1: number, r: number): Shape {
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
  return (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
    return (x - x0 - t * dx) ** 2 + (y - y0 - t * dy) ** 2 <= r * r;
  };
}
/** A polyline of round strokes. */
const path = (pts: readonly (readonly [number, number])[], r: number): Shape => union(...pts.slice(1).map((p, i) => seg(pts[i]![0], pts[i]![1], p[0], p[1], r)));
function poly(pts: readonly (readonly [number, number])[]): Shape {
  return (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
}

/**
 * Paints `shape` onto `out`: its edge (a pixel with a 4-neighbour outside the shape) in `line`, the rest by `shade`.
 * `line` undefined paints the edge by `shade` too (a mark drawn on a surface, no line of its own).
 */
function paint(out: Bitmap, shape: Shape, line: number | undefined, shade: Shade | number): void {
  const inside = (x: number, y: number) => shape(x + 0.5, y + 0.5);
  let x0 = out.width, y0 = out.height, x1 = -1, y1 = -1;
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) if (inside(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return;
  const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, hw = Math.max(1, (x1 - x0 + 1) / 2), hh = Math.max(1, (y1 - y0 + 1) / 2);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!inside(x, y)) continue;
    const edge = line !== undefined && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1));
    const tone = edge ? line : typeof shade === 'number' ? shade : shade((x + 0.5 - cx) / hw, (y + 0.5 - cy) / hh, x, y);
    out.pixels[y * out.width + x] = tone;
  }
}
/** Three tones lit from the upper left: `light` toward the light, `dark` away from it. */
const lit = (dark: number, mid: number, light: number, reach = 0.55): Shade => (u, v) => (u + v < -reach ? light : u + v > reach ? dark : mid);
const dot = (out: Bitmap, x: number, y: number, colour: number) => { if (x >= 0 && y >= 0 && x < out.width && y < out.height) out.pixels[y * out.width + x] = colour; };
const glint = (out: Bitmap, x: number, y: number) => { dot(out, x, y, C.white); };

const square = () => createBitmap(ERRAND_SIZE, ERRAND_SIZE);

// --- the errand pictures ------------------------------------------------------------------------------------------------

/** Make the bed: a wooden bed from the side, the pillow at its head, the blanket turned down. */
function bed(): Bitmap {
  const out = square();
  paint(out, rect(2, 4, 6, 22), C.umberDeep, lit(C.brownDark, C.brown, C.brownLight, 0.4));
  paint(out, rect(18, 10, 22, 22), C.umberDeep, lit(C.brownDark, C.brown, C.brownLight, 0.4));
  paint(out, rect(5, 12, 19, 19), C.blueDark, (_u, v) => (v < -0.4 ? C.blueLight : C.blue));
  paint(out, rect(9, 12, 12, 19), C.blueDark, (_u, v) => (v < -0.4 ? C.white : C.cream));
  paint(out, ell(8.5, 10.5, 3.6, 2.3), C.buffDark, lit(C.buffLight, C.cream, C.white));
  paint(out, rect(3, 22, 5, 24), undefined, C.umberDeep);
  paint(out, rect(19, 22, 21, 24), undefined, C.umberDeep);
  return out;
}

/** Wash the dishes: a stack of blue-rimmed plates and soap bubbles over them. */
function dishes(): Bitmap {
  const out = square();
  for (const y of [19, 16, 13]) paint(out, ell(12, y, 9.5, 2.6), C.blueDark, (_u, v) => (v > 0.35 ? C.silver : v < -0.3 ? C.white : C.down));
  for (const [x, y, r] of [[5, 7, 2.6], [11, 4, 1.8], [17, 7.5, 3], [21, 2.5, 1.5]] as const) {
    paint(out, ell(x, y, r, r), C.blueLight, C.downLight);
    glint(out, Math.round(x - r / 2), Math.round(y - r / 2));
  }
  return out;
}

/** Brush teeth: a toothbrush with a blob of paste on its bristles. */
function teeth(): Bitmap {
  const out = square();
  paint(out, seg(3, 18, 20, 18, 2), C.redDark, lit(C.red, C.red, C.redLight, 0.2));
  paint(out, rect(12, 12, 21, 17), C.silverDark, (_u, _v, x) => (x % 2 === 0 ? C.silver : C.white));
  paint(out, union(ell(14.5, 9.5, 3.5, 2.4), ell(18.5, 8.8, 3, 2.2), ell(20.5, 6.5, 1.8, 1.6)), C.tealDark, (u, v) => (u + v < -0.3 ? C.white : C.teal));
  glint(out, 6, 17);
  return out;
}

/** Tidy the room: an open toy chest, a ball and a block going in, the room's sparkle when it is done. */
function tidyRoom(): Bitmap {
  const out = square();
  paint(out, poly([[4, 12], [20, 12], [22, 5], [6, 5]]), C.umberDeep, C.umberDark);
  paint(out, ell(9, 10, 3.4, 3.4), C.redDark, lit(C.red, C.red, C.redLight, 0.4));
  glint(out, 8, 8);
  paint(out, rect(13, 6, 18, 11), C.blueDark, lit(C.blue, C.blue, C.blueLight, 0.3));
  paint(out, rect(3, 12, 21, 23), C.umberDeep, (_u, v, _x, y) => (y === 17 ? C.umberDark : v < -0.6 ? C.buffLight : C.buff));
  for (const [x, y] of [[21, 1], [21, 3], [20, 2], [22, 2]] as const) dot(out, x, y, C.goldLight);
  dot(out, 21, 2, C.white);
  return out;
}

/** Take out the trash: a lidded metal bin with its ribs. */
function trash(): Bitmap {
  const out = square();
  paint(out, poly([[6, 9], [18, 9], [17, 23], [7, 23]]), C.duskDark, (u, _v, x) => (x === 9 || x === 12 || x === 15 ? C.silverDark : u < -0.6 ? C.white : u > 0.5 ? C.silverDark : C.silver));
  paint(out, rect(4, 6, 20, 9), C.duskDark, (_u, v) => (v < 0 ? C.white : C.silver));
  paint(out, rect(9, 3, 15, 6), C.duskDark, C.silver);
  paint(out, rect(10, 4, 14, 6), undefined, 0);
  return out;
}

/** Homework: an open exercise book, ruled, a pencil lying on it. */
function homework(): Bitmap {
  const out = square();
  paint(out, poly([[1, 7], [12, 9], [12, 22], [1, 20]]), C.buffDeep, (_u, _v, x, y) => (y % 3 === 0 && x > 2 && x < 11 ? C.blueLight : C.white));
  paint(out, poly([[12, 9], [23, 7], [23, 20], [12, 22]]), C.buffDeep, (_u, _v, x, y) => (y % 3 === 0 && x > 13 && x < 22 ? C.blueLight : C.cream));
  paint(out, seg(14, 18, 21, 4, 1.6), C.orangeDark, lit(C.gold, C.gold, C.goldLight, 0.1));
  paint(out, seg(21, 4, 22, 2, 1.5), C.pinkDark, C.pink);
  paint(out, seg(12.5, 20.8, 14, 18, 1.2), C.buffDark, C.buffLight);
  dot(out, 12, 21, C.duskDeep);
  return out;
}

/** Feed the pet: a full bowl and a bone over it. */
function pet(): Bitmap {
  const out = square();
  paint(out, poly([[3, 15], [21, 15], [18, 22], [6, 22]]), C.redDark, lit(C.red, C.red, C.redLight, 0.5));
  paint(out, ell(12, 15, 9, 2.3), C.redDark, (_u, _v, x, y) => ((x * 3 + y * 5) % 4 === 0 ? C.brownLight : C.brown));
  const bone = union(seg(7, 8, 17, 8, 1.5), ell(6, 6.8, 1.9, 1.9), ell(6, 9.2, 1.9, 1.9), ell(18, 6.8, 1.9, 1.9), ell(18, 9.2, 1.9, 1.9));
  paint(out, bone, C.buffDark, (_u, v) => (v < -0.2 ? C.white : C.cream));
  return out;
}

/** Shoes: a pair from the side, one behind the other, laced. */
function shoes(): Bitmap {
  const out = square();
  const shoe = (dx: number, dy: number, far: boolean) => {
    const upper = poly([[2 + dx, 16 + dy], [6 + dx, 11 + dy], [10 + dx, 11 + dy], [12 + dx, 14 + dy], [19 + dx, 15 + dy], [20 + dx, 19 + dy], [2 + dx, 19 + dy]]);
    paint(out, upper, C.umberDeep, far ? C.umberDark : lit(C.brownDark, C.brown, C.brownLight, 0.3));
    paint(out, rect(1 + dx, 19 + dy, 21 + dx, 21 + dy), undefined, C.umberDeep);
    if (!far) for (const [x, y] of [[8, 12], [9, 13], [10, 14], [11, 15]] as const) dot(out, x + dx, y + dy, C.cream);
  };
  shoe(3, -4, true);
  shoe(0, 1, false);
  return out;
}

/** Laundry: a shirt hung on the line with two pegs, a stripe across it. */
function laundry(): Bitmap {
  const out = square();
  paint(out, rect(0, 3, 24, 4), undefined, C.umber);
  const shirt = poly([[5, 4], [9, 4], [10, 6], [14, 6], [15, 4], [19, 4], [23, 9], [20, 12], [18, 10], [18, 23], [6, 23], [6, 10], [4, 12], [1, 9]]);
  paint(out, shirt, C.blueDark, (u, _v, _x, y) => (y === 15 || y === 16 ? C.white : u < -0.55 ? C.blueLight : C.blue));
  paint(out, rect(6, 1, 8, 7), C.umberDark, C.buff);
  paint(out, rect(16, 1, 18, 7), C.umberDark, C.buff);
  return out;
}

/** Clean clothes put away: a red jumper on a wooden hanger, its hook at the top, a clean glint on it. */
function clothes(): Bitmap {
  const out = square();
  paint(out, union(seg(12, 1, 12, 4, 0.6), seg(12, 1, 14, 1, 0.6)), undefined, C.silverDark);
  paint(out, poly([[12, 4], [22, 9], [21, 10], [12, 6], [3, 10], [2, 9]]), C.umberDeep, C.brown);
  const jumper = poly([[4, 9], [9, 7], [12, 9], [15, 7], [20, 9], [23, 17], [20, 18], [18, 13], [18, 23], [6, 23], [6, 13], [4, 18], [1, 17]]);
  paint(out, jumper, C.redDark, (u, _v, _x, y) => (y >= 21 ? C.redDark : u < -0.5 ? C.redLight : C.red));
  paint(out, poly([[9, 7], [12, 10], [15, 7], [12, 9]]), undefined, C.redDark);
  for (const [x, y] of [[20, 4], [3, 3]] as const) paint(out, union(seg(x - 1.5, y, x + 1.5, y, 0.5), seg(x, y - 1.5, x, y + 1.5, 0.5)), undefined, C.white);
  return out;
}

/** Lay the table: a plate seen from above with a fork and a knife beside it. */
function table(): Bitmap {
  const out = square();
  paint(out, ell(12, 12, 6.8, 6.8), C.silverDark, (u, v) => (u * u + v * v < 0.42 ? (u + v < -0.5 ? C.white : C.down) : u + v > 0.6 ? C.silver : C.downLight));
  paint(out, union(rect(2, 3, 3, 8), rect(4, 3, 5, 8), rect(2, 8, 5, 10), rect(3, 10, 5, 21)), undefined, C.silverDark);
  dot(out, 3, 11, C.silver);
  paint(out, poly([[19, 3], [22, 3], [22, 12], [19, 12]]), C.silverDark, (u) => (u < 0 ? C.white : C.silver));
  paint(out, rect(19, 12, 22, 21), C.umberDeep, C.brown);
  return out;
}

/** Water the plants: a clay pot with a leafy plant, drops falling on it. */
function plants(): Bitmap {
  const out = square();
  paint(out, seg(12, 14, 12, 7, 0.6), undefined, C.leafDark);
  paint(out, ell(8, 9, 4.4, 2.2, -0.6), C.halo, lit(C.leafDark, C.leaf, C.leafLight, 0.3));
  paint(out, ell(16, 8.5, 4.4, 2.2, 0.6), C.halo, lit(C.leafDark, C.leaf, C.leafLight, 0.3));
  paint(out, ell(12, 5.5, 2.2, 4), C.halo, lit(C.leafDark, C.leaf, C.leafLight, 0.3));
  paint(out, poly([[7, 15], [17, 15], [16, 23], [8, 23]]), C.orangeDark, lit(C.orangeDark, C.orange, C.orangeLight, 0.4));
  paint(out, rect(6, 13, 18, 16), C.orangeDark, (_u, v) => (v < 0 ? C.orangeLight : C.orange));
  for (const [x, y] of [[20, 3], [22, 8], [3, 4]] as const) paint(out, union(ell(x, y + 0.6, 1.4, 1.5), seg(x, y - 1.6, x, y, 0.5)), C.blue, C.blueLight);
  return out;
}

/** Anything else the parent writes: a note pinned up, ruled, with a red pin. */
function other(): Bitmap {
  const out = square();
  paint(out, poly([[4, 5], [19, 3], [21, 20], [6, 22]]), C.buffDark, (_u, _v, x, y) => (y % 4 === 1 && y > 7 && y < 20 && x > 6 && x < 19 ? C.buff : C.cream));
  paint(out, poly([[16, 21.5], [21, 20], [20.5, 16]]), C.buffDark, C.buff);
  paint(out, ell(12, 5, 2.5, 2.5), C.redDark, lit(C.red, C.red, C.redLight, 0.3));
  glint(out, 11, 4);
  return out;
}

/**
 * A snippet mission (ft_Y_21): a bar or two of a piece on a small sheet, three notes climbing a five-line staff, and under
 * them the orange bracket of the section with a tick at each end (the A and B of the practice screen), so the row reads
 * as "these bars, again and again". Not one of the parent's twelve pictures: the teacher's page sends it.
 */
export function snippetPicture(): Bitmap {
  const out = square();
  paint(out, rect(1, 1, 23, 19), C.buffDeep, (u, v) => (u + v < -1.2 ? C.buffLight : C.cream));
  // the staff: five thin lines three pixels apart, a bar line at each end
  for (let line = 0; line < 5; line++) for (let x = 3; x <= 20; x++) dot(out, x, 4 + line * 3, C.buffDark);
  for (const x of [3, 20]) for (let y = 4; y <= 16; y++) dot(out, x, y, C.duskDeep);
  // three heads climbing with their stems up on the right
  for (const [x, y] of [[7, 14.5], [12, 11.5], [17, 8.5]] as const) {
    paint(out, ell(x, y, 2.2, 1.7, -0.4), undefined, C.duskDeep);
    for (let k = 1; k <= 7; k++) dot(out, Math.round(x + 2), Math.round(y) - k, C.duskDeep);
  }
  // the section's bracket under the sheet, its ends turned up
  paint(out, path([[2, 20], [2, 22.5], [22, 22.5], [22, 20]], 0.6), C.orangeDark, C.orange);
  return out;
}

export const ERRAND_PICTURES: Readonly<Record<ErrandId, () => Bitmap>> = {
  bed, dishes, teeth, 'tidy-room': tidyRoom, trash, homework, pet, shoes, laundry, clothes, table, plants, other,
};

// --- the tick box ---------------------------------------------------------------------------------------------------

const TICK: readonly (readonly [number, number])[] = [[5, 17], [10, 22], [20, 9]];
/** A pencil question mark's stroke (its dot is drawn apart). */
const QUESTION: readonly (readonly [number, number])[] = [[7, 12], [8, 9], [11, 7.5], [14.5, 8], [16.5, 10.5], [16, 13.5], [13, 15.5], [12, 17], [12, 19.5]];
const box = (out: Bitmap) => {
  const { x, y, w, h } = TICK_BOX;
  paint(out, rect(x, y, x + w, y + h), C.duskDeep, (_u, _v, px, py) => (px === x + 1 || px === x + 2 || py === y + 1 || py === y + 2 ? C.duskDeep : px === x + 3 || py === y + 3 ? C.buff : C.buffLight));
};

/** A small iron padlock in the box: the student cannot tick this one yet (ft_Y_17.AC22). Its shackle, then its body, lit from the upper left. */
function padlock(out: Bitmap): void {
  paint(out, minus(ell(12, 13, 5, 5.5), ell(12, 13, 2.6, 3.2)), C.duskDeep, lit(C.duskDeep, C.duskDark, C.buffDark));
  paint(out, rect(5, 13, 19, 25), C.duskDeep, lit(C.duskDark, C.umberDark, C.umber, 0.4));
  paint(out, union(ell(12, 17.5, 1.6, 1.6), rect(11.5, 17.5, 12.5, 21.5)), undefined, C.duskDeep);
  glint(out, 7, 15);
}

/**
 * A snippet's box while it is still to play (ft_Y_21): the tick box with a play arrow in it, so the row reads as "press
 * to play", not "press to tick"; sent back, the arrow with the orange turn over the corner. Once the goal ticks it, the
 * tick box as any errand's.
 */
export function playBox(state: TickState): Bitmap {
  if (state === 'ticked' || state === 'confirmed') return tickBox(state);
  const out = createBitmap(TICK_BOX_SIZE, TICK_BOX_SIZE);
  box(out);
  paint(out, poly([[8, 9], [8, 25], [20, 17]]), C.duskDeep, lit(C.duskDark, C.orangeDark, C.orange, 0.5));
  if (state === 'sentBack') sentBackArrow(out);
  return out;
}

/** The orange arrow turning back over a box's top, its head pointing down into the box: it came back. */
function sentBackArrow(out: Bitmap): void {
  const arc: [number, number][] = [];
  for (let a = -0.45; a <= Math.PI + 0.1; a += 0.15) arc.push([16 + Math.cos(a) * 9, 9.5 - Math.sin(a) * 7.5]);
  paint(out, path(arc, 2), C.orangeDark, C.orange);
  paint(out, poly([[0, 6.5], [14, 6.5], [7, 17]]), C.orangeDark, C.orangeLight);
}

/**
 * An errand's tick box in one of its states: `open` an empty box; `ticked` the student's pencil question mark, the tick
 * waiting for the parent (ft_Y_17.AC22); `confirmed` the
 * tick sealed with the parent's red wax seal over the box's corner; `sentBack` empty again, the rubbed-out tick still
 * faint in it and an orange arrow turning back over its corner, so the student sees it came back. `locked`, an open one
 * the student cannot tick yet, holds a padlock.
 */
export function tickBox(state: TickState, locked = false): Bitmap {
  const out = createBitmap(TICK_BOX_SIZE, TICK_BOX_SIZE);
  box(out);
  if (locked && state !== 'confirmed') padlock(out);
  if (state === 'confirmed') paint(out, path(TICK, 1.7), C.duskDeep, C.duskDark);
  if (state === 'ticked') {
    paint(out, path(QUESTION, 1.6), C.duskDeep, C.duskDark);
    paint(out, ell(12, 23.5, 1.8, 1.8), C.duskDeep, C.duskDark);
  }
  if (state === 'sentBack') paint(out, path(TICK, 1.2), undefined, C.buff);
  if (state === 'confirmed') {
    paint(out, union(ell(20.5, 20.5, 7, 7), ell(26.5, 16.5, 1.6, 1.6), ell(15.5, 26.5, 1.6, 1.4)), C.redDark, lit(C.redDark, C.red, C.redLight, 0.6));
    paint(out, ell(20.5, 20.5, 3.8, 3.8), C.redDark, C.red);
    glint(out, 17, 17);
  }
  if (state === 'sentBack') sentBackArrow(out);
  return out;
}

// --- the list -------------------------------------------------------------------------------------------------------

/**
 * The folded list (`errand-list`), as it lies in the backpack: a sheet folded up from the foot, three rows of boxes
 * with a line of writing each, a red string tied round it in a bow. As a thing in MI's inventory changes with its state
 * (a jar empty, full, lit), its boxes show how far the list has got: `done` of `total` errands confirmed ticks that
 * share of its three boxes (none at the start, all three only when every errand is confirmed).
 */
export function errandListPicture(done = 0, total = 1): Bitmap {
  const ticked = total <= 0 ? 0 : done >= total ? 3 : Math.min(2, Math.floor((3 * Math.max(0, done)) / total));
  return errandList(ticked);
}

function errandList(ticked = 1): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  paint(out, poly([[7, 5], [47, 2], [49, 28], [9, 31]]), C.buffDeep, (u, v) => (u + v < -0.9 ? C.white : C.cream));
  paint(out, poly([[9, 27], [49, 24], [50, 37], [10, 39]]), C.buffDeep, lit(C.buffDark, C.buff, C.buffLight, 0.7));
  [[13, 8], [13.4, 14], [13.8, 20]].forEach(([x, y], i) => {
    paint(out, rect(x!, y!, x! + 4, y! + 4), C.duskDeep, C.white);
    for (let k = 0; k < 18; k++) dot(out, Math.round(x! + 7 + k), Math.round(y! + 2 - k * 0.07), k % 5 === 4 ? C.cream : C.lock);
    if (i < ticked) paint(out, path([[x! + 0.5, y! + 2], [x! + 1.8, y! + 3.6], [x! + 4.6, y! - 0.6]], 0.6), undefined, C.leafDark);
  });
  paint(out, poly([[36, 1], [39, 1], [41, 39], [38, 39]]), C.redDark, C.red);
  paint(out, union(ell(34.5, 17, 4, 2.3, 0.4), ell(43.5, 17, 4, 2.3, -0.4)), C.redDark, lit(C.redDark, C.red, C.redLight, 0.4));
  paint(out, union(seg(38.5, 19, 35, 26, 0.9), seg(39.5, 19, 43, 25, 0.9)), C.redDark, C.red);
  paint(out, ell(39, 17.5, 2, 2), C.redDark, C.redLight);
  return out;
}

/**
 * The opened list for `count` errands: a sheet of the kit's parchment (`parchment` in menuArt.ts) the size of
 * `errandSheetLayout(count)`, the fold it came in as a faint crease down it and a line ruled between the rows. The
 * scene draws each row's picture, words and box over it at the layout's boxes.
 */
export function errandSheet(count: number): Bitmap {
  const layout = errandSheetLayout(count);
  const out = parchment(layout.width, layout.height, true);
  const W = out.width;
  const onSheet = (x: number, y: number) => out.pixels[y * W + x] === C.buff || out.pixels[y * W + x] === C.buffLight || out.pixels[y * W + x] === C.buffDark;
  // the crease of the fold it came in, down its middle: a dark line and a light one beside it
  const crease = W >> 1;
  for (let y = 0; y < out.height; y++) {
    if (onSheet(crease, y)) out.pixels[y * W + crease] = C.buffDark;
    if (onSheet(crease + 1, y)) out.pixels[y * W + crease + 1] = C.buffLight;
  }
  // the rules between the rows, a pencil line that stops short of the sheet's edges
  for (const rule of layout.rules) {
    const y = rule * 2;
    for (let x = 12; x < W - 12; x++) if (onSheet(x, y) && x % 9 !== 8) out.pixels[y * W + x] = C.umberLight;
  }
  return out;
}

// --- the coin and the tokens ----------------------------------------------------------------------------------------

/** The coins' metals: the errand coin's bright brass, the keepsake's copper. Each: edge, line, dark, mid, light. */
const METAL = {
  errand: { edge: C.goldDark, line: C.orangeDark, dark: C.goldDark, mid: C.gold, light: C.goldLight },
  copper: { edge: C.orangeDark, line: C.redDark, dark: C.orangeDark, mid: C.orange, light: C.orangeLight },
  silver: { edge: C.silverDark, line: C.duskDark, dark: C.silverDark, mid: C.silver, light: C.white },
  token: { edge: C.goldDark, line: C.orangeDark, dark: C.goldDark, mid: C.gold, light: C.goldLight },
} as const;
export type CoinKind = keyof typeof METAL;
/** A coin's size lying in a stack, and standing face on alone: the errand coin is about twice the copper one. */
const COIN = { errand: { rx: 9, ry: 3.6, thick: 3, face: 16.5 }, copper: { rx: 6.5, ry: 2.6, thick: 2, face: 9.5 }, silver: { rx: 6.5, ry: 2.6, thick: 2, face: 9.5 }, token: { rx: 4.5, ry: 1.8, thick: 2, face: 5.5 } } as const;

/** One coin standing face on, its milled edge showing below, a raised rim; the errand coin has a tick struck in it. */
function faceCoin(out: Bitmap, kind: CoinKind, cx: number, cy: number): void {
  const m = METAL[kind], r = COIN[kind].face, thick = kind === 'errand' ? 3 : 2;
  paint(out, ell(cx, cy + thick, r + 0.5, r), m.line, (_u, _v, x) => (x % 3 === 0 ? m.line : m.edge));
  paint(out, ell(cx, cy, r + 0.5, r), m.line, (u, v) => {
    const d = Math.hypot(u, v);
    if (d > 0.8) return u + v < -0.2 ? m.light : u + v > 0.6 ? m.dark : m.mid;
    if (d > 0.72) return m.dark;
    return u + v < -0.9 ? m.light : m.mid;
  });
  if (kind === 'errand') {
    const tick: [number, number][] = [[cx - 8, cy + 0.5], [cx - 2.5, cy + 6], [cx + 8, cy - 6.5]];
    paint(out, path(tick.map(([x, y]) => [x - 0.8, y - 0.8]), 1.9), undefined, m.light);
    paint(out, path(tick, 1.9), undefined, m.line);
    paint(out, path(tick.map(([x, y]) => [x - 0.3, y - 0.3]), 1.2), undefined, m.dark);
    for (const [x, y] of [[0, 0], [-1, 1], [1, 1], [0, 2]] as const) dot(out, Math.round(cx - 11) + x, Math.round(cy - 10.5) + y, m.light);
  }
  glint(out, Math.round(cx - r * 0.65), Math.round(cy - r * 0.55));
}

/**
 * The exchange's token (ft_1_21.AC26, the sketched look): a plain gold coin face on, whole, or split by a dark crack from rim
 * to rim after the answer's first wrong key.
 */
export function exchangeToken(cracked: boolean): Bitmap {
  const out = createBitmap(14, 16);
  faceCoin(out, 'token', 6.5, 6.5);
  if (cracked) {
    const crack: [number, number][] = [[7, 0.5], [5.5, 4], [7.5, 7], [6, 10], [7, 13.5]];
    paint(out, path(crack, 1.2), undefined, METAL.token.line);
  }
  return out;
}

/** One coin lying flat, its top at (cx, top): the rim's milled side under a lit face. */
function lyingCoin(out: Bitmap, kind: CoinKind, cx: number, top: number): void {
  const m = METAL[kind], { rx, ry, thick } = COIN[kind];
  // the side: lit toward the left, a coin's rim under the one above it
  paint(out, union(ell(cx, top + ry + thick, rx, ry), rect(cx - rx, top + ry, cx + rx, top + ry + thick)), m.line, (u) => (u < -0.45 ? m.mid : u > 0.5 ? m.edge : m.dark));
  paint(out, ell(cx, top + ry, rx, ry), m.line, (u, v) => (u + v < -0.5 ? m.light : Math.hypot(u, v) > 0.7 ? m.mid : u + v > 0.4 ? m.dark : m.mid));
}

/**
 * How the coins a student holds are piled (as the painted adventure games pile a purse's coins): one coin stands face
 * on; more lie in a stack that grows by a coin each, then a second stack and a third beside it; past three full stacks
 * `coinPicture` lays them in a heap. Each stack's height in coins, back to front.
 */
export function coinStacks(kind: CoinKind, count: number): number[] {
  const n = Math.max(1, Math.floor(count));
  const tall = kind === 'errand' ? 6 : 8;
  if (n === 1) return [1];
  if (n <= tall) return [n];
  if (n <= tall * 2) return [Math.ceil(n / 2), Math.floor(n / 2)];
  const three = Math.min(n, tall * 3);
  return [Math.ceil(three / 3), Math.ceil((three - 1) / 3), Math.floor(three / 3)];
}

/**
 * The picture of `count` coins of a kind in a backpack slot (`errand-coin`, `copper-coin`): a lone coin face on, then
 * stacks that grow with the count (`coinStacks`), so the student sees the pile grow before reading its number. The
 * errand coin is about twice the copper one across, and bright brass with a tick struck in it where the copper is plain.
 */
export function coinPicture(kind: CoinKind, count = 1): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const stacks = coinStacks(kind, count);
  if (stacks.length === 1 && stacks[0] === 1) {
    faceCoin(out, kind, 28, kind === 'errand' ? 19.5 : 22);
    return out;
  }
  const { ry, thick } = COIN[kind];
  // past three full stacks the coins lie in a heap, as a treasure does
  if (count > stacks.reduce((sum, h) => sum + h, 0)) {
    const heap: [number, number][] = [];
    const big = kind === 'errand', rows = big ? 4 : 5, wide = big ? 5 : 7;
    for (let row = 0; row < rows; row++) for (let i = 0; i < wide - row; i++) {
      const x = 28 + (i - (wide - 1 - row) / 2) * (COIN[kind].rx * (big ? 1.45 : 1.15)) + ((row * 5 + i * 3) % 3) - 1;
      const rise = Math.max(0, 1 - ((x - 28) / 27) ** 2);
      heap.push([x, 37 - 2 * ry - thick - row * (big ? 3 : 2.2) - rise * (3 + row * 2.4) + ((row + i * 2) % 3 === 0 ? 1 : 0)]);
    }
    // the bottom row first, each row up resting on the one below
    for (const [x, top] of heap) lyingCoin(out, kind, Math.round(x), Math.round(top));
    return out;
  }
  // where each stack stands: back to front, the back one higher in the slot
  const spots: Record<number, readonly (readonly [number, number])[]> = {
    1: [[28, 37]],
    2: [[34, 34], [21, 38]],
    3: [[37, 33], [18, 34], [28, 38.5]],
  };
  stacks.forEach((height, i) => {
    const [cx, foot] = spots[stacks.length]![i]!;
    for (let k = 0; k < height; k++) lyingCoin(out, kind, cx + ((k * 7) % 3) - 1, foot - 2 * ry - thick - k * thick);
  });
  return out;
}

/** A video cassette (`movie-cassette`): a film night. A dark case, a blank label, two reels behind its window. */
function movieCassette(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  paint(out, rect(3, 6, 53, 35), C.duskDeep, (u, v) => (u + v < -1.3 ? C.dusk : C.duskDark));
  paint(out, rect(8, 8, 48, 17), C.buffDark, (_u, _v, _x, y) => (y === 10 ? C.red : C.cream));
  paint(out, rect(14, 19, 42, 30), C.duskDeep, C.duskDeep);
  for (const cx of [20.5, 35.5]) {
    paint(out, ell(cx, 24.5, 4.3, 4.3), C.silverDark, (u, v) => (u + v < -0.4 ? C.white : C.silver));
    paint(out, ell(cx, 24.5, 1.6, 1.6), undefined, C.duskDeep);
  }
  paint(out, poly([[17, 35], [39, 35], [37, 31], [19, 31]]), C.duskDeep, C.dusk);
  for (const [x, y] of [[5, 8], [50, 8], [5, 32], [50, 32]] as const) dot(out, x, y, C.silver);
  return out;
}

/** An ice cream (`ice-cream`): a waffle cone with a scoop of vanilla and one of strawberry, a drip running down. */
function iceCream(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  paint(out, poly([[19, 18], [37, 18], [28, 39]]), C.buffDeep, (_u, _v, x, y) => ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0 ? C.buffDark : C.buff));
  paint(out, ell(28, 17.5, 10, 5.5), C.buffDark, lit(C.buffLight, C.cream, C.white, 0.3));
  paint(out, seg(22, 20, 22, 25, 1.4), C.buffDark, C.cream);
  paint(out, ell(28, 10, 8, 6.8), C.pinkDark, lit(C.pinkDark, C.pink, C.pinkLight, 0.3));
  for (const [x, y] of [[25, 9], [31, 12], [29, 7]] as const) dot(out, x, y, C.redDark);
  paint(out, ell(30, 3, 2.2, 2.2), C.redDark, C.red);
  glint(out, 24, 6);
  return out;
}

/** Where the parent's words go on a ticket of a size, in fine pixels from its top left. */
export interface TicketPicture {
  readonly picture: Bitmap;
  readonly words: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
}

/**
 * A ticket (`ticket`) `width` by `height` fine pixels, blank for the parent's words: a cream card with a red frame,
 * its ends notched, a gold stub torn off along a dotted line at the left. The game writes the words in `words`; the
 * slot shows it at `ITEM_SIZE` (too small for words), the prize when it is given at a size that holds them.
 */
export function ticketPicture(width: number = ITEM_SIZE.width, height: number = ITEM_SIZE.height): TicketPicture {
  const out = createBitmap(width, height);
  const top = Math.round(height * 0.18), foot = height - top, mid = height / 2, notch = Math.max(2, height * 0.09);
  const stub = Math.round(width * 0.24);
  const card = minus(rect(2, top, width - 2, foot), union(ell(2, mid, notch, notch), ell(width - 2, mid, notch, notch)));
  paint(out, card, C.redDark, (_u, _v, x, y) => {
    if (x < stub) return C.gold;
    return x === stub + 3 || x === width - 6 || y === top + 3 || y === foot - 4 ? C.red : C.cream;
  });
  for (let y = top + 1; y < foot - 1; y++) if (y % 3 !== 0) dot(out, stub, y, C.goldDark);
  paint(out, ell(stub / 2 + 1, mid, Math.max(2, stub * 0.22), Math.max(2, stub * 0.22)), C.goldDark, C.goldLight);
  // inside the red frame and clear of the notch, a pixel clear of both
  const right = Math.min(width - 7, Math.floor(width - 4 - notch));
  const words = { x: stub + 5, y: top + 5, w: right - (stub + 5), h: foot - top - 10 };
  return { picture: out, words };
}

/**
 * `count` tokens of one kind as the backpack shows them (as MI's inventory shows five certificates fanned like cards):
 * one alone, more as that many copies laid one over another, each a little up and to the right, at most four shown.
 */
export function tokenPicture(id: TokenId, count = 1): Bitmap {
  const one = TOKEN_PICTURES[id]();
  const n = Math.max(1, Math.min(4, Math.floor(count)));
  if (n === 1) return one;
  // the copies are drawn smaller than the slot so the fan fits: a shrink by whole pixels kept, a step of 4 to the side
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const box = inkBounds(one)!;
  const w = box.right - box.left + 1, h = box.bottom - box.top + 1;
  const step = { x: Math.min(5, Math.floor((ITEM_SIZE.width - w) / (n - 1)) || 2), y: -2 };
  const x0 = Math.round((ITEM_SIZE.width - w - step.x * (n - 1)) / 2), y0 = Math.min(ITEM_SIZE.height - h, Math.round((ITEM_SIZE.height - h) / 2) - step.y * (n - 1) / 2);
  for (let k = 0; k < n; k++) {
    const ox = x0 + k * step.x - box.left, oy = Math.round(y0 + k * step.y) - box.top;
    for (let y = box.top; y <= box.bottom; y++) for (let x = box.left; x <= box.right; x++) {
      const p = one.pixels[y * one.width + x]!;
      if (p !== 0) dot(out, x + ox, y + oy, p);
    }
  }
  return out;
}

export const TOKEN_PICTURES: Readonly<Record<TokenId, () => Bitmap>> = {
  'movie-cassette': movieCassette,
  'ice-cream': iceCream,
  ticket: () => ticketPicture().picture,
};

/** Every picture of the feature that lies in a backpack slot, by the id the code names it with. */
export const ERRAND_ITEM_PICTURES: Readonly<Record<string, () => Bitmap>> = {
  'errand-list': () => errandListPicture(),
  'errand-coin': () => coinPicture('errand'),
  ...TOKEN_PICTURES,
};

/**
 * A tick box that takes no press of its own (ft_Y_17.AC37): its paint in two greys, the darker for the darker half of its
 * tones, so it reads as inactive (a task of steps with one still to do, a locked one).
 */
export function greyed(b: Bitmap): Bitmap {
  const out = createBitmap(b.width, b.height);
  const dark = new Set<number>([C.ink, C.night, C.panelDark, C.umberDeep, C.umberDark, C.duskDeep, C.duskDark, C.redDark, C.brownDark]);
  for (let i = 0; i < b.pixels.length; i++) {
    const p = b.pixels[i]!;
    out.pixels[i] = p === C.clear ? C.clear : dark.has(p) ? C.lock : C.dim;
  }
  return out;
}

/**
 * A tick box asking before it is ticked (ft_Y_17.AC37): a gold ring two fine pixels wide around its paint, whole while all
 * of the asking's time is left (`left` 1) and shrinking clockwise from the top to nothing (0) as it runs out.
 */
export function ringed(b: Bitmap, left = 1): Bitmap {
  const out = createBitmap(b.width, b.height);
  out.pixels.set(b.pixels);
  const cx = (b.width - 1) / 2, cy = (b.height - 1) / 2;
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      if (x >= 2 && y >= 2 && x < b.width - 2 && y < b.height - 2) continue;
      // how far round from the top, clockwise, 0 to 1
      const round = (Math.atan2(x - cx, cy - y) / (2 * Math.PI) + 1) % 1;
      if (round >= 1 - left) out.pixels[y * b.width + x] = C.gold;
    }
  }
  return out;
}
