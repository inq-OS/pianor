import type { Bitmap } from '../pixel/bitmap';

/**
 * The game's name, drawn by hand rather than set in the lettering (d321): bold capitals cut from thick gilded plate and
 * chiselled to a ridge along the middle of every stroke, broad strokes against thin ones as a sign writer's flat brush
 * leaves them, their ends drawn out to spikes. The P is a fat treble clef (its bowl the P's, its loop round the stem, its
 * tail a scroll under the line) and stands taller than the rest; the others stand plain and upright with room between them.
 * Under the word runs a flourish of scrollwork in the same gold, two sweeping arms that throw off scrolls and leaves from a
 * red stone in the middle, clear of every letter. Painted like the game's pixel art: a dark outline, hard flat bands of
 * gold lit from the upper left, the plate's thickness in dark brown to the lower right, no reflection.
 * Units: capitals 10 tall, the baseline at 0, y up; the flourish is drawn in the same units round its own middle.
 */

type Pt = readonly [x: number, y: number];
/** A point of a brush stroke, with the stroke's half width there. */
type Knot = readonly [x: number, y: number, half: number];
/** A piece of the picture: filled outlines and brush strokes that flow into one another with no line between; `red` is the stone's, `thin` is cut from thinner plate. */
interface Piece { plates?: readonly (readonly Pt[])[]; strokes?: readonly (readonly Knot[])[]; red?: boolean; thin?: boolean }

const PI = Math.PI;

/** A smooth line through `points`, ten steps between each two (Catmull-Rom; any numbers after x and y are carried along). */
function through<T extends readonly number[]>(points: readonly T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    for (let k = 0; k < 10; k++) {
      const t = k / 10;
      out.push(p1.map((v, n) => 0.5 * (2 * v + (p2[n]! - p0[n]!) * t + (2 * p0[n]! - 5 * v + 4 * p2[n]! - p3[n]!) * t * t + (3 * v - p0[n]! - 3 * p2[n]! + p3[n]!) * t * t * t)) as unknown as T);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

/** Points of a scroll that leaves a stroke at (x, y): it turns by `sweep` radians (positive against the clock) round a centre `r` away, opposite the direction `from`, winding in to `eye` of its size. */
function scroll(x: number, y: number, r: number, from: number, sweep: number, eye = 0.28): Pt[] {
  const cx = x - r * Math.cos(from), cy = y - r * Math.sin(from), n = Math.ceil(Math.abs(sweep) * 4);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = from + sweep * t, at = r * (1 - (1 - eye) * t ** 0.85);
    return [cx + at * Math.cos(a), cy + at * Math.sin(a)] as const;
  });
}

/**
 * A stroke of a flat brush held at `NIB` along `points`: broad where it runs across the brush, thin where it runs along it,
 * `full` its half width at the broadest; its ends run out thin over `out` of its length (first and last).
 */
const NIB = (32 * PI) / 180, THIN = 0.36;
function brush(points: readonly Pt[], full: number, out: readonly [number, number] = [0, 0], tip = 0.24): Knot[] {
  const line = through(points), lens = [0];
  for (let i = 1; i < line.length; i++) lens.push(lens[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const total = lens.at(-1)!;
  return line.map(([x, y], i) => {
    const a = line[Math.max(0, i - 2)]!, b = line[Math.min(line.length - 1, i + 2)]!;
    const across = Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) - NIB)), s = lens[i]! / total;
    const ease = (u: number) => tip + (1 - tip) * Math.min(1, Math.max(0, u)) ** 0.8;
    return [x, y, full * (THIN + (1 - THIN) * across) * Math.min(out[0] ? ease(s / out[0]) : 1, out[1] ? ease((1 - s) / out[1]) : 1)] as const;
  });
}

/** A quarter-curve from `a` to `b` bent toward `c`. */
const bend = (a: Pt, c: Pt, b: Pt): Pt[] => Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]] as const;
});

