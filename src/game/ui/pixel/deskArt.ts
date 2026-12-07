/**
 * The desk's close-up (ft_Y_17 step 6), painted: the student's desk top seen from the chair at a slight slant, in the manner
 * of the 1991 game's close-ups. Dark walnut planks under the window's light, the bottom of the window and its sill at the
 * top, the list's tall sheet on the left, the clock's shadow and feet and the level's paper slip beside it, the week's card, and an inkwell
 * and a pencil near the viewer. Only the places: the scene lays the errand pictures, the tick boxes, the counts, the numbers
 * and the bars on them (`deskBoardLayout`). Pictures and numbers only; no word is painted.
 */
import type { DeskBoardLayout } from '../../../core/layout/deskBoard';
import { rectRight, type Rect } from '../../../core/layout/rect';
import { createBitmap, type Bitmap } from './bitmap';
import { fbm, hash2, noise2 } from './paint/noise';
import { notebookTone } from './notebookArt';
import { C, REPEAT_PAINT } from './palette';

/** Fine pixels per layout cell. */
const F = 2;

/** The walnut of the desk top, dark to light: it is a dark wood, so white paper on it is seen. */
const WALNUT = [C.groove, C.night, C.featherStreak, C.umberDeep, C.brownDark, C.brown, C.orangeDark] as const;
/** The same walnut where the window's sun lies on it: warmer and lighter, the dark streaks still dark. */
const WALNUT_LIT = [C.umberDeep, C.brownDark, C.brown, C.orangeDark, C.brownLight, C.orange, C.orangeLight] as const;
/** Old paper, dark to light. */
const PAPER = [C.orangeDark, C.buffDeep, C.buffDark, C.orangeLight, C.buff, C.buffLight, C.cream] as const;
/** The plaster of the wall in the window's shade, dark to light. */
const WALL = [C.umberDeep, C.umberDark, C.honeyDark, C.umber] as const;

interface Brush {
  readonly w: number;
  readonly h: number;
  put(x: number, y: number, c: number): void;
  at(x: number, y: number): number;
}

function brush(b: { width: number; height: number; pixels: Uint8Array }): Brush {
  return {
    w: b.width, h: b.height,
    put: (x, y, c) => { if (x >= 0 && y >= 0 && x < b.width && y < b.height) b.pixels[y * b.width + x] = c; },
    at: (x, y) => (x >= 0 && y >= 0 && x < b.width && y < b.height ? b.pixels[y * b.width + x]! : 0),
  };
}

/**
 * A shade of `ramp` for a light `v` from 0 to 1, laid as the 1991 game's scanned paint is: a scatter of the neighbouring
 * tones picked by seeded noise, in short horizontal dashes, never an ordered dither (mi2-manner.md section 1).
 */
function shade(ramp: readonly number[], v: number, x: number, y: number): number {
  const jitter = (hash2(x >> 1, y, 531) - 0.5) * 0.9 + (noise2(x / 3, y, 532) - 0.5) * 0.6;
  const n = Math.max(0, Math.min(0.999, v)) * ramp.length + jitter;
  return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(n)))]!;
}

/** How dark the picture's wings and near band are at (x, y): the lit middle framed by dark, as MI2's rooms are (light.md). */
function wings(b: Brush, x: number, y: number): number {
  const side = Math.min(x, b.w - 1 - x) / b.w, low = y / b.h;
  return (side < 0.16 ? (0.16 - side) * 1.6 : 0) + (low > 0.78 ? (low - 0.78) * 0.9 : 0);
}

/**
 * The slant the desk is seen at: its lines run back to a point high over the window, so its far edge is four fifths as wide as
 * its near one (`deskBoardLayout`). `scale(y)` is how wide a thing on the desk is at row `y` against the same thing at the near edge.
 */
interface View { readonly vx: number; readonly vy: number; scale(y: number): number; }

function view(l: DeskBoardLayout): View {
  const vx = l.vanish.x * F, vy = l.vanish.y * F, near = l.near * F;
  return { vx, vy, scale: (y) => (y - vy) / (near - vy) };
}

/** The close-up's picture, the size of the layout's panel in fine pixels: the mug on the sill while `atWork`, and the first `notices` notices. */
export function deskCloseUpPicture(l: DeskBoardLayout, atWork = true, notices = l.notices.length): Bitmap {
  const out = createBitmap(l.panel.w * F, l.panel.h * F);
  const b = brush(out);
  const far = l.far * F, near = l.near * F;
  const eye = view(l);
  wall(b, far);
  // while a list is open the big mug of tea stands in the middle of the sill, as in the room (its steam the scene draws)
  if (atWork) mug(b, deskMugSpot(l));
  deskTop(b, far, near, eye);
  // the blue lamp at the desk's far left corner, large and near, only its foot seen
  lamp(b, 58, far + 6);
  frontLip(b, near);
  inkwell(b, b.w - 22, near - 8);
  pencil(b, (l.sheet.x + l.sheet.w) * F + 14, near - 5, l.card.x * F + 20, near - 13);
  paper(b, eye, l.sheet, -0.012, 11, { lines: l.errands.map((e) => (e.box.y + e.box.h) * F + 1), curl: true, notebook: true });
  paper(b, eye, l.slip, -0.025, 23, { lines: [], curl: false });
  clockStand(b, l.clock);
  paper(b, eye, l.card, 0.01, 31, { lines: [], curl: false, card: true });
  // the level's XP bar lies on a strip of paper of its own, so its frame is seen on the dark wood
  paper(b, eye, { x: l.xp.x - 2, y: l.xp.y - 2, w: l.xp.w + 4, h: l.xp.h + 4 }, -0.01, 41, { lines: [], curl: false, card: true });
  // the teacher's pieces: a notice each, pinned with a dab of red wax, its level bar in a groove, a calendar leaf by the days
  l.notices.slice(0, notices).forEach((n, i) => {
    paper(b, eye, n.paper, [0.018, -0.012, 0.022][i]!, 51 + i, { lines: [], curl: false, card: true });
    groove(b, n.level);
    calendarLeaf(b, n.calendar);
    wax(b, rectRight(n.paper) * F - 5 - i, n.paper.y * F + 3);
  });
  // a day's mark under its bar, in ink: one dot for Monday, up to seven for Sunday (the scene lights today's)
  l.days.forEach((d, i) => paintMark(b, d.mark, i, C.brownDark));
  return out;
}

