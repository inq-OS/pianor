import { hasLetteringGlyph, letteringGlyph, SPACE, X_HEIGHT, type Hand, type Pt, type Stroke } from './glyphs';

/**
 * The display lettering (d321): our own letters, written by a broad pen at the screen's full resolution and painted
 * with depth, smooth rather than pixel, for the few places that carry a name or a title (the main menu's player names
 * on the scroll, titles and page numbers on books, menus and parchment). Pure TypeScript: no Phaser, no DOM, no font
 * of the computer (d288), so the same letters come out on every machine.
 *
 * Two sets of one lettering, both broad-pen hands in the manner of the 1991 game's hand lettering:
 * - `front`, the page seen face on: a round upright uncial, as on the 1991 game's drawer labels, for book titles;
 * - `angled`, names written on the shared scroll: a spiky italic, as on its island scrolls, the line rising
 *   `SETS.angled.turn` degrees with the scroll's lines (`PARCHMENT_SCROLL_TURN`, measured on the painted sheet), the
 *   letters leaning `SETS.angled.lean` on it and spread `SETS.angled.tracking` apart.
 */

export type LetteringSet = 'front' | 'angled';

/** A flat pen: a nib `width` units wide and `thickness` thick, held at `angle` degrees from the line. */
export interface Pen {
  readonly width: number;
  readonly thickness: number;
  readonly angle: number;
  /** How far, in units, a free end of a stroke takes to swell from a point to the pen's full width. */
  readonly taper: number;
  /** A round rod instead of a flat nib: as wide every way (forged work), `angle` and `thickness` unused. */
  readonly round?: boolean;
  /** How thin a tapered end ends, as a share of the full width: a point by default, a blunt scroll end for forged rod. */
  readonly tip?: number;
}

/**
 * Each set's hand and pen, its lean, how many degrees its line rises, how much the hand lets each letter wander off the
 * line, and the room added after each letter (`tracking`, in units: `X_HEIGHT` is 5), so names spread on a line with room.
 */
export const SETS: Readonly<Record<LetteringSet, { hand: Hand; pen: Pen; lean: number; turn: number; wander: number; tracking: number }>> = {
  front: { hand: 'uncial', pen: { width: 1.45, thickness: 0.16, angle: 22, taper: 0.7 }, lean: 0, turn: 0, wander: 0.25, tracking: 0 },
  angled: { hand: 'italic', pen: { width: 1.55, thickness: 0.16, angle: 32, taper: 1.1 }, lean: 28, turn: 8, wander: 0.6, tracking: 2 },
};

/**
 * The colours a word is painted in, as the 1991 game's lettering is: a dark cast shadow beside each stroke (down and
 * to the left), a thin dark edge, the body with a crayon's grain, its shaded side (the shadow's side) and a light
 * streak on the side the light comes from.
 */
export interface Ink {
  readonly shadow: number | null;
  readonly edge: number | null;
  readonly body: number;
  readonly shade: number;
  readonly light: number;
}

export const INKS = {
  /** The scroll's orange-red letters standing off the parchment on a black shadow. */
  scroll: { shadow: 0x1e0a08, edge: 0x3a0d08, body: 0xd8401c, shade: 0x8c1c10, light: 0xff8a4e },
  /** A label's or a book's black ink, soaked into the paper: no shadow. */
  book: { shadow: null, edge: null, body: 0x24160e, shade: 0x0e0806, light: 0x4a3324 },
} as const satisfies Record<string, Ink>;

export interface LetteringOptions {
  readonly set: LetteringSet;
  /** The small letters' height in screen pixels. */
  readonly xHeight: number;
  readonly ink: Ink;
  /** Capitals throughout, the first letter of each word full height and the rest smaller (`SMALL_CAPS`). */
  readonly caps?: boolean;
}

export interface LetteringPicture {
  readonly width: number;
  readonly height: number;
  /** RGBA, not premultiplied. */
  readonly rgba: Uint8ClampedArray;
  /** Where the line starts (the first letter's origin on the baseline), in pixels of the picture. */
  readonly origin: { readonly x: number; readonly y: number };
  /** The line's end on the baseline, in pixels: the pen's place after the last letter. */
  readonly end: { readonly x: number; readonly y: number };
}

/** Supersampling per pixel side when the coverage is worked out. */
const SS = 4;

