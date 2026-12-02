import { createBitmap, type Bitmap } from './bitmap';
import { fineRun } from './paint/lab';
import { bayer, fbm, hash2, noise2 } from './paint/noise';
import { C } from './palette';

/**
 * The drawn parts of the main menu (ft_1_07) that are no painted picture: the scroll of parchment the players are
 * written on, the scrap the gear's choices are written on, the outlined free line, the keyboard of the bare piano, the mark of the active player and the hung board
 * with the game's name. Not plain box buttons but the way the 1991 game would do it, on parchment.
 */

/** How far the scroll's picture reaches past its sheet, in fine pixels: its fat rolled ends stick out, it is turned a little, and its shadow lies under it to the lower left. */
export const SCROLL_BLEED = { left: 18, top: 8, right: 22, bottom: 28 } as const;
/**
 * The scroll's two rolls, in fine pixels, seen from a little to the left and below as the island scrolls of the 1991
 * game's concept art are: each roll fattest at the end nearer the eye. The top roll is `top` thick at its left end and
 * `topFar` at its right and rises `above` over the sheet's top; the foot is rolled up from `footFrom` (a share of the
 * half width, from the middle) to the right, `footNear` thick at its right end; `turn` is how far the sheet is turned.
 */
const CURL = { top: 16, topFar: 11, above: 3, foot: 7, footNear: 26, footFrom: -0.12, turn: 0.025, keystone: 0.05 } as const;

/**
 * The scroll's skin, dark to light: burnt umber, ochre, honey, and cream where the light falls, as the concept art's
 * scrolls are painted: a pale sheet shaded by its form, not mottled. One long run of small steps, each tone mixed into
 * the next, so it shades softly.
 */
const SCROLL_TONES = [0x3c200e, 0x64381a, 0x8c5426, 0xae7034, 0xc88c44, 0xdaa85a, 0xe6c076, 0xeed294, 0xf4e2b2, 0xf9eed0, 0xfdf7e6] as const;
const SCROLL_SKIN = fineRun(SCROLL_TONES, 3.2);
const SCROLL_INK = 0x4a2410, SCROLL_SHADOW = 0x1c2456, SCROLL_RED = 0x9a2418, SCROLL_RED_DEEP = 0x641208;
/** The scroll's colours: place 0 is never painted, then the skin's run, its line, its shadow and the red ink of its flourish. */
export const SCROLL_PALETTE: readonly number[] = [0x000000, ...SCROLL_SKIN, SCROLL_INK, SCROLL_SHADOW, SCROLL_RED, SCROLL_RED_DEEP];
const SKIN_FIRST = 1, INK_PLACE = 1 + SCROLL_SKIN.length, SHADOW_PLACE = INK_PLACE + 1, RED_PLACE = INK_PLACE + 2, RED_DEEP_PLACE = INK_PLACE + 3;
/** Where the names are written the skin is never darker than this (0 burnt, 1 cream): the ink must read on it (AX-0). */
const SCROLL_FLOOR = 0.68;

/** A place of the skin's run for a value 0 to 1, mixed between its two nearest tones, half ordered and half loose, so no mesh shows. */
function skin(value: number, x: number, y: number): number {
  const at = Math.max(0, Math.min(1, value)) * (SCROLL_SKIN.length - 1);
  const low = Math.floor(at);
  return SKIN_FIRST + Math.min(SCROLL_SKIN.length - 1, at - low > 0.5 * bayer(x, y) + 0.5 * hash2(x, y, 461) ? low + 1 : low);
}

const smooth = (a: number, b: number, t: number): number => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

/**
 * The scroll the players are written on, after the island scrolls of the 1991 game's concept art: a pale sheet with a
 * fat roll across its top, its spiral showing big at the left end, the foot torn at the left and rolled up fat at the
 * right, seen a little from the left so each roll is fullest at its near end. The sheet is shaded by its form: lit at
 * the upper left, turning away into shade at the right, shaded under the top roll and above the foot's roll, its edges
 * browned; a brown line round it and its shadow in deep blue on what lies under it, to the lower left. `width` by
 * `height` are the sheet in layout cells; the picture is on the fine grid and larger by `SCROLL_BLEED` on each side,
 * drawn with `SCROLL_PALETTE`. `rule` is the row (in cells from the sheet's top) of a flourish in red ink across it,
 * under the pictures at its head. The same at every hour: the names on it must read at night as by day.
 */