/** Where the big mug's mouth is over the sill, in fine pixels: the middle of its top, out of the picture. */
function deskMugSpot(l: DeskBoardLayout): { x: number; y: number } {
  return { x: Math.round(l.panel.w * F * 0.545), y: l.far * F - 14 - 70 };
}

/** The mark of day `i` (Monday 0): `i + 1` dots in two rows, in `colour`, centred in `r` (cells). */
export function dayMark(i: number, colour: number): Bitmap {
  const m = createBitmap(12, 6);
  const dots = markDots(i);
  for (const [x, y] of dots) { m.pixels[y * 12 + x] = colour; m.pixels[y * 12 + x + 1] = colour; m.pixels[(y + 1) * 12 + x] = colour; m.pixels[(y + 1) * 12 + x + 1] = colour; }
  return m;
}

/** The dots of day `i`'s mark in a 12 by 6 box: up to four on the upper row, the rest under them, each row centred. */
function markDots(i: number): [number, number][] {
  const n = i + 1, top = Math.min(4, n), low = n - top;
  const row = (k: number, y: number): [number, number][] => Array.from({ length: k }, (_, j) => [Math.floor((12 - (k * 3 - 1)) / 2) + j * 3, y]);
  return low ? [...row(top, 0), ...row(low, 3)] : row(top, 2);
}

function paintMark(b: Brush, r: Rect, i: number, colour: number): void {
  const m = dayMark(i, colour), x0 = r.x * F + Math.floor((r.w * F - m.width) / 2), y0 = r.y * F + Math.floor((r.h * F - m.height) / 2);
  for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (m.pixels[y * m.width + x]) b.put(x0 + x, y0 + y, m.pixels[y * m.width + x]!);
}

/** A bar's sunken groove on paper (cells): a dark rim, its top and left side in shade, the trough the scene fills. */
function groove(b: Brush, r: Rect): void {
  const x0 = r.x * F - 1, y0 = r.y * F - 1, x1 = rectRight(r) * F, y1 = (r.y + r.h) * F;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const rim = y === y0 || x === x0 || y === y1 || x === x1;
    b.put(x, y, rim ? (y === y1 || x === x1 ? C.buffLight : C.brownDark) : C.umberDark);
  }
}

/** A torn-off calendar leaf (cells): a red head with two rings, a cream page with a few ruled marks, its foot nicked. */
function calendarLeaf(b: Brush, r: Rect): void {
  const x0 = r.x * F, y0 = r.y * F, w = r.w * F, h = r.h * F;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    if (y === h - 1 && (x * 7) % 5 === 1) continue;
    const head = y < 5;
    b.put(x0 + x, y0 + y, edge ? C.brownDark : head ? (y === 1 ? C.redLight : C.red) : (y - 7) % 3 === 0 && x > 2 && x < w - 3 ? C.buffDark : C.cream);
  }
  for (const x of [3, w - 4]) { b.put(x0 + x, y0 - 1, C.ink); b.put(x0 + x, y0, C.silver); b.put(x0 + x, y0 + 1, C.ink); }
}

/** A dab of red sealing wax (fine pixels, its middle at `x`, `y`): round, lit at its top left, a thumb's dent in it. */
function wax(b: Brush, cx: number, cy: number): void {
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
    const d = Math.hypot(x, y) + (noise2(x, y, 77) - 0.5) * 1.2;
    if (d > 4.2) continue;
    const c = d > 3.4 ? C.redDark : x + y < -3 ? C.redLight : Math.hypot(x - 0.5, y - 0.5) < 1.6 ? C.redDark : C.red;
    b.put(cx + x, cy + y, c);
  }
  for (let x = -3; x <= 4; x++) b.put(cx + x + 1, cy + 5, C.groove);
}