/** A cut stem from `a` to `b`, `w` wide at its waist, its sides hollow and each end flared to two spikes: how far each reaches from the middle, the left one (as one walks from `a` to `b`) first. */
function stem(a: Pt, b: Pt, w: number, atA: readonly [number, number], atB: readonly [number, number]): Pt[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), d: Pt = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const at = (along: number, left: number): Pt => [a[0] + d[0] * along - d[1] * left, a[1] + d[1] * along + d[0] * left];
  const h = w / 2, flare = Math.min(2.6, len * 0.36);
  return [
    ...bend(at(0, atA[0]), at(0.7, h), at(flare, h)), ...bend(at(len - flare, h), at(len - 0.7, h), at(len, atB[0])),
    ...bend(at(len, atB[0]), at(len - 0.55, 0), at(len, -atB[1])),
    ...bend(at(len, -atB[1]), at(len - 0.7, -h), at(len - flare, -h)), ...bend(at(flare, -h), at(0.7, -h), at(0, -atA[1])),
    ...bend(at(0, -atA[1]), at(0.55, 0), at(0, atA[0])),
  ];
}

/** The clef P, taller than the other capitals: its stem rolls over at the head and runs down under the line into the clef's tail; its bowl turns back across the stem into the clef's spiral round the stem's foot. */
const CLEF: readonly Piece[] = [
  { strokes: [brush([...scroll(4.6, 10.6, 1.9, 0, 1.5 * PI).reverse(), [4.9, 6.5], [4.7, 1.5], [4.2, -1.9], ...scroll(4.1, -2.4, 2, 0, -1.45 * PI).slice(1)], 1.15, [0.14, 0.16])] },
  { strokes: [brush([[3.2, 12.4], [6.4, 13.2], [10, 12.6], [11.9, 10], [10.8, 7.4], [7.6, 6.2], [4.2, 6.2], [1.3, 5], [0.2, 2.6], [1.2, 0.2], [4.3, -0.7], [7.4, 0.2], [8.5, 2.5], ...scroll(8.4, 2.8, 1.9, 0, 1.25 * PI).slice(1)], 1.3, [0.1, 0.12])] },
];

/** The other capitals, plain and upright. */
const LETTERS: readonly Piece[] = [
  // I
  { plates: [stem([2, 0], [2, 10], 2.5, [1.9, 2.1], [2.2, 1.8])] },
  // A: a thin leg and a broad one that runs on over the apex to a spike, a bar bent under it
  { plates: [stem([1.3, 0], [5.1, 9.6], 1.25, [1.9, 1.5], [0.7, 0.2]), stem([9, 0], [4.6, 10.7], 2.6, [1.7, 2.1], [0.3, 1.7])], strokes: [through([[2.2, 3.5, 0.5], [4.8, 3.05, 0.72], [7.6, 3.6, 0.5]])] },
  // N: two thin stems and the broad stroke between them, its head spiked to the left, its foot cut to a point on the line
  { plates: [stem([1.7, 0], [1.7, 9.6], 1.25, [1.6, 1.6], [0.9, 0.6]), stem([1, 10.3], [8.4, -0.3], 2.7, [1.5, 1.7], [0.5, 0.35]), stem([8.6, 0.2], [8.6, 10], 1.25, [0.4, 0.4], [1.7, 1.7])] },
  // O: broad at the sides, thin where the brush turns over
  { strokes: [through([[4.9, 10, 0.62], [2, 8.7, 1.22], [0.9, 5, 1.5], [2.2, 1.4, 1.2], [5.1, 0, 0.62], [8.1, 1.3, 1.22], [9.2, 5, 1.5], [7.9, 8.6, 1.2], [4.9, 10, 0.62], [4.4, 9.9, 0.7]] as Knot[])] },
  // R: the bowl, and a leg kicked out into a long curl on the line
  { plates: [stem([2, 0], [2, 10], 2.5, [1.9, 1.7], [2.2, 1])], strokes: [
    through([[2, 9.5, 0.55], [5.2, 9.8, 0.8], [7.6, 8.7, 1.25], [7.7, 6.6, 1.2], [5.8, 5.3, 0.65], [2.4, 5, 0.42]] as Knot[]),
    through([[4.4, 5.3, 0.5], [6, 3.6, 1.2], [7.7, 1.4, 1.35], [9.6, 0.2, 0.9], [11.4, 0.4, 0.5], [12.4, 1.7, 0.14]] as Knot[]),
  ] },
];

/** The clear space between two letters. */
const GAP = 1.15;

/** A tendril of the flourish: `lead` and then the scroll it winds into, `full` its half width where it is broadest, running out to a thin eye. */
const tendril = (lead: readonly Knot[], wind: readonly Pt[], full: number): Knot[] => through([...lead, ...wind.slice(1).map(([x, y], i): Knot => [x, y, full * (1 - 0.72 * ((i + 1) / wind.length) ** 1.2)])]);

