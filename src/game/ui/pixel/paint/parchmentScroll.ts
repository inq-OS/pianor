import { createBitmap, type Bitmap } from '../bitmap';
import { bayer, noise2 } from './noise';

/**
 * The one parchment scroll every menu is written on (the main menu, Kiur's ask, the practice stand, later the player's
 * card and the asks): after the island-name scroll of the 1991 game's concept art, its form matched closely and its
 * pixels painted here. A fat roll lies slanted across the head, rising to the right, its left end open toward the eye
 * with the paper's turns showing; the sheet hangs from it, bellied at both sides, a nick in the right side; at its foot
 * the paper curls toward the eye into a lip that rises to a point at the right, torn in teeth where it starts. Pale cream
 * where the light falls, ochre and burnt umber toward the edges, under the roll and above the lip; a dark line round
 * each part, a few strokes of ink, and the whole thrown as a deep indigo shadow to the lower left.
 *
 * The form is laid out in the reference's own measure (`REF`, about 1:1 with the fine grid): the screen asks for the
 * box its words and pictures need, the form is scaled to it and, where the box is longer or wider than the reference's,
 * only its straight middle stretches, so the roll, the spiral and the curl keep their shape. The words stay upright
 * (a tilted pixel font no longer reads), so the box is the largest upright box the slanted sheet holds.
 */

/** The scroll's skin, dark to light: olive in the deepest shade, then ochre and honey, cream, and a highlight near white. */
const SKIN = [0x2c2a14, 0x48401e, 0x6a5826, 0x8e7030, 0xae883a, 0xc6a046, 0xd8b458, 0xe6c870, 0xefd78e, 0xf4e4ae, 0xf8eecb, 0xfcf7e6, 0xfffdf4] as const;
/** The warm peach in the lower half of a rolled part, as the concept art lays it under the highlight. */
const PEACH = [0xe0b47c, 0xecc898] as const;
const LINE = 0x2a2210, SHADOW = 0x1c1850, HOLLOW = 0x22261a, RED = 0x9a2418;
/** The scroll's colours: place 0 is never painted, then the skin, its line, the shadow, the roll's hollow and the red ink. */
export const PARCHMENT_SCROLL_PALETTE: readonly number[] = [0x000000, ...SKIN, LINE, SHADOW, HOLLOW, RED, ...PEACH];
const SKIN0 = 1, LINE_AT = 1 + SKIN.length, SHADOW_AT = LINE_AT + 1, HOLLOW_AT = LINE_AT + 2, RED_AT = LINE_AT + 3, PEACH_AT = LINE_AT + 4;
/** Where the words are written the skin is never darker than this (0 umber, 1 cream): the ink must read on it (AX-0). */
const WORD_FLOOR = 0.62;

type P = readonly [number, number];

/** The reference's measure: the box the words go in, the bands that stretch, and how far the shadow falls. */
const REF = {
  box: { x: 76, y: 116, w: 146, h: 146 },
  stretchX: [110, 190] as const,
  stretchY: [150, 230] as const,
  frame: { x0: 2, y0: 24, x1: 276, y1: 378 },
  shadow: [-24, 15] as const,
} as const;

/** The roll: its axis from the open (left) end to the far end, its radius, the open end's face, the far end's face. */
/**
 * The roll: its axis from the open (left) end to the far end and its radius at each (it tapers to the right); the open
 * end's mouth, a long ellipse slanted from its lower left to its upper right, the outer turn of paper flaring round it;
 * the inner turn's edge inside the hollow; the far end's face.
 */
const ROLL = {
  a: [62, 93] as P, b: [226, 45] as P, r: [27, 15] as const,
  mouth: { c: [50, 92] as P, dir: [0.52, -0.854] as P, a: 34, b: 18 },
  hollow: { c: [66, 86] as P, a: 22, b: 12 },
  inner: { from: [50, 101] as P, to: [73, 84] as P, half: 3 },
  cap: { rx: 5 },
} as const;
const rollRadius = (along: number): number => ROLL.r[0] + (ROLL.r[1] - ROLL.r[0]) * Math.max(0, Math.min(1, along));