/** The wall above the desk: plaster in shade, the window's foot with the sea in it, and its thick dark sill. */
function wall(b: Brush, far: number): void {
  const w0 = Math.round(b.w * 0.22), w1 = Math.round(b.w * 0.74), sill = far - 14;
  for (let y = 0; y < far; y++) {
    for (let x = 0; x < b.w; x++) {
      const v = 0.55 + 0.16 * (fbm(x / 30, y / 12, 2, 501) - 0.5) - 0.2 * (y / far) + (hash2(x >> 2, y >> 1, 502) > 0.985 ? -0.2 : 0);
      b.put(x, y, shade(WALL, v, x, y));
    }
  }
  // the window: the wall's thick reveal round it, a fat bevelled frame, the sea in its panes and a stout cross bar
  for (let y = 0; y < sill + 2; y++) {
    // the frame leans a little, its left post more than its right, and the bar between the panes bends with it
    const a = w0 + Math.round((sill - y) * 0.12), z = w1 - Math.round((sill - y) * 0.05), mid = (a + z) / 2 + Math.round(Math.sin(y / 9));
    // the reveal: the wall's depth, lit on the right (the light comes from the top left) and in shade on the left
    for (let x = a - 10; x < a; x++) b.put(x, y, x === a - 10 ? C.umberDeep : shade(WALL, 0.22 + (x - a + 10) * 0.01, x, y));
    for (let x = z; x < z + 10; x++) b.put(x, y, x === z + 9 ? C.umberDeep : shade(WALL, 0.86 - (x - z) * 0.03, x, y));
    for (let x = a; x < z; x++) b.put(x, y, windowPixel(x, y, a, z, mid, sill));
  }
  curtain(b, w0, sill, false);
  curtain(b, w1, sill, true);
  // two white glint strokes on each pane
  for (let k = 0; k < 7; k++) {
    b.put(w0 + 26 + k, 4 + k, C.white); b.put(w0 + 30 + k, 4 + k, C.blueLight);
    b.put((w0 + w1) / 2 + 20 + k, 6 + k, C.white); b.put((w0 + w1) / 2 + 24 + k, 6 + k, C.blueLight);
  }
  // the sill: a thick board standing out of the wall, lit along its top, dark under its lip
  for (let y = sill - 3; y < far; y++) {
    for (let x = w0 - 24; x < w1 + 24; x++) {
      // the board sags in the middle and is worn round at its ends
      const top = sill + Math.round(2.2 * Math.sin((Math.PI * (x - w0 + 24)) / (w1 - w0 + 48))) + (x - w0 < -18 || w1 - x < -18 ? 2 : 0);
      if (y < top) continue;
      const t = y - top;
      const c = t < 2 ? shade(WALNUT, 0.62, x, y) : t < 4 ? shade(WALNUT, 0.45, x, y) : t > 11 ? C.groove : shade(WALNUT, 0.24 + 0.14 * fbm(x / 18, y / 2, 2, 505), x, y);
      b.put(x, y, x === w0 - 24 || x === w1 + 23 ? C.groove : c);
    }
  }
}



/**
 * The room's flowered curtain at the window's post `post`: the lower part below its tie, seen in the close-up. White cloth
 * just off pure white with a lilac cast, small red flowers and green leaves, hanging in four big folds laid flat as lit,
 * mid and lilac-grey stripes, fanning out from the tie to the hem that brushes the sill. `mirror` hangs it on the right.
 */
function curtain(b: Brush, post: number, sill: number, mirror: boolean): void {
  for (let y = 0; y < sill; y++) {
    const t = y / sill, inner = 18 + Math.round(10 * t * t), outer = 26 + Math.round(6 * t);
    const hem = sill - 1 - Math.round(1.5 * Math.abs(Math.sin(y)));
    for (let k = -outer; k < inner; k++) {
      if (y > hem) continue;
      const x = mirror ? post - k - 1 : post + k;
      const across = (k + outer) / (inner + outer);
      // the folds fan out downward: a stripe's place across bends with the height
      const f = ((across * 4 + 0.35 * (1 - t) * (across - 0.5) + 0.06 * Math.sin(y / 7)) % 1 + 1) % 1;
      const fold = f < 0.48 ? 2 : f < 0.68 ? 1 : 0;
      const edge = k === inner - 1 || k === -outer;
      b.put(x, y, edge ? C.duskLight : fold === 0 && (f > 0.95 || f < 0.7) ? C.silverDark : clothDot(x, y, fold));
    }
  }
}

/** One pixel of the flowered cloth at fold `fold` (0 trough, 1 mid, 2 lit): a small red flower or its leaf here and there. */
function clothDot(x: number, y: number, fold: number): number {
  const cu = Math.floor(x / 7), cv = Math.floor(y / 7), fx = x - cu * 7 - 3, fy = y - cv * 7 - 3;
  const ox = Math.round((hash2(cu, cv, 78) - 0.5) * 2), oy = Math.round((hash2(cu, cv, 79) - 0.5) * 2);
  if (fold > 0 && hash2(cu, cv, 77) > 0.5) {
    if (Math.abs(fx - ox) + Math.abs(fy - oy) <= 1) return fold === 2 ? C.legDark : C.redDark;
    if (fx - ox === 2 && fy - oy === -1) return C.leafDark;
  }
  return fold === 2 ? C.down : fold === 1 ? C.downShade : C.silver;
}
/** One pixel of the window at (`x`, `y`): posts from `a` to `z`, the cross bar at `mid`, the bottom rail on the sill. */
function windowPixel(x: number, y: number, a: number, z: number, mid: number, sill: number): number {
  const post = x < a + 14 ? x - a : x >= z - 14 ? z - 1 - x : -1, bar = Math.abs(x - mid);
  // the frame's bottom rail stands on the sill, as deep as the posts are wide
  const rail = sill + 1 - y;
  if (rail >= 0 && rail < 12 && post < 0) return rail === 11 || rail < 2 ? C.groove : rail > 8 ? shade(WALNUT, 0.72, x, y) : shade(WALNUT, 0.36 + 0.14 * noise2(x / 11, y / 2, 506), x, y);
  if (post >= 0 || bar < 7) {
    // each member bevelled: a lit face on its top left, a dark one on its bottom right, worn grain between
    const d = post >= 0 ? post : 6 - bar, lit = post >= 0 ? x < (a + z) / 2 : x < mid;
    if (d === 0 || (post < 0 && bar >= 6.5)) return C.groove;
    return shade(WALNUT, d < 3 ? (lit ? 0.7 : 0.18) : 0.4 + 0.16 * noise2(x / 3, y / 11, 503), x, y);
  }
  // the putty line round the glass, then the sea: darker under the frame, glinting dashes further out
  const glass = Math.min(x - (a + 14), z - 14 - 1 - x, bar - 7);
  if (glass < 1) return C.featherStreak;
  const dash = hash2(Math.floor(x / (4 + (y >> 3))), y, 504) > 0.82;
  return y < 3 ? C.blue : glass < 4 && x < mid ? C.blueDark : dash ? (y % 3 === 0 ? C.blueLight : C.blue) : C.blueDark;
}
/**
 * The desk's top from its far edge to its near one, seen at the slant of `eye`: walnut boards running away from the viewer,
 * their seams meeting toward a point over the window, each board a little bowed, its own tone with long wavy grain, knots,
 * a butt joint and nails; a lit lip along each board's left edge and a dark seam on its right. The window's light lies on
 * the far half as one warm ragged pool, the frame's cross bar laying a violet-brown shade across it.
 */