export function scroll(width: number, height: number, rule?: number): Bitmap {
  const W = Math.max(40, width * 2), H = Math.max(40, height * 2), B = SCROLL_BLEED;
  const out = createBitmap(W + B.left + B.right, H + B.top + B.bottom);
  const cx = B.left + W / 2, cy = B.top + H / 2, hw = W / 2, hh = H / 2;
  const sheet: Scroll = {
    hw, hh,
    put: (x, y, colour) => { if (x >= 0 && y >= 0 && x < out.width && y < out.height) out.pixels[y * out.width + x] = colour; },
    // the sheet's own across and down, from its middle: it is turned so that its top rises to the right
    // and seen a little from the left: its far (right) end a little shorter
    at: (x, y) => {
      const u = x - cx - (y - cy) * CURL.turn;
      return { u, v: (y - cy + (x - cx) * CURL.turn) * (1 + CURL.keystone * (u / hw)) };
    },
    // each side wavers a little; the left bows out where the sheet hangs from the roll
    side: (v, right) => 1 + noise2(v / 19, right ? 2 : 1, 441) * 2.5 - (right ? 0 : Math.sin(Math.max(0, Math.min(1, (v + hh) / (2 * hh))) * Math.PI) * 2),
    // the foot's left is torn: ragged, a deeper bite here and there
    torn: (u) => hh - 3 - noise2(u / 7, 5, 443) * 5 - (hash2(Math.round(u / 4), 6, 444) > 0.8 ? 2 : 0),
  };
  scrollBody(out, sheet);
  scrollRolls(out, sheet);
  if (rule !== undefined) flourish(sheet, cx, B.top + rule * 2, hw - 16);
  scrollEdge(out);
  return out;
}

/** The scroll being drawn: its half width and half height, a pixel's place on the turned sheet, and its sides and torn foot. */
interface Scroll {
  hw: number; hh: number;
  put: (x: number, y: number, colour: number) => void;
  at: (x: number, y: number) => { u: number; v: number };
  side: (v: number, right: boolean) => number;
  torn: (u: number) => number;
}

/** The top roll at `u` across the sheet: its middle row and its half thickness, fattest at the left end. */
function topRoll(u: number, hw: number, hh: number): { mid: number; r: number } {
  const t = Math.max(0, Math.min(1, (u + hw) / (2 * hw)));
  const r = (CURL.top + (CURL.topFar - CURL.top) * t) / 2;
  return { mid: -hh - CURL.above + r, r };
}

/** The foot's roll at `u`: its middle row and half thickness (0 left of where it begins), fattest at the right end. */
function footRoll(u: number, hw: number, hh: number): { mid: number; r: number } {
  const from = CURL.footFrom * hw;
  const t = (u - from) / (hw - from);
  const r = t <= 0 ? 0 : (CURL.foot + (CURL.footNear - CURL.foot) * Math.min(1, t)) / 2 * smooth(0, 0.12, t);
  return { mid: hh - 6 + r, r };
}

/**
 * The sheet between its rolls, shaded by its form: pale cream lit at the upper left, turning away into a warm shade at
 * the right, shaded under the top roll and where it bends up into the foot's roll, browned softly at its edges, with only
 * a faint slow cloud of age. Where the names go it stays pale.
 */