/** The sheet's outline (clockwise from under the roll's left end), its curl's two edges, and the strokes of ink. */
const SHEET: readonly P[] = [
  [66, 84], [222, 50], [224, 62], [232, 80], [240, 100], [246, 124], [249, 150], [249, 180], [246, 204], [240, 218],
  [236, 223], [229, 228], [233, 233], [229, 246], [226, 262], [240, 271], [254, 293], [200, 316], [150, 334], [110, 350], [80, 357],
  [66, 357], [56, 350], [51, 336], [50, 316], [54, 290], [60, 265], [64, 240], [63, 210], [60, 180], [58, 150], [62, 125], [66, 104],
];
const LIP_TOP: readonly P[] = [
  [90, 349], [100, 336], [108, 328], [112, 323], [117, 314], [121, 321], [126, 312], [131, 319], [137, 310], [142, 317],
  [150, 311], [180, 297], [210, 284], [240, 271], [267, 258],
];
const LIP_FOOT: readonly P[] = [[267, 258], [262, 276], [254, 293], [230, 303], [200, 316], [150, 334], [110, 350], [90, 356]];
const STROKES: readonly (readonly [P, P])[] = [
  [[50, 300], [61, 297]], [[50, 309], [59, 307]], [[247, 121], [237, 124]], [[247, 129], [240, 131]], [[238, 215], [231, 217]],
  [[258, 259], [246, 265]], [[257, 263], [247, 268]], [[62, 128], [71, 126]],
];
/** Ink strokes along the roll: where along it (0 open end, 1 far end) and how far down across it (0 top, 1 foot). */
const ROLL_STROKES: readonly (readonly [number, number, number])[] = [
  [0.5, 0.74, 0.2], [0.66, 0.9, 0.3], [0.78, 0.97, 0.14], [0.12, 0.3, 0.66], [0.2, 0.46, 0.76], [0.6, 0.8, 0.6], [0.86, 0.98, 0.46],
];

/** A smooth path through `points` (Catmull-Rom), about one point per reference pixel. */
function smooth(points: readonly P[], closed: boolean): P[] {
  const n = points.length, out: P[] = [];
  const at = (i: number): P => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])));
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(points[n - 1]!);
  return out;
}

/** The rows of a polygon filled on a grid `w` by `h` (cell centres), shifted by `dx(y)` across. */
function fill(poly: readonly P[], w: number, h: number, x0: number, y0: number, dx: (y: number) => number = () => 0): Uint8Array {
  const mask = new Uint8Array(w * h);
  for (let gy = 0; gy < h; gy++) {
    const y = gy + y0 + 0.5, cross: number[] = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
      if (yi > y !== yj > y) cross.push(((xj - xi) * (y - yi)) / (yj - yi) + xi - dx(y));
    }
    cross.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cross.length; k += 2) {
      for (let gx = Math.max(0, Math.ceil(cross[k]! - x0 - 0.5)); gx < w && gx + x0 + 0.5 < cross[k + 1]!; gx++) mask[gy * w + gx] = 1;
    }
  }
  return mask;
}

/** How far each cell of a `w` by `h` grid is from the nearest seed (a 3-4 chamfer, near enough to the true distance). */
function chamfer(seed: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h).map((_, i) => (seed[i] ? 0 : 1e9));
  const pass = (y: number, x: number, steps: readonly (readonly [number, number, number])[]) => {
    const i = y * w + x;
    for (const [sx, sy, c] of steps) {
      const nx = x + sx, ny = y + sy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) d[i] = Math.min(d[i]!, d[ny * w + nx]! + c);
    }
  };
  const fwd = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4], [1, -1, 1.4]] as const, back = [[1, 0, 1], [0, 1, 1], [1, 1, 1.4], [-1, 1, 1.4]] as const;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pass(y, x, fwd);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) pass(y, x, back);
  return d;
}

/** The cells a path runs through, on the grid. */
function trace(path: readonly P[], w: number, h: number, x0: number, y0: number): Uint8Array {
  const seed = new Uint8Array(w * h);
  for (let k = 1; k < path.length; k++) {
    const [ax, ay] = path[k - 1]!, [bx, by] = path[k]!, n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1;
    for (let q = 0; q <= n; q++) {
      const gx = Math.round(ax + ((bx - ax) * q) / n - x0 - 0.5), gy = Math.round(ay + ((by - ay) * q) / n - y0 - 0.5);
      if (gx >= 0 && gy >= 0 && gx < w && gy < h) seed[gy * w + gx] = 1;
    }
  }
  return seed;
}