function deskTop(b: Brush, far: number, near: number, eye: View): void {
  const half = b.w * 0.53, BOARD = 66;
  for (let y = far - 3; y < near; y++) {
    const s = eye.scale(y), t = (y - far) / (near - far);
    for (let x = 0; x < b.w; x++) {
      // the far edge bows and wanders a little; past the desk's sides lies the dark under the window
      const edge = far + Math.round(1.6 * Math.sin(x / 83) + (noise2(x / 11, 0, 551) - 0.5) * 1.5);
      const U = (x - eye.vx) / s;
      const rim = half + (noise2(y / 13, 1, 552) - 0.5) * 6;
      if (y < edge) continue;
      if (Math.abs(U) > rim) { b.put(x, y, Math.abs(U) > rim + 3 / s ? C.groove : C.featherStreak); continue; }
      if (y < edge + 2) { b.put(x, y, shade(WALNUT_LIT, 0.55, x, y)); continue; }
      const bow = 4 * Math.sin(y / 70 + Math.floor(U / BOARD) * 1.7);
      const across = (U + half + bow) / BOARD, board = Math.floor(across), f = across - board;
      // a board is a near-flat run of its own tone (mi2-bg-2-032): a few long, broken, wavy 1 px grain lines over it
      let v = 0.56 + 0.3 * (hash2(board, 7, 511) - 0.5) + 0.08 * (noise2(f * 4, y / 60, 512) - 0.5);
      const width = BOARD * s;
      for (let k = 0; k < 4; k++) {
        const at = 0.15 + 0.2 * k + 0.05 * hash2(board, k, 515) + (3 * Math.sin(y / (19 + 7 * k) + board + k)) / width;
        const broken = noise2(y / 14, board * 4 + k, 516) < 0.38;
        if (!broken && Math.abs(f - at) * width < 0.6) v -= 0.42;
      }
      // a butt joint across the board where one length ends, a nail each side of it
      const joint = Math.abs(y - (far + (near - far) * (0.2 + 0.6 * hash2(board, 3, 514))));
      if (joint < 1) v = 0.05;
      else if (joint < 2) v += 0.16;
      if (Math.abs(joint - 5) < 1.1 && (Math.abs(f - 0.2) < 0.04 || Math.abs(f - 0.8) < 0.04)) v = 0.08;
      // a knot now and then: dark rings round a dark heart, stretched along the grain
      const ky = y / 34 + board * 2.3, cell = Math.floor(ky);
      if (hash2(cell, board, 513) > 0.85) {
        const dy = ((ky - cell - 0.5) * 34) / 9, dx = (f - 0.5) * 3;
        const r = dx * dx + dy * dy;
        if (r < 0.15) v -= 0.32; else if (Math.abs(r - 0.6) < 0.12) v -= 0.22;
      }
      // light from the top left: each board's left edge a pale lip, its right edge a near-black seam
      const seam = f * width < 1.2 ? 0.28 : (1 - f) * width < 2.2 ? -0.8 : 0;
      // the window's light lies on the top in flat steps (mi2-bg-1-057): a lit strip along the far edge, one step down,
      // then the even top; dark wings at the sides
      const step = t < 0.06 ? 0.17 : t < 0.14 ? 0.08 : 0;
      b.put(x, y, shade(step > 0.15 ? WALNUT_LIT : WALNUT, v + seam + step - wings(b, x, y), x, y));
    }
  }
}

/** The desk's front edge near the viewer: a lit rounded lip, the dark front face, and under it the dark of the knees' room. */
function frontLip(b: Brush, near: number): void {
  for (let y = near - 3; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      // the lip bows down a little in the middle and wanders, as an old board does
      const t = y - (near + Math.round(1.8 * Math.sin((Math.PI * x) / b.w) + (noise2(x / 23, 2, 522) - 0.5) * 1.6));
      if (t < 0) continue;
      const c = t < 2 ? shade(WALNUT, 0.7, x, y) : t < 4 ? shade(WALNUT, 0.5, x, y) : t < 9 ? shade(WALNUT, 0.22 + 0.1 * noise2(x / 14, y, 521), x, y) : C.groove;
      b.put(x, y, c);
    }
  }
}

/**
 * A sheet of old paper over `r` (cells), turned by `turn` radians, lying at the desk's slant: clean, gently wavy edges and
 * softly rounded corners, warm and mottled, its corners and an edge or two lifted off the wood as old paper never lies
 * flat: a lifted part catches the light along its top and left edges and dims along its right and low ones, and its shade
 * on the wood grows wider under it. Ruled lines at `lines` (fine rows); the list's corner curled right over.
 */