/** One arm of the flourish, to the right of its middle: a long arm that swells, sinks and rolls over into its great open scroll, a scroll thrown off under it and one over it, leaves where they part, and a whip at its end. */
const ARM: readonly Piece[] = [
  { thin: true, strokes: [
    // the scroll under the arm
    tendril([[4, 0.4, 0.15], [6.4, -1.3, 0.42], [9.2, -2.9, 0.55]], scroll(11.2, -3.1, 1.75, -0.5 * PI, 1.75 * PI, 0.2), 0.52),
    // the scroll over it, springing back from the great one
    tendril([[24.4, -0.6, 0.15], [22.4, 1.2, 0.4], [20, 2.1, 0.5]], scroll(17.9, 2.15, 1.55, 0.5 * PI, 1.75 * PI, 0.2), 0.48),
  ] },
  { thin: true, strokes: [
    // the arm and its great scroll
    tendril([[1.4, 0, 0.22], [4.5, 0.75, 0.6], [9, 0.95, 0.95], [13.6, -0.25, 1.05], [18, -1.55, 0.9], [21.6, -1.5, 0.72]], scroll(24.3, 0.55, 3, 0.68 * PI, -2.15 * PI, 0.17), 0.66),
    // leaves
    through([[13, -0.7, 0.1], [15.4, -2.7, 0.62], [19.4, -3.7, 0.06]] as Knot[]),
    through([[10.6, 0.9, 0.1], [12.6, 1.75, 0.5], [15, 1.7, 0.06]] as Knot[]),
    // the whip
    through([[20.4, -1.6, 0.1], [22.4, -3.7, 0.5], [26, -5, 0.56], [29.8, -4, 0.42], [31.7, -1.7, 0.24], [31, -0.2, 0.1]] as Knot[]),
  ] },
];
/** The flourish's middle: a red stone cut to four points in a gold setting, a bead at either side. */
const JEWEL: readonly Piece[] = [
  { thin: true, plates: [[[0, 2.3], [0.8, 0.95], [2.6, 0], [0.8, -0.95], [0, -2.3], [-0.8, -0.95], [-2.6, 0], [-0.8, 0.95]]] },
  { thin: true, plates: [[[0, 1.4], [1.4, 0], [0, -1.4], [-1.4, 0]]], red: true },
];

const moved = (piece: Piece, dx: number, dy: number, flip = 1): Piece => ({
  ...piece,
  plates: (piece.plates ?? []).map((plate) => plate.map(([x, y]) => [dx + flip * x, dy + y] as const)),
  strokes: (piece.strokes ?? []).map((stroke) => stroke.map(([x, y, half]) => [dx + flip * x, dy + y, half] as const)),
});
/** The box pieces lie in, in units. */
const extent = (pieces: readonly Piece[]): { left: number; right: number; low: number; high: number } => {
  const spots = pieces.flatMap((p) => [...(p.plates ?? []).flat().map(([x, y]) => [x, y, 0] as const), ...(p.strokes ?? []).flat()]);
  const xs = spots.flatMap(([x, , half]) => [x - half, x + half]), ys = spots.flatMap(([, y, half]) => [y - half, y + half]);
  return { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) };
};

/** The name's pieces in the order they are laid, each over the one before: the letters, then the flourish under them. */
export function gameTitlePieces(): { letters: readonly Piece[]; flourish: readonly Piece[] } {
  const letters: Piece[] = [...CLEF];
  let right = extent([CLEF[1]!]).right;
  LETTERS.forEach((letter) => {
    const own = extent([letter]);
    letters.push(moved(letter, right + GAP - own.left, 0));
    right += GAP + own.right - own.left;
  });
  // it hangs in the middle under the letters after the clef, whose tail comes down at its left end
  const mid = [38.7, -4.4] as const;
  return { letters, flourish: [...ARM.map((p) => moved(p, ...mid, -1)), ...ARM.map((p) => moved(p, ...mid)), ...JEWEL.map((p) => moved(p, ...mid))] };
}