/** True when every character of `text` has a glyph in the lettering. */
export function canLetter(text: string): boolean {
  return [...text].every(hasLetteringGlyph);
}

/** In capitals, how tall the letters after a word's first stand, as a share of a capital: a little over the small letters. */
export const SMALL_CAPS = 0.72;

/** The characters `text` is written with and the size of each: every one full size, or in capitals (a word's first
 * letter full height, the rest `SMALL_CAPS`). */
export function sized(text: string, caps: boolean): { ch: string; size: number }[] {
  if (!caps) return [...text].map((ch) => ({ ch, size: 1 }));
  let first = true;
  return [...text.toUpperCase()].map((ch) => {
    const letter = /\p{L}/u.test(ch);
    const size = letter && !first ? SMALL_CAPS : 1;
    if (letter) first = false;
    else if (/[\s\-/]/u.test(ch)) first = true;
    return { ch, size };
  });
}

/** How far the pen moves for `text` in `set`, in units (multiply by `xHeight / X_HEIGHT` for pixels on the line). */
export function letteringAdvance(text: string, set: LetteringSet = 'angled', caps = false): number {
  const { tracking } = SETS[set];
  let x = 0;
  for (const { ch, size } of sized(text, caps)) x += size * (ch === ' ' ? SPACE : (letteringGlyph(ch, SETS[set].hand)?.advance ?? SPACE)) + tracking;
  return x;
}

/** The strokes of `text` in `set`, placed along the line. */
export function letteringStrokes(text: string, set: LetteringSet, caps = false): Stroke[] {
  const { hand, wander, tracking } = SETS[set];
  const out: Stroke[] = [];
  let x = 0,
    i = 0;
  for (const { ch, size } of sized(text, caps)) {
    const glyph = letteringGlyph(ch, hand);
    // a hand never writes two letters alike: each letter rides a little up or down and grows or shrinks a little
    const dy = (hash(i * 7919 + ch.charCodeAt(0)) - 0.5) * wander,
      k = size * (1 + (hash(i * 131 + 17) - 0.5) * wander * 0.17);
    i++;
    if (glyph) for (const s of glyph.strokes) out.push({ ...s, pts: s.pts.map(([px, py]) => [px * k + x, py * k + dy] as Pt) });
    x += size * (ch === ' ' ? SPACE : (glyph?.advance ?? SPACE)) + tracking;
  }
  return out;
}

/** The set's turn from the letters' own frame (units, y up) to the line on the screen. */
export function setTransform(lean: number, turn: number): (p: Pt) => Pt {
  const t = Math.tan((lean * Math.PI) / 180);
  const c = Math.cos((turn * Math.PI) / 180),
    s = Math.sin((turn * Math.PI) / 180);
  return ([x, y]) => {
    const sx = x + t * y;
    return [sx * c - y * s, sx * s + y * c];
  };
}

/** The coverage of `text` (0 to 1 per pixel), with where its line starts and ends, before it is painted. */
export function letteringCoverage(text: string, opts: Pick<LetteringOptions, 'set' | 'xHeight' | 'caps'>, margin = 0): Coverage {
  const set = SETS[opts.set];
  return strokeCoverage(letteringStrokes(text, opts.set, opts.caps), {
    unit: opts.xHeight / X_HEIGHT,
    pen: set.pen,
    turn: setTransform(set.lean, set.turn),
    endUnits: [letteringAdvance(text, opts.set, opts.caps), 0],
    margin,
  });
}

/** `text` in the display lettering, painted, as an RGBA picture with a clear background. */
export function renderLettering(text: string, opts: LetteringOptions): LetteringPicture {
  const set = SETS[opts.set];
  return paintStrokes(letteringStrokes(text, opts.set, opts.caps), {
    unit: opts.xHeight / X_HEIGHT,
    pen: set.pen,
    turn: setTransform(set.lean, set.turn),
    endUnits: [letteringAdvance(text, opts.set, opts.caps), 0],
    ink: opts.ink,
  });
}

export interface Coverage {
  readonly width: number;
  readonly height: number;
  readonly coverage: Float32Array;
  readonly origin: { readonly x: number; readonly y: number };
  readonly end: { readonly x: number; readonly y: number };
}