function paper(b: Brush, eye: View, r: Rect, turn: number, seed: number, o: { lines: readonly number[]; curl: boolean; card?: boolean; notebook?: boolean }): void {
  const cx = (r.x + r.w / 2) * F, cy = (r.y + r.h / 2) * F, hw = (r.w * F) / 2, hh = (r.h * F) / 2;
  const cos = Math.cos(turn), sin = Math.sin(turn), sc = eye.scale(cy);
  // the sheet lies on the desk at its slant: its sides run toward the desk's far point, so it narrows away from the viewer
  const local = (x: number, y: number) => {
    const px = eye.vx + ((x - eye.vx) * sc) / eye.scale(y) - cx, py = y - cy;
    return { u: px * cos + py * sin, v: -px * sin + py * cos };
  };
  // the edges wave a little, as paper that has been damp and dried does; nothing torn
  const wave = (along: number, side: number) => (noise2(along / 16, side, seed) - 0.5) * 1.1;
  const flat = (u: number, v: number) => {
    const eu = hw - wave(v, u > 0 ? 1 : 2), ev = hh - wave(u, v > 0 ? 3 : 4);
    if (Math.abs(u) > eu || Math.abs(v) > ev) return false;
    // the corners worn round; the list's bottom right curled up along a diagonal
    const ru = Math.abs(u) - (eu - 3), rv = Math.abs(v) - (ev - 3);
    if (ru > 0 && rv > 0 && Math.hypot(ru, rv) > 3) return false;
    return !(o.curl && u + v > hw + hh - 12);
  };
  // how far the paper stands off the wood (0 flat, 1 most): two corners lifted, and one long edge raised a little
  const corners = [0, 1, 2, 3].map((k) => (noise2(k * 3.1, 0.5, seed + 7) > 0.5 ? 0.6 + 0.4 * noise2(k, 4.2, seed + 9) : 0));
  const lowEdge = noise2(1.7, 2.3, seed + 8) > 0.5;
  const reachLift = Math.min(hw, hh) * 0.8;
  const lift = (u: number, v: number) => {
    let t = 0;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([su, sv], k) => { t = Math.max(t, corners[k]! * Math.max(0, 1 - Math.hypot(u - su! * hw, v - sv! * hh) / reachLift) ** 1.6); });
    return Math.min(1, t + 0.45 * Math.max(0, 1 - (lowEdge ? hh - v : hw - u) / 8));
  };
  // a raised part is seen higher up the picture than where it would lie: up to 4 px at the most
  const RISE = 4;
  const at = (x: number, y: number) => { const q = local(x, y); return local(x, y + RISE * lift(q.u, q.v)); };
  // where the sheet is seen raised and where it would lie flat, worked out once over a box round it
  // (wide enough for the slant: the near end of a tall sheet spreads further out than its middle)
  const spread = Math.max(eye.scale(cy + hh + 12) / sc, sc / eye.scale(cy - hh - 12));
  const bx = Math.ceil((hw + Math.abs(sin) * hh) * spread + Math.abs(cx - eye.vx) * (spread - 1)) + 10, by = Math.ceil(hh + Math.abs(sin) * hw) + 10 + RISE;
  const x0 = Math.floor(cx - bx), y0 = Math.floor(cy - by), bw = 2 * bx + 1, bh = 2 * by + 1;
  const raised = new Uint8Array(bw * bh), lying = new Uint8Array(bw * bh);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    const q = at(x0 + i, y0 + j), f = local(x0 + i, y0 + j);
    raised[j * bw + i] = flat(q.u, q.v) ? 1 : 0;
    lying[j * bw + i] = flat(f.u, f.v) ? 1 : 0;
  }
  const look = (m: Uint8Array, x: number, y: number) => x >= x0 && y >= y0 && x < x0 + bw && y < y0 + bh && m[(y - y0) * bw + x - x0] === 1;
  const inside = (x: number, y: number) => look(raised, x, y);
  // its shade on the wood, where it would lie flat shifted down and right: hard-edged, wider under what is lifted (the
  // paper itself has risen off it); a warm near-black core with a 1 px rim of the wood's dark brown
  const shadeAt = (x: number, y: number) => {
    if (inside(x, y) || !look(lying, x - 2, y - 2)) return;
    b.put(x, y, look(lying, x - 1, y - 1) && look(lying, x - 3, y - 3) ? C.groove : C.featherStreak);
  };
  const face = (x: number, y: number) => {
    if (!inside(x, y)) return;
    const { u, v } = at(x, y);
    const rim = !inside(x + 1, y) || !inside(x, y + 1) ? 'shadow' : !inside(x - 1, y) || !inside(x, y - 1) ? 'lit' : null;
    if (rim === 'shadow') { b.put(x, y, C.brownDark); return; }
    const toU = hw - Math.abs(u), toV = hh - Math.abs(v), toEdge = Math.min(toU, toV);
    // the list is a notebook with its cover folded back: the cover, the spine and the stacked page edges are its own (`notebookArt.ts`)
    const own = o.notebook ? notebookTone(Math.floor(u + hw), Math.floor(v + hh), Math.round(2 * hw), Math.round(2 * hh), seed) : null;
    if (own !== null) { b.put(x, y, own); return; }
    // warm and mottled, a shade more ochre in the last few pixels; a 1 px pale rim along the lit top and left
    let p = 0.74 + 0.2 * (fbm(u / 34, v / 26, 2, seed + 2) - 0.5) - (toEdge < 3 ? 0.06 : 0) + (rim === 'lit' ? 0.3 : 0);
    // a lifted part bends up: it faces the light from the top left more, so it is brighter, and dimmer on the far side
    const up = lift(u, v), facing = toU < toV ? (u < 0 ? 1 : -1) : v < 0 ? 1 : -1;
    p += up * (facing > 0 ? 0.18 : -0.2) * Math.max(0, 1 - toEdge / 12);
    if (hash2(Math.floor(u / 3), Math.floor(v / 3), seed + 3) > 0.993) p -= 0.15;
    if (o.lines.some((row) => Math.abs(cy + v - row - 1.1 * Math.sin(u / 17 + row)) < 0.6 && noise2(u / 6, row, seed + 5) > 0.2)) p = 0.3;
    if (o.card && Math.abs(toEdge - 4) < 0.6) p = 0.3;
    b.put(x, y, shade(PAPER, p, x, y));
  };
  for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) shadeAt(x, y);
  for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) face(x, y);
  if (!o.curl) return;
  // the curled corner: the paper's back rolled up, lit along the roll, its shadow under it
  for (let k = 0; k < 12; k++) {
    for (let j = 0; j <= k; j++) {
      const u = hw - 12 + k - j * 0.5, v = hh - j;
      const y = Math.round(cy + u * sin + v * cos), x = Math.round(eye.vx + ((cx + u * cos - v * sin - eye.vx) * eye.scale(y)) / sc);
      b.put(x, y, j === k ? C.brownDark : j === 0 ? C.buffLight : shade(PAPER, 0.5 - j * 0.02, x, y));
    }
  }
}