function scrollBody(out: Bitmap, { hw, hh, put, at, side, torn }: Scroll): void {
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const { u, v } = at(x, y);
    const left = u + hw - side(v, false), right = hw - side(v, true) - u;
    const roll = topRoll(u, hw, hh), foot = footRoll(u, hw, hh);
    const below = v - (roll.mid + roll.r);
    const end = foot.r > 0 ? foot.mid - v : torn(u) - v;
    if (v < roll.mid || left < 0 || right < 0 || end < 0) continue;
    const d = Math.min(left, right, end);
    const across = u / hw;
    let value = 0.9 + 0.05 * Math.exp(-(((across + 0.35) / 0.5) ** 2)) - 0.3 * smooth(0.1, 1.05, across)
      + (fbm(u / 60 + 3, v / 48, 3, 445) - 0.5) * 0.07 + (fbm(u / 18, v / 14, 2, 446) - 0.5) * 0.025;
    // the roll's shade on the sheet under it, and the sheet bending up into the foot's roll
    value -= 0.26 * Math.exp(-Math.max(0, below) / 4.5) + (foot.r > 0 ? 0.16 * Math.exp(-(foot.mid - foot.r * 0.6 - v) / 7) : 0);
    // the edges browned softly, a little foxing near them
    const foxing = Math.max(0, fbm(u / 12, v / 10, 3, 452) - 0.55) * 2;
    value -= 0.2 * Math.exp(-d / 4) + 0.08 * Math.exp(-d / 12) + foxing * 0.14 * Math.exp(-d / 14);
    // where the names are written it stays pale: a value nearing the floor is bent towards it, not cut
    const floor = SCROLL_FLOOR * smooth(6, 14, Math.min(d, below));
    if (value < floor + 0.05) value = floor + 0.05 * Math.exp((value - floor - 0.05) / 0.05);
    put(x, y, skin(value, x, y));
  }
}

/**
 * A roll's end seen into it, a little from the side: an upright oval, loosely rolled and hollow, as the concept art's
 * scrolls are: a broad lit band of paper round it (its outer turn, standing loose), a dark hollow inside, and one or two
 * loose inner turns as thin lit curves winding in. `du`, `dv` from the oval's middle, `r` its half height. Returns a
 * place of the palette, or 0 outside.
 */
function rollEnd(du: number, dv: number, r: number, x: number, y: number, back: boolean): number {
  const far = Math.hypot(du / 0.66, dv) / r;
  if (far > 1) return 0;
  if (far > 0.9) return INK_PLACE;
  const angle = Math.atan2(dv, du);
  // each paper surface lit along its upper left
  const lit = 0.5 + 0.5 * Math.cos(angle + 2.3);
  if (far > 0.62) return far < 0.67 ? INK_PLACE : skin((back ? 0.5 : 0.6) + lit * 0.3, x, y);
  // the loose inner turns: a spiral of thin paper winding in, the hollow dark between
  const winding = (far * 1.9 + (angle + Math.PI) / (Math.PI * 2)) % 1;
  if (far > 0.14 && winding > 0.72 && winding < 0.9) return skin(0.46 + lit * 0.3, x, y);
  return skin(0.08 + far * 0.18, x, y);
}

/**
 * The two rolls. The top one lies across the sheet's head, a fat cylinder lit along its upper side, a bright edge where
 * the light rolls over it, dark where it turns under onto the sheet, its spiral big at the left end. The foot's roll is
 * the sheet rolled up and toward the eye from the middle to the right: its back shows, a little darker, its spiral at
 * the right end.
 */
function scrollRolls(out: Bitmap, { hw, hh, put, at }: Scroll): void {
  const cylinder = (t: number, back: boolean, u: number): number => {
    const lit = Math.sin(Math.PI * Math.min(1, t * 1.12)) ** 0.7;
    let value = (back ? 0.36 : 0.42) + lit * (back ? 0.44 : 0.54) - Math.max(0, t - 0.74) * 1.2 - (u / hw) * 0.1;
    if (Math.abs(t - 0.24) < 0.07) value += 0.1; // the light rolling over its top
    return value;
  };
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const { u, v } = at(x, y);
    const top = topRoll(u, hw, hh), foot = footRoll(u, hw, hh);
    const tt = (v - (top.mid - top.r)) / (2 * top.r);
    if (tt >= 0 && tt < 1 && u > -hw - 2 && u < hw + 3 - Math.abs(tt - 0.5) * 3) {
      put(x, y, tt > 0.93 ? INK_PLACE : skin(cylinder(tt, false, u) + (fbm(u / 26, tt * 3, 2, 455) - 0.5) * 0.06, x, y));
    }
    // the roll's loose outer turn: the sheet's top edge hangs down a little over its front, the paper's back showing,
    // its edge wavering, lying loose from the left end to past the middle
    const lip = 2.2 + noise2(u / 13, 3, 457) * 2.6 - smooth(-0.1, 0.55, u / hw) * 4;
    const tl = v - (top.mid + top.r * 0.55);
    if (lip > 0.5 && tl >= 0 && tl < lip + 1 && u > -hw - 1) put(x, y, tl >= lip ? INK_PLACE : skin(0.5 - tl * 0.04 + (fbm(u / 20, 1, 2, 458) - 0.5) * 0.08, x, y));
    if (foot.r > 1) {
      const tf = (v - (foot.mid - foot.r)) / (2 * foot.r);
      if (tf >= 0 && tf < 1 && u < hw + 4 - Math.abs(tf - 0.5) * 3) {
        put(x, y, tf < 0.06 || tf > 0.94 ? INK_PLACE : skin(cylinder(tf, true, u) + (fbm(u / 26, tf * 3, 2, 456) - 0.5) * 0.06, x, y));
      }
    }
    const head = topRoll(-hw, hw, hh), tail = footRoll(hw, hw, hh);
    const lead = rollEnd(u + hw + 1, v - head.mid + 1, head.r * 1.35, x, y, false);
    const trail = rollEnd(u - hw - 4, v - tail.mid, tail.r * 1.25, x, y, true);
    if (lead) put(x, y, lead);
    if (trail) put(x, y, trail);
  }
}