export interface StrokeLayout {
  /** Screen pixels per unit. */
  readonly unit: number;
  readonly pen: Pen;
  /** From the strokes' frame (units, y up) to the screen's frame (units, y up). */
  readonly turn: (p: Pt) => Pt;
  /** Where the line ends, in the strokes' frame. */
  readonly endUnits: Pt;
  readonly margin?: number;
}

/** The pen's coverage of any strokes (a word, or a title drawn by hand), as pixels. */
export function strokeCoverage(strokes: readonly Stroke[], layout: StrokeLayout): Coverage {
  const { unit, turn } = layout;
  const shapes = penShapes(strokes, layout.pen, turn, 0.5 / (unit * SS));
  const endUnits = turn(layout.endUnits);
  let minX = 0,
    maxX = endUnits[0],
    minY = Math.min(0, endUnits[1]),
    maxY = Math.max(0, endUnits[1]);
  for (const s of shapes)
    for (const [x, y] of s) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  const pad = (layout.margin ?? 0) + 1;
  const width = Math.max(1, Math.ceil((maxX - minX) * unit) + 2 * pad),
    height = Math.max(1, Math.ceil((maxY - minY) * unit) + 2 * pad);
  const toPx = ([x, y]: Pt): Pt => [(x - minX) * unit + pad, (maxY - y) * unit + pad];
  const hw = width * SS,
    hh = height * SS;
  const mask = new Uint8Array(hw * hh);
  for (const s of shapes)
    fillConvex(
      mask,
      hw,
      hh,
      s.map((p) => {
        const [x, y] = toPx(p);
        return [x * SS, y * SS] as Pt;
      }),
    );
  const coverage = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let n = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) n += mask[(y * SS + sy) * hw + x * SS + sx]!;
      coverage[y * width + x] = n / (SS * SS);
    }
  const [ox, oy] = toPx([0, 0]);
  const [ex, ey] = toPx(endUnits);
  return { width, height, coverage, origin: { x: ox, y: oy }, end: { x: ex, y: ey } };
}

/** Any strokes, written by the pen and painted in `ink`. */
export function paintStrokes(strokes: readonly Stroke[], layout: StrokeLayout & { readonly ink: Ink; readonly depth?: number }): LetteringPicture {
  const { unit, ink } = layout;
  const depth = layout.depth ?? 1;
  // the light comes from the upper right: the cast shadow falls down and to the left
  const cast = ink.shadow === null ? 0 : unit * 0.32 * depth;
  const edgeR = ink.edge === null ? 0 : Math.max(0.6, unit * 0.07);
  const { width, height, coverage: c, origin, end } = strokeCoverage(strokes, { ...layout, margin: Math.ceil(cast + edgeR) + 1 });
  const edge = edgeR > 0 ? morph(c, width, height, edgeR, true) : c;
  const k = unit * 0.38 * depth,
    l = unit * 0.3 * depth;
  const body = rgb(ink.body),
    shade = rgb(ink.shade),
    light = rgb(ink.light);
  const rgba = layered(width, height, (x, y, i, over) => {
    if (ink.shadow !== null) over(rgb(ink.shadow), coverageAt(edge, width, height, x + cast, y - cast));
    if (ink.edge !== null) over(rgb(ink.edge), edge[i]!);
    const t = c[i]!;
    if (t <= 0) return;
    // the shaded side: where the letter ends a little down and to the left
    const sh = 1 - coverageAt(c, width, height, x - k, y + k);
    // the lit side: where it ends a little up and to the right
    const li = (1 - coverageAt(c, width, height, x + l, y - l)) * (1 - sh);
    let col = mixRgb(body, shade, Math.min(1, sh * 0.9));
    col = mixRgb(col, light, Math.min(1, li * 0.7));
    over(
      col.map((v) => v * (1 + grain(x, y))),
      t,
    );
  });
  return { width, height, rgba, origin, end };
}

/** A colour 0xRRGGBB as its three channels. */
export const rgb = (v: number): [number, number, number] => [(v >> 16) & 255, (v >> 8) & 255, v & 255];
/** A colour `u` of the way from `p` to `q`. */
export const mixRgb = (p: readonly number[], q: readonly number[], u: number): number[] => p.map((v, j) => v + (q[j]! - v) * u);
/** A crayon's grain: a small steady change of lightness for a place, fine and coarse. */
export const grain = (x: number, y: number): number =>
  (hash(x * 73856093 + y * 19349663) - 0.5) * 0.16 + (hash((x >> 2) * 83492791 + (y >> 2) * 297121507) - 0.5) * 0.1;