/** A squat glass inkwell with a brass collar, near the viewer at the right, the quill standing in it. */
function inkwell(b: Brush, cx: number, foot: number): void {
  for (let y = foot - 26; y <= foot; y++) {
    const t = (y - (foot - 26)) / 26;
    const half = t < 0.3 ? 7 : 7 + Math.sin(((t - 0.3) / 0.7) * Math.PI * 0.6) * 9;
    for (let x = Math.round(cx - half); x <= cx + half; x++) {
      const s = (x - cx) / half;
      const c = Math.abs(s) > 0.92 ? C.ink : t < 0.3 ? (t < 0.08 || s < -0.5 ? C.goldDark : s > 0.4 ? C.goldDark : C.gold) : s < -0.45 && s > -0.7 && t > 0.4 ? C.silver : s > 0.3 ? C.duskDeep : C.dusk;
      b.put(x, y, c);
    }
  }
  // the quill: a long pale feather leaning back to the left from the mouth
  for (let k = 0; k < 60; k++) {
    const x = Math.round(cx + k * 0.35), y = foot - 26 - k;
    b.put(x, y, C.brownDark);
    const vane = k > 18 ? Math.min(5, (k - 18) / 4 + 1) * (k > 54 ? (60 - k) / 6 : 1) : 0;
    for (let j = 1; j <= vane; j++) { b.put(x - j, y + Math.floor(j / 2), j === Math.ceil(vane) ? C.dim : C.down); b.put(x + j, y + Math.floor(j / 2), C.downShade); }
  }
  // its shadow on the desk
  for (let x = cx - 10; x < cx + 20; x++) for (let y = foot + 1; y < foot + 4; y++) if (b.at(x, y) !== C.ink) b.put(x, y, C.groove);
}

/** A yellow pencil lying aslant on the desk between two points, its sharpened end at the second. */
function pencil(b: Brush, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let k = 0; k <= n; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n + 2 * Math.sin((Math.PI * k) / n));
    const tip = n - k;
    b.put(x + 1, y + 3, C.groove);
    if (tip < 3) { b.put(x, y + 1, C.ink); continue; }
    if (tip < 9) { b.put(x, y, C.skin); b.put(x, y + 1, C.skin); b.put(x, y + 2, C.skinShade); continue; }
    if (k < 5) { b.put(x, y, C.pinkLight); b.put(x, y + 1, C.pink); b.put(x, y + 2, C.pinkDark); continue; }
    if (k < 8) { b.put(x, y, C.silver); b.put(x, y + 1, C.silver); b.put(x, y + 2, C.silverDark); continue; }
    b.put(x, y, C.goldLight); b.put(x, y + 1, C.gold); b.put(x, y + 2, C.goldDark);
  }
}

/**
 * The student's favourite mug, big on the sill, its top half out of the picture: glossy cream stoneware with two
 * blue bands, a hand-painted quaver and a little red heart on its side, a thick round ear, and a faint tea ring on the sill
 * beside it. `at` is its mouth's middle.
 */
function mug(b: Brush, at: { x: number; y: number }): void {
  const H = 70, R = 32;
  mugEar(b, at.x + R + 2, at.y + 50);
  for (let y = at.y; y < at.y + H; y++) {
    const t = (y - at.y) / H, r = R + Math.round(5 * Math.sin(t * Math.PI * 0.9));
    for (let x = at.x - r; x <= at.x + r; x++) b.put(x, y, mugGlaze((x - at.x) / r, t));
  }
  quaver(b, at.x + 2, at.y + 56);
  heart(b, at.x - 14, at.y + 47);
  // its foot's dark contact line on the sill, and yesterday's ring beside it, left of the foot
  for (let x = at.x - R - 4; x <= at.x + R + 6; x++) b.put(x, at.y + H, C.groove);
  for (let k = 0; k < 44; k++) {
    const a = (k / 44) * Math.PI * 2, x = Math.round(at.x - R - 26 + Math.cos(a) * 12), y = Math.round(at.y + H + 3 + Math.sin(a) * 2.2);
    if (noise2(k / 3, 0, 611) > 0.3) b.put(x, y, C.brownDark);
  }
}

/** The mug's glaze at `s` across (-1 left edge, 1 right) and `t` down: two blue bands and a glint, clean and glossy. */
function mugGlaze(s: number, t: number): number {
  if (Math.abs(s) > 0.94) return C.brownDark;
  const band = (t > 0.42 && t < 0.5) || (t > 0.88 && t < 0.93);
  if (s > -0.78 && s < -0.66 && !band) return C.white;
  const k = s < -0.5 ? 2 : s > 0.45 ? 0 : 1;
  return (band ? [C.blueDark, C.blue, C.blueLight] : [C.buffDark, C.buff, C.cream])[k]!;
}