/** The sheet and the curl laid out once on the reference's own grid: which cells they cover and how far each is from their edges. */
interface Fields { w: number; h: number; sheet: Uint8Array; lip: Uint8Array; edge: Float32Array; top: Float32Array; foot: Float32Array }
let fields: Fields | null = null;
function fieldsOf(): Fields {
  if (fields) return fields;
  const { x0, y0, x1, y1 } = REF.frame, w = x1 - x0 + 1, h = y1 - y0 + 1;
  const outline = smooth(SHEET, true), lipTop = smooth(LIP_TOP, false), lipFoot = smooth(LIP_FOOT, false);
  const sheet = fill(outline, w, h, x0, y0, (y) => (noise2(y / 9, 1, 911) - 0.5) * 1.6);
  const lip = fill([...lipTop, ...lipFoot.slice(1)], w, h, x0, y0);
  const rim = new Uint8Array(w * h).map((_, i) => (sheet[i] && (!sheet[i - 1] || !sheet[i + 1] || !sheet[i - w] || !sheet[i + w]) ? 1 : 0));
  fields = { w, h, sheet, lip, edge: chamfer(rim, w, h), top: chamfer(trace(lipTop, w, h, x0, y0), w, h), foot: chamfer(trace(lipFoot, w, h, x0, y0), w, h) };
  return fields;
}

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

/** What lies at a point of the scroll, back to front. */
const NONE = 0, SHEET_PART = 1, LIP = 2, ROLLED = 3, CAP = 4, FACE = 5, INNER = 6;

/** How a point of a part is painted: a place on the skin's run (0 olive shade, 1 near white), the peach (0 to 1), or the hollow. */
type Tone = { v: number } | { peach: number } | 'hollow';

/**
 * How the curl, the roll and its ends are painted at a point, from where it lies across the part (0 its top edge, 1 its
 * foot) and along it. Each is a rolled or bent sheet lit from the upper left: a near-white highlight, cream, the warm
 * peach under it, ochre and olive at its foot.
 */
