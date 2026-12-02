import { createBitmap, type Bitmap } from './bitmap';
import { fbm, hash2, noise2 } from './paint/noise';
import { C } from './palette';

/**
 * The drawn parts of the main menu (ft_1_07) that are no painted picture: the scrap the gear's choices are written on,
 * the outlined free line, the keyboard of the bare piano and the mark of the active player. The scroll the players are
 * written on is the one every menu shares (`paint/parchmentScroll.ts`). Not plain box buttons but the way the 1991 game
 * would do it, on parchment.
 */

/**
 * A scrap of parchment, `width` by `height` layout cells on the fine grid, torn at its top and its foot, one
 * corner turned up: the gear's choices are written on it. A `calm` sheet (a big page with many lines on it, the errand
 * list) keeps its stains to the edges and few pale patches, so the lines read on it.
 */
export function parchment(width: number, height: number, calm = false): Bitmap {
  const W = Math.max(8, width * 2), H = Math.max(8, height * 2);
  const sheet = createBitmap(W, H);
  const page: Page = {
    W, H,
    put: (x, y, colour) => { if (x >= 0 && y >= 0 && x < W && y < H) sheet.pixels[y * W + x] = colour; },
    // the scrap's edges waver, its top and foot are torn
    left: (y) => 2 + Math.round(noise2(y / 17, 1, 441) * 6),
    right: (y) => W - 3 - Math.round(noise2(y / 14, 2, 442) * 5),
    foot: (x) => H - 2 - Math.round(noise2(x / 9, 3, 443) * 5) - (hash2(x >> 2, 4, 444) > 0.8 ? 2 : 0),
    head: (x) => 1 + Math.round(noise2(x / 8, 7, 452) * 4),
    // the corner turned up at the foot on the right: what lies under the fold line is gone
    fold: (x, y) => x + y - (W + H - 22),
    calm,
  };
  pageBody(page);
  pageCorner(page);
  return sheet;
}

/** The scrap being drawn: its size in fine pixels, its edges at each row and column, and how far a pixel lies past the turned corner's fold. */
interface Page {
  W: number; H: number;
  put: (x: number, y: number, colour: number) => void;
  left: (y: number) => number;
  right: (y: number) => number;
  foot: (x: number) => number;
  head: (x: number) => number;
  fold: (x: number, y: number) => number;
  calm?: boolean;
}

/** The parchment itself: broad flat patches, pale where the sheet bulges, a stain here and there, darker toward the edges, a line of brown round it. */
function pageBody({ H, put, left, right, foot, head, fold, calm = false }: Page): void {
  for (let y = 0; y < H; y++) for (let x = left(y); x <= right(y); x++) {
    if (y > foot(x) || y < head(x) || fold(x, y) > 0) continue;
    const torn = y - 1 < Math.max(head(x), head(x + 1), head(x - 1));
    const edge = torn || x === left(y) || x === right(y) || y + 1 > Math.min(foot(x), foot(x + 1), foot(x - 1)) || fold(x, y) === 0;
    const near = Math.min(x - left(y), right(y) - x, foot(x) - y);
    // pale where the sheet bulges; stained along its edges and in a spot or two, not all over
    const bulge = fbm(x / 38, y / 30, 2, 445) + (noise2(x / 5, y / 7, 446) - 0.5) * 0.06;
    const rim = near < 9 ? (9 - near) * 0.035 : 0;
    const stain = calm ? 0.42 + fbm(x / 22, y / 18, 2, 453) * 0.25 + rim : fbm(x / 22, y / 18, 2, 453) + rim;
    const speck = hash2(x, y, 447) > (calm ? 0.997 : 0.99);
    const paper = speck || stain > 0.72 ? C.buffDark : bulge > (calm ? 0.74 : 0.5) ? C.buffLight : C.buff;
    put(x, y, !edge ? paper : hash2(x >> 1, y >> 1, 448) > 0.25 ? C.umber : C.buffDeep);
  }
}

/** The turned corner: the sheet's back, darker, a dark line along the fold. */
function pageCorner({ W, H, put, right, foot, fold }: Page): void {
  for (let y = H - 22; y < H; y++) for (let x = W - 22; x < W; x++) {
    const d = fold(x, y);
    const turned = d > 0 && d < 9 && x <= right(y) - 5 + d && y <= foot(x) - 5 + d && x + y < W + H - 13;
    if (turned) put(x - d - 1, y - d - 1, d === 1 ? C.umber : d > 6 ? C.buffDeep : C.buffDark);
  }
}

/**
 * The next free line (the next empty slot is the outline of a button with a plus): a place not
 * yet written, only marked out in a broken line of ink, with a plus in its middle. Its last row is left clear.
 */