/** An RGBA picture painted layer over layer: `paint` lays colours over each pixel, bottom first. */
export function layered(
  width: number,
  height: number,
  paint: (x: number, y: number, i: number, over: (col: readonly number[], t: number) => void) => void,
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      paint(x, y, i, (col, t) => {
        if (t <= 0) return;
        r = r * (1 - t) + col[0]! * t;
        g = g * (1 - t) + col[1]! * t;
        b = b * (1 - t) + col[2]! * t;
        a = a * (1 - t) + t;
      });
      // r, g, b are premultiplied by a here
      rgba[i * 4] = a > 0 ? r / a : 0;
      rgba[i * 4 + 1] = a > 0 ? g / a : 0;
      rgba[i * 4 + 2] = a > 0 ? b / a : 0;
      rgba[i * 4 + 3] = a * 255;
    }
  return rgba;
}

/** The pen's prints along every stroke: one convex shape per step, in screen units after the turn. A stroke's free
 * end swells from a point (the pen put down or lifted off); an end that meets another stroke's end is joined at full width. */
function penShapes(strokes: readonly Stroke[], pen: Pen, turn: (p: Pt) => Pt, step: number): Pt[][] {
  const a = (pen.angle * Math.PI) / 180;
  const nib = (p: Pt, f: number, round = pen.round === true): Pt[] => {
    if (round) {
      const r = (pen.width * f) / 2;
      return Array.from({ length: 10 }, (_, j) => [p[0] + r * Math.cos((j * Math.PI) / 5), p[1] + r * Math.sin((j * Math.PI) / 5)] as Pt);
    }
    const hx = (Math.cos(a) * pen.width * f) / 2,
      hy = (Math.sin(a) * pen.width * f) / 2;
    const tx = (-Math.sin(a) * pen.thickness) / 2,
      ty = (Math.cos(a) * pen.thickness) / 2;
    return [
      [p[0] + hx + tx, p[1] + hy + ty],
      [p[0] + hx - tx, p[1] + hy - ty],
      [p[0] - hx + tx, p[1] - hy + ty],
      [p[0] - hx - tx, p[1] - hy - ty],
    ];
  };
  const ends = strokes.flatMap((st) => (st.pts.length > 1 ? [st.pts[0]!, st.pts[st.pts.length - 1]!] : []));
  const near = (p: Pt) => ends.filter((e) => Math.hypot(e[0] - p[0], e[1] - p[1]) < 0.2).length;
  const swell = (d: number) => {
    const t = Math.min(1, d / pen.taper),
      tip = pen.tip ?? 0.12;
    return tip + (1 - tip) * t * t * (3 - 2 * t);
  };
  const shapes: Pt[][] = [];
  for (const stroke of strokes) {
    const pts = sample(stroke, step);
    if (pts.length === 1) {
      shapes.push(hull(nib(pts[0]!, stroke.weight ?? 1, stroke.round).map(turn)));
      continue;
    }
    const mode = stroke.taper ?? 'both';
    const first = stroke.pts[0]!,
      last = stroke.pts[stroke.pts.length - 1]!;
    const closed = Math.hypot(last[0] - first[0], last[1] - first[1]) < 0.2;
    const own = closed ? 2 : 1;
    const short = stroke.pts.length === 2 && Math.hypot(last[0] - first[0], last[1] - first[1]) < 0.8; // a dot
    const tin = !short && (mode === 'both' || mode === 'in') && near(first) <= own;
    const tout = !short && (mode === 'both' || mode === 'out') && near(last) <= own;
    const run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const total = run[run.length - 1]!;
    const w = stroke.weight ?? 1;
    const f = (i: number) => w * Math.min(tin ? swell(run[i]!) : 1, tout ? swell(total - run[i]!) : 1);
    for (let i = 0; i < pts.length - 1; i++) shapes.push(hull([...nib(pts[i]!, f(i), stroke.round), ...nib(pts[i + 1]!, f(i + 1), stroke.round)].map(turn)));
  }
  return shapes;
}