/** The mug's thick round ear at (`ex`, `ey`), lit on its top. */
function mugEar(b: Brush, ex: number, ey: number): void {
  const eo = 21, ei = 8;
  for (let y = ey - eo; y <= ey + eo; y++) for (let x = ex - 4; x <= ex + eo + 1; x++) {
    const d = Math.hypot((x - ex) * 1.05, y - ey);
    if (d > eo || d < ei) continue;
    const up = (ey - y) / eo, out = (x - ex) / eo;
    b.put(x, y, d > eo - 1.2 || d < ei + 1 ? C.brownDark : up > 0.35 && d < eo - 4 ? C.cream : out > 0.6 || up < -0.4 ? C.buffDark : C.buff);
  }
}

/** A small hand-painted red heart, its middle at (`hx`, `hy`), beside the quaver. */
function heart(b: Brush, hx: number, hy: number): void {
  for (let y = -3; y <= 4; y++) for (let x = -4; x <= 4; x++) {
    const lobe = Math.hypot(Math.abs(x) - 2, y + 1) < 2.3, point = y >= 0 && Math.abs(x) <= 4 - y;
    if (lobe || point) b.put(hx + x, hy + y, x === -2 && y === -2 ? C.redLight : C.red);
  }
}

/** A hand-painted quaver, its head's middle at (`qx`, `qy`), a little crooked, in the bands' blue. */
function quaver(b: Brush, qx: number, qy: number): void {
  for (let y = -3; y <= 3; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, (y + x * 0.3) * 1.5) < 4.2) b.put(qx + x, qy + y, C.blueDark);
  for (let k = 0; k < 16; k++) { b.put(qx + 4, qy - k, C.blueDark); b.put(qx + 3, qy - k, k < 2 ? C.blueDark : C.blue); }
  for (let k = 0; k < 8; k++) { b.put(qx + 5 + Math.round(k * 0.6), qy - 15 + k, C.blueDark); b.put(qx + 5 + Math.round(k * 0.6), qy - 14 + k, C.blue); }
}

/**
 * The blue lamp, near and large at the desk's far left corner, only its foot seen: the glazed pot's belly runs out of the
 * top of the picture. Blue glaze lit from the top left with one long bright stroke, a cream band of dots and a garland of
 * folk flowers (cream petals, red hearts, green leaves) round the belly, the warm desk mirrored low in the glaze, crackle in
 * the glaze, and a turned brass foot ring standing on a dark contact line.
 */
function lamp(b: Brush, cx: number, foot: number): void {
  const ring = foot - 8;
  const radius = (y: number) => {
    const t = (ring - y) / ring; // 0 at the ring, 1 at the top of the picture
    return 40 + 38 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.6);
  };
  for (let y = 0; y < ring; y++) {
    const r = radius(y), t = (ring - y) / ring;
    for (let x = Math.round(cx - r); x <= cx + r; x++) b.put(x, y, glaze((x - cx) / r, t, x, y));
  }
  garland(b, cx, Math.round(ring - ring * 0.55), radius);
  footRing(b, cx, ring, foot);
}

/**
 * The lamp's glaze at `s` across (-1 to 1) and `t` up (0 at the ring): four steps lit from the top left, a bright
 * stroke, the desk mirrored low, crackle and a band of dots.
 */
function glaze(s: number, t: number, x: number, y: number): number {
  if (Math.abs(s) > 0.95) return C.blueDark;
  if (Math.abs(t - 0.22) < 0.03 && Math.abs(s) < 0.9) return Math.round(Math.asin(s) * 9) % 2 === 0 ? C.cream : C.buffDark;
  if (s > -0.62 && s < -0.52 && t > 0.2 && t < 0.9 && noise2(y / 4, 0, 561) > 0.25) return C.white;
  if (t < 0.12 && s > -0.3 && s < 0.6 && (x + y) % 3 !== 0) return C.brownDark;
  if (hash2(x >> 1, y >> 1, 562) > 0.985 && s > -0.4) return C.blueDark;
  return s < -0.45 ? C.blueLight : s < 0.25 ? C.blue : s < 0.7 ? C.blueDark : C.duskDeep;
}

/** The flowers wrapped round the lamp's belly at row `belly`, squeezed toward its sides. */
function garland(b: Brush, cx: number, belly: number, radius: (y: number) => number): void {
  for (const [a, kind] of [[-1.05, 0], [-0.45, 1], [0.15, 0], [0.75, 1]] as const) {
    const r = radius(belly), fx = Math.round(cx + Math.sin(a) * r * 0.9), squeeze = Math.max(0.35, Math.cos(a));
    const petal = kind === 0 ? C.cream : C.goldLight;
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const px = Math.round(fx + Math.cos(ang) * 7 * squeeze), py = Math.round(belly + Math.sin(ang) * 7);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 3) b.put(px + dx, py + dy, a > 0.4 && dx > 0 ? C.buffDark : petal);
    }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.put(fx + dx, belly + dy, dx + dy > 0 ? C.redDark : C.red);
    // two leaves under each flower
    for (let k = 2; k < 11; k++) for (const j of [0, 1]) { b.put(Math.round(fx - k * squeeze), belly + 9 + (k >> 2) + j, C.leaf); b.put(Math.round(fx + k * squeeze), belly + 9 + (k >> 2) + j, C.leafDark); }
  }
}