export function addPlate(width: number, height: number, rise = 0): Bitmap {
  // drawn on a sheet whose lines rise `rise` rows from its left end to its right, the box leans with them: its top and
  // foot rise, its sides stay upright, and the picture is taller by the rise, its foot's left corner at the bottom left
  const plate = createBitmap(width, height + rise);
  const w = width, h = height - 1;
  const lift = (x: number) => rise - Math.round((x * rise) / Math.max(1, w - 1));
  const put = (x: number, y: number, colour: number) => { plate.pixels[(y + lift(x)) * width + x] = colour; };
  const dash = (i: number) => i % 5 < 3;
  for (let x = 1; x < w - 1; x++) if (dash(x)) { put(x, 0, C.umberDark); put(x, h - 1, C.umberDark); }
  for (let y = 1; y < h - 1; y++) if (dash(y + 1)) { put(0, y, C.umberDark); put(w - 1, y, C.umberDark); }
  const cx = w >> 1, cy = h >> 1, arm = Math.max(2, Math.min(3, (h >> 1) - 3));
  for (let k = -arm; k <= arm; k++) { put(cx + k, cy, C.featherStreak); put(cx, cy + k, C.featherStreak); }
  return plate;
}

/**
 * The keyboard of the bare piano (a button with a picture of a keyboard): `keys` white keys
 * from a C, the black keys in their twos and threes. White and ink: on the sheet its lines take the ink's colour.
 */
export function keyboardPicture(keys = 7, height = 10): Bitmap {
  const KEY = 5;
  const picture = createBitmap(keys * (KEY + 1) + 1, height);
  const { width } = picture;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) picture.pixels[y * width + x] = y === 0 || y === height - 1 || x % (KEY + 1) === 0 ? C.ink : C.white;
  // a black key sits on the line after every white key but E and B
  for (let k = 0; k < keys - 1; k++) {
    if (k % 7 === 2 || k % 7 === 6) continue;
    const x = (k + 1) * (KEY + 1);
    for (let y = 1; y < Math.round(height * 0.6); y++) for (let dx = -1; dx <= 1; dx++) picture.pixels[y * width + x + dx] = C.ink;
  }
  return picture;
}

/** A picture as one flat shape of ink (every pixel of it `C.ink`), for a written line to draw in its ink's colour: the gear on the sheet. */
export function inked(picture: Bitmap): Bitmap {
  const out = createBitmap(picture.width, picture.height);
  picture.pixels.forEach((index, i) => { if (index !== 0) out.pixels[i] = C.ink; });
  return out;
}

/**
 * The mark beside the active player's name: the lantern's light as a small star, so a student sees at a glance which
 * line is theirs (an art review). White: the scene tints it to red ink.
 */
export function activeMark(): Bitmap {
  const rows = ['...w...', '...w...', '..www..', 'wwwwwww', '..www..', '...w...', '...w...'];
  const mark = createBitmap(7, rows.length);
  rows.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === 'w') mark.pixels[y * 7 + x] = C.white; }));
  return mark;
}

/**
 * The academic hat at the scroll's head, between the keyboard and the gear (ft_1_26.AC1, WP-14, d145; picked
 * painted): a mortarboard seen a little from above, its board lit from the upper left, the cap under
 * it, and a gold tassel hanging from the button over its right edge. 16 by 13 cells, in the game's colours.
 */
export const HAT = { w: 16, h: 13 } as const;
export function hatPicture(): Bitmap {
  const { w, h } = HAT;
  const hat = createBitmap(w, h);
  const put = (x: number, y: number, colour: number) => { if (x >= 0 && y >= 0 && x < w && y < h) hat.pixels[y * w + x] = colour; };
  // the cap: a short, squat drum under the board, its left side catching the light, an ink band at its foot
  for (let y = 4; y < 8; y++) for (let x = 4; x < 12; x++) put(x, y, x === 4 || x === 11 || y === 7 ? C.ink : x === 5 ? C.duskDark : C.duskDeep);
  // the board: a flat square turned toward us and seen from a little above, so a wide, flat diamond; lit from the upper
  // left, paler than the cap under it (the art review: a dark board over a tall drum read as a top hat), its rim in ink
  const rows = [[6, 9], [3, 12], [0, 15], [1, 14], [4, 11], [7, 8]] as const satisfies readonly (readonly [number, number])[];
  rows.forEach(([from, to]: readonly [number, number], y) => {
    for (let x = from; x <= to; x++) {
      // the rim: the board's ends, and its near edges, where the row in front of it no longer reaches
      const next = rows[y + 1];
      const rim = x === from || x === to || y === 0 || next === undefined || (y >= 2 && (x < next[0] || x > next[1]));
      put(x, y, rim ? C.ink : x < 8 || y < 3 ? C.duskLight : C.dusk);
    }
  });
  // a sheen where the light falls on the board's far left edge
  for (const [x, y] of [[4, 1], [5, 1], [2, 2], [3, 2]] as const) put(x, y, C.silver);
  // the button at the board's middle and the cord to its right corner, then the tassel down past the cap
  put(7, 2, C.goldLight);
  put(8, 2, C.gold);
  for (let x = 9; x <= 14; x++) put(x, 2, C.gold);
  for (let y = 3; y < 9; y++) put(14, y, y === 3 ? C.gold : C.goldDark);
  for (let y = 9; y < 13; y++) for (let x = 13; x <= 15; x++) put(x, y, x === 13 ? C.goldDark : y === 12 ? C.goldDark : C.gold);
  return hat;
}