/** A steady pseudo-random number in [0, 1) for `n`, so the same text is always written the same way. */
export function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** Points along a stroke, close enough that the pen leaves no gap: a centripetal Catmull-Rom curve when smooth. */
function sample(stroke: Stroke, step: number): Pt[] {
  const p = stroke.pts;
  if (p.length < 2) return [...p];
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i]!,
      b = p[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    if (!stroke.smooth) {
      for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
      continue;
    }
    const p0 = p[i - 1] ?? [2 * a[0] - b[0], 2 * a[1] - b[1]];
    const p3 = p[i + 2] ?? [2 * b[0] - a[0], 2 * b[1] - a[1]];
    for (let k = 0; k < n; k++) out.push(catmullRom(p0, a, b, p3, k / n));
  }
  out.push(p[p.length - 1]!);
  return out;
}

function catmullRom(p0: Pt, p1: Pt, p2: Pt, p3: Pt, u: number): Pt {
  const d = (a: Pt, b: Pt) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t0 = 0,
    t1 = t0 + d(p0, p1),
    t2 = t1 + d(p1, p2),
    t3 = t2 + d(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const lerp = (a: Pt, b: Pt, ta: number, tb: number): Pt => {
    const f = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const a1 = lerp(p0, p1, t0, t1),
    a2 = lerp(p1, p2, t1, t2),
    a3 = lerp(p2, p3, t2, t3);
  const b1 = lerp(a1, a2, t0, t2),
    b2 = lerp(a2, a3, t1, t3);
  return lerp(b1, b2, t1, t2);
}

/** The convex hull of a few points (monotone chain), counter-clockwise. */
function hull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [],
    upper: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Fills a convex polygon (pixel coordinates) into a 0/1 mask. */
function fillConvex(mask: Uint8Array, w: number, h: number, poly: readonly Pt[]): void {
  let y0 = Infinity,
    y1 = -Infinity;
  for (const [, y] of poly) {
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  for (let j = Math.max(0, Math.ceil(y0 - 0.5)); j <= Math.min(h - 1, Math.floor(y1 - 0.5)); j++) {
    const yc = j + 0.5;
    let xa = Infinity,
      xb = -Infinity;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]!,
        q = poly[(i + 1) % poly.length]!;
      if ((p[1] <= yc && q[1] >= yc) || (q[1] <= yc && p[1] >= yc)) {
        const x = p[1] === q[1] ? Math.min(p[0], q[0]) : p[0] + ((yc - p[1]) * (q[0] - p[0])) / (q[1] - p[1]);
        const x2 = p[1] === q[1] ? Math.max(p[0], q[0]) : x;
        xa = Math.min(xa, x);
        xb = Math.max(xb, x2);
      }
    }
    const from = Math.max(0, Math.ceil(xa - 0.5)),
      to = Math.min(w - 1, Math.floor(xb - 0.5));
    mask.fill(1, j * w + from, j * w + to + 1);
  }
}

/** A disc's offsets of radius `r` pixels, each with how much of the pixel the disc covers. */
function disc(r: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  const R = Math.ceil(r);
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const d = Math.hypot(dx, dy);
      const w = Math.max(0, Math.min(1, r + 0.5 - d));
      if (w > 0) out.push([dx, dy, w]);
    }
  return out;
}

/** The largest (dilate) or smallest (erode) coverage over a disc round each pixel. */
export function morph(c: Float32Array, w: number, h: number, r: number, grow: boolean): Float32Array {
  const out = new Float32Array(c.length);
  const offsets = disc(r);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = grow ? 0 : 1;
      for (const [dx, dy, k] of offsets) {
        const xx = x + dx,
          yy = y + dy;
        const s = xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : c[yy * w + xx]!;
        v = grow ? Math.max(v, s * k) : Math.min(v, k < 1 ? Math.max(s, 1 - k) : s);
      }
      out[y * w + x] = v;
    }
  return out;
}

/** Coverage at a fractional place, 0 outside the picture (bilinear). */
export function coverageAt(c: Float32Array, w: number, h: number, x: number, y: number): number {
  const x0 = Math.floor(x),
    y0 = Math.floor(y),
    fx = x - x0,
    fy = y - y0;
  const v = (xx: number, yy: number) => (xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : c[yy * w + xx]!);
  return (v(x0, y0) * (1 - fx) + v(x0 + 1, y0) * fx) * (1 - fy) + (v(x0, y0 + 1) * (1 - fx) + v(x0 + 1, y0 + 1) * fx) * fy;
}