function partTone(part: number, across: number, along: number): Tone {
  const t = across;
  if (part === LIP) {
    // the foot's strip, bent toward the eye and seen nearly edge on: a white rim along its top, cream, peach, ochre under
    if (t < 0.14) return { v: 1 };
    if (t < 0.45) return { v: 0.88 + 0.06 * Math.max(0, along - 0.6) };
    if (t < 0.8) return { peach: 0.5 + 0.5 * along };
    return { v: 0.55 };
  }
  if (part === ROLLED) {
    // a fat paper tube: its lit rim, a band of near white, cream, peach, ochre, olive at its foot
    if (t < 0.06) return { v: 0.72 };
    if (t < 0.32) return { v: 1 - (t - 0.06) * 0.3 - 0.06 * Math.max(0, 0.2 - along) * 5 };
    if (t < 0.64) return { v: 0.86 - 0.04 * Math.max(0, 0.2 - along) * 5 };
    if (t < 0.74) return { peach: 0.6 + 0.4 * along };
    if (t < 0.9) return { v: 0.48 };
    return { v: 0.28 };
  }
  if (part === CAP) return { v: 0.9 - Math.abs(across) * 0.25 };
  if (part === INNER) {
    // the inner turn's edge, seen in the hollow: a pale curled rim on its outer side, duller paper inside it
    // its lit top edge, then the paper turning down into the dark
    if (across < -0.34) return { v: 0.76 };
    return { v: across < 0.34 ? 0.46 : 0.3 };
  }
  // the open end: the dark hollow (across below 0, its distance from the hollow's middle), and round it the outer turn
  // of paper, olive where it turns into the hollow, tan, a white rim at its edge
  if (across <= 0) return -across > 0.75 && along > 0.3 ? { v: 0.14 } : 'hollow';
  if (across > 0.9) return { v: 0.96 };
  return { v: 0.2 + 0.34 * Math.max(0, (across - 0.3) / 0.6) };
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
const SCALE = { least: 0.6, most: 1 } as const;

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

/**
 * The scroll round a box of `width` by `height` fine pixels (what the screen writes on it). `rule`, if given, is the row
 * in the box (fine pixels from its top) of a red flourish drawn across it, under the pictures at its head. `room`, if
 * given, is the most fine rows the picture may reach over the box and under it: the roll and the curl shrink (never under
 * `SCALE.least`) so the scroll keeps to it.
 */
export function paintParchmentScroll(width: number, height: number, rule?: number, room?: ScrollRoom): ParchmentScroll {
  const { X, Y, ox, oy, size, box } = frameOf(width, height, room);
  const out = createBitmap(size.w, size.h);
  const part = new Uint8Array(out.width * out.height);
  const F = fieldsOf();
  const cell = (rx: number, ry: number) => {
    const gx = Math.floor(rx - REF.frame.x0), gy = Math.floor(ry - REF.frame.y0);
    return gx < 0 || gy < 0 || gx >= F.w || gy >= F.h ? -1 : gy * F.w + gx;
  };
  const [ax, ay] = ROLL.a, [bx, by] = ROLL.b, rl = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / rl, uy = (by - ay) / rl;
  const tilt = Math.atan2(uy, ux);

  // what is where, in the reference's measure: the roll, its two ends, the curl and the sheet
  const what = (rx: number, ry: number): { part: number; v: number; t: number } => {
    // the open end: where a point lies on the mouth's long and short axes (the short one points into the roll)
    const [mx, my] = ROLL.mouth.dir, dx = rx - ROLL.mouth.c[0], dy = ry - ROLL.mouth.c[1];
    const long = (dx * mx + dy * my) / ROLL.mouth.a, short = (dx * -my + dy * mx) / ROLL.mouth.b;
    const mouth = Math.hypot(long, short);
    if (mouth <= 1) {
      // the inner turn's edge: a ledge of paper across the hollow, from its lower left up to its right
      const [[px, py], [qx, qy]] = [ROLL.inner.from, ROLL.inner.to], len = Math.hypot(qx - px, qy - py);
      const il = ((rx - px) * (qx - px) + (ry - py) * (qy - py)) / (len * len), is = ((rx - px) * -(qy - py) + (ry - py) * (qx - px)) / len;
      const ledge = il >= 0 && il <= 1 && Math.abs(is) <= ROLL.inner.half;
      const hl = (rx - ROLL.hollow.c[0]) * mx + (ry - ROLL.hollow.c[1]) * my, hs = (rx - ROLL.hollow.c[0]) * -my + (ry - ROLL.hollow.c[1]) * mx;
      const hollow = Math.hypot(hl / ROLL.hollow.a, hs / ROLL.hollow.b);
      if (ledge && hollow <= 1) return { part: INNER, v: is / ROLL.inner.half, t: il };
      // the flap: the outer turn round the hollow, thick on its far side; `v` is how far in from the end's edge
      return { part: FACE, v: hollow <= 1 ? -hollow : mouth, t: short };
    }
    const along = ((rx - ax) * ux + (ry - ay) * uy) / rl, across = (rx - ax) * -uy + (ry - ay) * ux;
    const r0 = rollRadius(1), cu = (along - 1) * rl / ROLL.cap.rx;
    if (Math.hypot(cu, across / r0) <= 1 && along > 1 - ROLL.cap.rx / rl) return { part: CAP, v: across / r0, t: cu };
    const rr = rollRadius(along);
    if (along >= -0.06 && along <= 1 && Math.abs(across) <= rr) return { part: ROLLED, v: (across + rr) / (2 * rr), t: Math.max(0, along) };
    const c = cell(rx, ry);
    if (c < 0) return { part: NONE, v: 0, t: 0 };
    if (F.lip[c]) {
      const dt = F.top[c]!, df = F.foot[c]!;
      return { part: LIP, v: dt / (dt + df + 1e-6), t: (rx - 90) / 178 };
    }
    if (F.sheet[c]) return { part: SHEET_PART, v: 0, t: 0 };
    return { part: NONE, v: 0, t: 0 };
  };

  // how light the sheet is at a point (0 umber, 1 cream): pale where it bellies, darker under the roll, at its sides and above the curl
  const sheetLight = (rx: number, ry: number): number => {
    const along = ((rx - ax) * ux + (ry - ay) * uy) / rl, across = (rx - ax) * -uy + (ry - ay) * ux;
    const underRoll = Math.max(0, across - rollRadius(along)) * (along > -0.1 && along < 1.05 ? 1 : 3);
    const c = Math.max(0, cell(rx, ry)), dLip = F.top[c]!, dEdge = F.edge[c]!;
    const leftSide = Math.max(0, 1 - (rx - 50) / 60), rightSide = Math.max(0, 1 - (250 - rx) / 40);
    let v = 0.76;
    // the roll's shadow on the sheet, the sheet bending into the curl, its edges, its left side turned from the light
    v -= 0.5 * Math.exp(-underRoll / 8);
    v -= 0.62 * Math.exp(-dLip / 16) * (0.6 + 0.6 * Math.max(0, 1 - (rx - 90) / 120));
    v -= 0.26 * Math.exp(-dEdge / 5);
    v -= 0.3 * leftSide * leftSide - 0.06 * rightSide;
    v -= 0.16 * Math.max(0, (ry - 270) / 80) * Math.max(0, 1 - (rx - 50) / 110);
    // the sheet waves across: a pale swell left of its middle, a shallow trough right of it, pale again at its right edge
    v += 0.1 * Math.cos(((rx - 120) / 150) * 2 * Math.PI) * Math.min(1, (ry - 90) / 60);
    v += 0.1 * Math.exp(-(((rx - 115) / 50) ** 2 + ((ry - 185) / 70) ** 2));
    v += (noise2(rx / 14, ry / 6, 912) - 0.5) * 0.08;
    return v;
  };

  const skin = (v: number, x: number, y: number) => {
    const at = Math.max(0, Math.min(1, v)) * (SKIN.length - 1), low = Math.floor(at);
    return SKIN0 + Math.min(SKIN.length - 1, at - low > bayer(x, y) ? low + 1 : low);
  };
  const inBox = (x: number, y: number) => x >= box.x - 3 && x < box.x + box.w + 3 && y >= box.y - 3 && y < box.y + box.h + 3;

  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const rx = X.from(x + ox + 0.5), ry = Y.from(y + oy + 0.5), i = y * out.width + x;
    const w = what(rx, ry);
    part[i] = w.part;
    let v: number;
    switch (w.part) {
      case NONE:
        if (what(rx - REF.shadow[0], ry - REF.shadow[1]).part !== NONE) out.pixels[i] = SHADOW_AT;
        continue;
      case SHEET_PART: v = sheetLight(rx, ry); if (inBox(x, y)) v = Math.max(v, WORD_FLOOR + (v - WORD_FLOOR) * 0.3); break;
      default: {
        const tone = partTone(w.part, w.v, w.t);
        if (tone === 'hollow') { out.pixels[i] = HOLLOW_AT; continue; }
        if ('peach' in tone) { out.pixels[i] = PEACH_AT + (tone.peach > bayer(x, y) ? 1 : 0); continue; }
        v = tone.v;
      }
    }
    out.pixels[i] = skin(v, x, y);
  }

  // a dark line round the scroll and between its parts (on the nearer part), the strokes of ink, the flourish
  const front = (p: number) => (p === INNER ? 6 : p === FACE ? 5 : p === CAP ? 4 : p === ROLLED ? 3 : p === LIP ? 2 : p === SHEET_PART ? 1 : 0);
  const lines: number[] = [];
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const p = part[y * out.width + x]!;
    if (p === NONE) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      const q = nx < 0 || ny < 0 || nx >= out.width || ny >= out.height ? NONE : part[ny * out.width + nx]!;
      // the open end's outer turn and the roll are one sheet of paper: no line between them
      const sameSheet = (p === FACE && q === ROLLED) || (p === ROLLED && q === FACE);
      if (q !== p && !sameSheet && front(p) > front(q)) { lines.push(y * out.width + x); break; }
    }
  }
  for (const i of lines) out.pixels[i] = LINE_AT;
  const put = (x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < out.width && y < out.height && part[y * out.width + x] !== NONE) out.pixels[y * out.width + x] = c; };
  const stroke = (p: P, q: P) => {
    const x0 = X.to(p[0]) - ox, y0 = Y.to(p[1]) - oy, x1 = X.to(q[0]) - ox, y1 = Y.to(q[1]) - oy;
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    for (let k = 0; k <= n; k++) put(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), LINE_AT);
  };
  for (const [p, q] of STROKES) stroke(p, q);
  for (const [t0, t1, across] of ROLL_STROKES) {
    const off = (across * 2 - 1) * rollRadius((t0 + t1) / 2);
    stroke([ax + ux * rl * t0 - uy * off, ay + uy * rl * t0 + ux * off], [ax + ux * rl * t1 - uy * off, ay + uy * rl * t1 + ux * off]);
  }
  if (rule !== undefined) {
    const y = box.y + rule, half = Math.floor(box.w / 2) - 4, cx = box.x + Math.floor(box.w / 2);
    for (let k = -half; k <= half; k++) {
      const t = k / half, wave = Math.round(Math.sin(t * Math.PI * 1.5) * 1.6);
      put(cx + k, y + wave, RED_AT);
      if (Math.abs(t) < 0.55) put(cx + k, y + wave + 1, RED_AT);
    }
  }
  return { picture: out, palette: PARCHMENT_SCROLL_PALETTE, box };
}