/** The gold from its outline to its brightest face, the plate's thickness, the stone. */
const GOLD = [0x241206, 0x7a4616, 0xb06f1e, 0xd99c32, 0xf2c95a, 0xfdeeb0] as const, SIDE = [0x3c1c0a, 0x55290e] as const, RED = [0x5c0a16, 0x9c1420, 0xd83028, 0xff8a5c] as const;
export const GAME_TITLE_PALETTE: readonly number[] = [0x000000, ...GOLD, ...SIDE, ...RED];
const PLACE = { outline: 1, gold: 2, side: 1 + GOLD.length, red: 1 + GOLD.length + SIDE.length } as const;
const SHADOW = 0x10142c;
export const GAME_TITLE_SHADOW = { palette: [0x000000, SHADOW] as readonly number[], alpha: 120 / 255 } as const;

/** Sub-pixels to a fine pixel, across, that a piece's form is measured in. */
const SUB = 4;
/** How many fine pixels thick the plate is, and how far beyond it its shadow falls. */
const THICK = { letters: 3, thin: 1 } as const, CAST = 3;

/** A piece's form: for each sub-pixel, how far it lies inside (0 outside), in sub-pixels. */
function formOf(piece: Piece, w: number, h: number, place: (x: number, y: number) => Pt, unit: number): Float32Array {
  const inside = new Uint8Array(w * h);
  for (const plate of piece.plates ?? []) {
    const at = plate.map(([x, y]) => place(x, y));
    for (let y = Math.max(0, Math.floor(Math.min(...at.map((p) => p[1])))); y < Math.min(h, Math.max(...at.map((p) => p[1]))); y++) {
      // the plate's crossings of this row, by the way they go, so an outline that overlaps itself stays filled
      const cross: { x: number; way: number }[] = [];
      at.forEach(([x0, y0], i) => {
        const [x1, y1] = at[(i + 1) % at.length]!, c = y + 0.5;
        if (y0 <= c !== y1 <= c) cross.push({ x: x0 + ((c - y0) / (y1 - y0)) * (x1 - x0), way: y1 > y0 ? 1 : -1 });
      });
      cross.sort((a, b) => a.x - b.x);
      let turn = 0;
      cross.forEach(({ x, way }, i) => {
        turn += way;
        if (turn !== 0 && cross[i + 1]) for (let sx = Math.max(0, Math.round(x)); sx < Math.min(w, Math.round(cross[i + 1]!.x)); sx++) inside[y * w + sx] = 1;
      });
    }
  }
  const dab = (cx: number, cy: number, r: number) => {
    for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(w - 1, cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) inside[y * w + x] = 1;
  };
  for (const stroke of piece.strokes ?? []) for (let i = 0; i < stroke.length - 1; i++) {
    const [ax, ay, ar] = stroke[i]!, [bx, by, br] = stroke[i + 1]!, a = place(ax, ay), b = place(bx, by), steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    for (let k = 0; k <= steps; k++) { const t = k / steps; dab(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (ar + (br - ar) * t) * unit * SUB); }
  }
  // how far in: two sweeps that carry the nearest outside place along
  const deep = new Float32Array(w * h), nx = new Int32Array(w * h), ny = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) { deep[i] = inside[i] ? 1e6 : 0; nx[i] = i % w; ny[i] = Math.floor(i / w); }
  const sweep = (from: number, step: number, around: readonly number[]) => {
    for (let i = from; i >= 0 && i < w * h; i += step) {
      if (!deep[i]) continue;
      const x = i % w, y = Math.floor(i / w);
      for (const o of around) {
        const n = i + o;
        if (n < 0 || n >= w * h || deep[n]! >= 1e6) continue;
        const d = Math.hypot(x - nx[n]!, y - ny[n]!);
        if (d < deep[i]!) { deep[i] = d; nx[i] = nx[n]!; ny[i] = ny[n]!; }
      }
    }
  };
  for (let turn = 0; turn < 2; turn++) { sweep(0, 1, [-1, -w - 1, -w, -w + 1]); sweep(w * h - 1, -1, [1, w + 1, w, w - 1]); }
  return deep;
}

/** The game's name as the game lays it over a picture: its gold (places of `GAME_TITLE_PALETTE`), its shadow alone (place 1 where it falls, laid as `GAME_TITLE_SHADOW` says), and where its line starts. */
export interface GameTitle { picture: Bitmap; shadow: Bitmap; origin: { x: number; y: number } }

/** Light from the upper left (x right, y down). */
const LIGHT = [-0.55, -0.835] as const;