/** A flourish in red ink across the sheet, as under the names on the 1991 game's map scrolls: one stroke, fatter in its middle, a small curl at each end. */
function flourish({ put }: Scroll, cx: number, y: number, half: number): void {
  for (let k = -half; k <= half; k++) {
    const t = k / half, wave = Math.round(Math.sin(t * Math.PI * 1.5) * 1.6 - t * cx * CURL.turn * 0.5);
    put(cx + k, y + wave, RED_PLACE);
    if (Math.abs(t) < 0.55) put(cx + k, y + wave + 1, RED_DEEP_PLACE);
  }
  for (const side of [-1, 1]) for (let a = 0; a < 5.2; a += 0.2) {
    const r = 3.4 - a * 0.5;
    put(Math.round(cx + side * (half + 1 - r * Math.sin(a) * 0.9)), Math.round(y + (side < 0 ? -1.6 : 1.6) * 1 - side * (r * Math.cos(a) - 3.4) - side * half * CURL.turn), RED_PLACE);
  }
}

/** The dark line round the scroll, and its own shape in ink under it, to the lower left: it lies on the picture as the maps' scrolls lie on their sea. */
function scrollEdge(out: Bitmap): void {
  const { width: w, height: h, pixels } = out;
  const filled = pixels.map((p) => (p !== 0 ? 1 : 0));
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && filled[y * w + x] === 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (on(x, y)) { if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) pixels[y * w + x] = INK_PLACE; }
    else if (on(x + 5, y - 5) || on(x + 4, y - 5) || on(x + 5, y - 4)) pixels[y * w + x] = SHADOW_PLACE;
  }
}

/**
 * A scrap of the same parchment, `width` by `height` layout cells on the fine grid, torn at its top and its foot, one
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
export function addPlate(width: number, height: number): Bitmap {
  const plate = createBitmap(width, height);
  const w = width, h = height - 1;
  const put = (x: number, y: number, colour: number) => { plate.pixels[y * width + x] = colour; };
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
 * The board the game's name is written on, hung on two ropes from the picture's top (`drop` rows of rope over a board
 * of `width` by `height`): a plank of the band's wood, a dark line round it, a nail under each rope.
 */
export function nameBoard(width: number, height: number, drop: number): Bitmap {
  const board = createBitmap(width, height + drop);
  const put = (x: number, y: number, colour: number) => { board.pixels[y * width + x] = colour; };
  for (const x of [7, width - 8]) {
    for (let y = 0; y < drop + 3; y++) put(x + (y % 4 === 3 ? 1 : 0), y, y % 2 === 0 ? C.honeyDark : C.groove);
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
    const corner = (x === 0 || x === width - 1) && (y === 0 || y === height - 1);
    if (corner) continue;
    put(x, drop + y, edge ? C.groove : y === 1 || x === 1 ? C.panelLight : C.panel);
  }
  for (const x of [7, width - 8]) { put(x, drop + 3, C.honey); put(x + 1, drop + 3, C.honeyDark); }
  return board;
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