/** The lamp's brass foot ring: turned, lit on its left, a dark groove round it, on a dark contact line. */
function footRing(b: Brush, cx: number, ring: number, foot: number): void {
  for (let y = ring; y <= foot; y++) {
    const r = 40 - (y - ring) * 0.5;
    for (let x = Math.round(cx - r); x <= cx + r; x++) {
      const s = (x - cx) / r;
      b.put(x, y, y === ring + 3 || Math.abs(s) > 0.96 ? C.goldDark : y === foot ? C.brownDark : s < -0.5 ? C.goldLight : s < 0.4 ? C.gold : C.goldDark);
    }
  }
  for (let x = cx - 42; x <= cx + 46; x++) { b.put(x, foot + 1, C.groove); if (x > cx - 30) b.put(x + 3, foot + 2, C.featherStreak); }
}

/** Where the clock stands (cells): its shadow cast to the lower right on the wood, and two brass feet under its rim. */
function clockStand(b: Brush, r: Rect): void {
  const cx = (r.x + r.w / 2) * F, cy = (r.y + r.h / 2) * F, R = (r.w * F) / 2;
  for (let y = Math.floor(cy - R); y <= cy + R + 6; y++) for (let x = Math.floor(cx - R); x <= cx + R + 6; x++) {
    if (Math.hypot(x - cx - 4, (y - cy - 5) * 1.05) <= R) b.put(x, y, C.groove);
  }
  for (const side of [-1, 1]) {
    const fx = Math.round(cx + side * R * 0.55), fy = Math.round(cy + R * 0.8);
    for (let y = fy; y < fy + 7; y++) for (let x = fx - 3; x <= fx + 3; x++) b.put(x, y, y === fy + 6 || Math.abs(x - fx) === 3 ? C.brownDark : x < fx ? C.goldLight : C.goldDark);
  }
}

/** A repeating errand's mark on the clock: its minute of the day, whether it was sent today, and its colour (`REPEAT_PAINT`). */
export interface DialMark {
  readonly minute: number;
  readonly done: boolean;
  readonly colour: number;
}

/**
 * The square behind the picture of an errand a repeating list brought (ft_Y_17.AC31), `size` fine pixels across: a pale tint
 * of the list's colour, framed in that colour (as its mark on the clock) and a dark edge, so the picture stays easy to read.
 */
export function repeatTile(colour: number, size: number): Bitmap {
  const out = createBitmap(size, size);
  const [main, dark, tint] = REPEAT_PAINT[colour] ?? REPEAT_PAINT[0]!;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
    out.pixels[y * size + x] = edge === 0 ? dark : edge < 3 ? main : tint;
  }
  return out;
}

/**
 * The clock standing on the desk (ft_Y_17.AC31), `size` fine pixels across: a brass rim round a cream face, twelve ticks (the
 * quarters long), the hands at `minute` of the day, and a mark on the tick ring at each repeating errand's time in its list's
 * colour: a ring while it is to come, a full dot once sent. The numbers 12, 3, 6 and 9 the scene writes over it (no text in art).
 */
export function clockFace(size: number, minute: number, marks: readonly DialMark[]): Bitmap {
  const out = createBitmap(size, size);
  const b = brush(out);
  const c = (size - 1) / 2, R = size / 2;
  const rim = R - 4.5, ring = rim - 4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x - c, dy = y - c, r = Math.hypot(dx, dy);
    if (r > R - 0.5) continue;
    // the brass catches the window's light on its upper left, the face is a shade darker toward the lower right
    const lit = (-dx - dy) / (2 * R);
    if (r > R - 1.5) b.put(x, y, C.ink);
    else if (r > rim) b.put(x, y, lit > 0.15 ? C.goldLight : lit > -0.2 ? C.gold : C.goldDark);
    else if (r > rim - 1) b.put(x, y, C.brownDark);
    else b.put(x, y, lit < -0.25 && hash2(x, y, 771) < 0.5 ? C.buffLight : C.cream);
  }
  const at = (turn: number, r: number) => ({ x: c + Math.sin(turn * 2 * Math.PI) * r, y: c - Math.cos(turn * 2 * Math.PI) * r });
  const dot = (p: { x: number; y: number }, radius: number, colour: number) => {
    for (let y = Math.floor(p.y - radius); y <= Math.ceil(p.y + radius); y++) for (let x = Math.floor(p.x - radius); x <= Math.ceil(p.x + radius); x++) if (Math.hypot(x - p.x, y - p.y) <= radius) b.put(x, y, colour);
  };
  const line = (turn: number, from: number, to: number, width: number, colour: number) => {
    for (let r = from; r <= to; r += 0.5) dot(at(turn, r), width / 2, colour);
  };
  for (let k = 0; k < 12; k++) line(k / 12, k % 3 === 0 ? ring - 7 : ring - 3, ring + 1, k % 3 === 0 ? 2.4 : 1.4, C.ink);
  // the day's repeating errands, each on the ring at its time: red to come, green once sent
  for (const m of marks) {
    const p = at((m.minute % 720) / 720, ring - 2);
    // in the list's own colour, as the dots by its errands are; a shape tells the rest: a list to come is a ring, open in the
    // middle, a sent one a full dot
    const [light, dark] = REPEAT_PAINT[m.colour] ?? REPEAT_PAINT[0]!;
    dot(p, 5.5, dark);
    dot(p, 4.3, light);
    if (!m.done) { dot(p, 2.4, dark); dot(p, 1.6, C.cream); }
  }
  // the hands: the hour hand short and thick, the minute hand long and thin, and the brass pin over them
  line((minute % 720) / 720, -3, ring * 0.55, 3.4, C.ink);
  line((minute % 60) / 60, -4, ring - 4, 2.2, C.ink);
  dot({ x: c, y: c }, 2.6, C.goldDark);
  dot({ x: c - 0.5, y: c - 0.5 }, 1.2, C.goldLight);
  return out;
}