/** One piece on the fine grid: the band (0 the darkest to 4) of each pixel it covers, -1 elsewhere. */
function carve(piece: Piece, w: number, h: number, origin: Pt, unit: number): Int8Array {
  // only the box the piece lies in is measured
  const box = extent([piece]), left = Math.max(0, Math.floor(origin[0] + box.left * unit) - 1), top = Math.max(0, Math.floor(origin[1] - box.high * unit) - 1);
  const pw = Math.min(w, Math.ceil(origin[0] + box.right * unit) + 2) - left, ph = Math.min(h, Math.ceil(origin[1] - box.low * unit) + 2) - top;
  const sw = pw * SUB, sh = ph * SUB, deep = formOf(piece, sw, sh, (x, y) => [(origin[0] - left + x * unit) * SUB, (origin[1] - top - y * unit) * SUB], unit);
  const out = new Int8Array(w * h).fill(-1), at = (x: number, y: number) => deep[Math.max(0, Math.min(sh - 1, y)) * sw + Math.max(0, Math.min(sw - 1, x))]!;
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    let filled = 0;
    for (let sy = 0; sy < SUB; sy++) for (let sx = 0; sx < SUB; sx++) if (at(x * SUB + sx, y * SUB + sy) > 0) filled++;
    if (filled < (SUB * SUB) / 2) continue;
    // the chiselled face slopes from the ridge to the nearest edge: the way it faces is the way out
    const cx = x * SUB + SUB / 2, cy = y * SUB + SUB / 2, s = SUB;
    const gx = at(cx - s, cy) - at(cx + s, cy), gy = at(cx, cy - s) - at(cx, cy + s), g = Math.hypot(gx, gy);
    if (g < s * 0.7) { out[(top + y) * w + left + x] = 4; continue; } // the ridge itself
    const lit = (gx * LIGHT[0] + gy * LIGHT[1]) / g;
    out[(top + y) * w + left + x] = lit > 0.8 ? 4 : lit > 0.2 ? 3 : lit > -0.35 ? 2 : lit > -0.8 ? 1 : 0;
  }
  return out;
}

const painted = new Map<number, GameTitle>();
/** The game's name, its capitals `capital` fine pixels tall (the clef stands taller): painted once, for the menu is drawn anew at every change. */
export function paintGameTitle(capital: number): GameTitle {
  const known = painted.get(capital) ?? forge(capital);
  painted.set(capital, known);
  return known;
}

function forge(capital: number): GameTitle {
  const unit = capital / 10, { letters, flourish } = gameTitlePieces(), pieces = [...letters, ...flourish];
  const { left, right, low, high } = extent(pieces);
  const origin: Pt = [Math.ceil(-left * unit) + 1, Math.ceil(high * unit) + 1];
  const width = Math.ceil(origin[0] + right * unit) + 2 + THICK.letters + CAST, height = Math.ceil(origin[1] - low * unit) + 2 + THICK.letters + CAST;
  const pixels = new Uint8Array(width * height), solid = new Uint8Array(width * height);
  for (const piece of pieces) {
    const bands = carve(piece, width, height, origin, unit);
    // a dark line round the piece, over what lies under it
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (bands[i]! < 0 && [i - 1, i + 1, i - width, i + width].some((n) => bands[n]! >= 0) && !(piece.red && !pixels[i])) { pixels[i] = PLACE.outline; solid[i] = piece.thin ? THICK.thin : THICK.letters; }
    }
    bands.forEach((band, i) => { if (band >= 0) { pixels[i] = piece.red ? PLACE.red + Math.min(3, band) : PLACE.gold + band; solid[i] = piece.thin ? THICK.thin : THICK.letters; } });
  }
  // the plate's thickness, down and to the right, its last row dark; and the shadow beyond it
  const shadow = new Uint8Array(width * height);
  // how thick the plate is whose place `k` up and to the left this is; 0 where there is none
  const behind = (x: number, y: number, k: number) => (x >= k && y >= k ? solid[(y - k) * width + x - k]! : 0);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    if (solid[i]) continue;
    for (let k = 1; k <= THICK.letters && !pixels[i]; k++) { const thick = behind(x, y, k); if (thick >= k) pixels[i] = k === thick ? PLACE.outline : PLACE.side + (k === 1 ? 1 : 0); }
    if (!pixels[i] && [THICK.letters, THICK.thin].some((thick) => behind(x, y, thick + CAST) === thick)) shadow[i] = 1;
  }
  return { picture: { width, height, pixels }, shadow: { width, height, pixels: shadow }, origin: { x: origin[0], y: origin[1] } };
}
