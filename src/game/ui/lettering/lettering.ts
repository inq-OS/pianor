import { hasLetteringGlyph, letteringGlyph, SPACE, X_HEIGHT, type Pt, type Stroke } from './glyphs';

/**
 * The display lettering (d321): our own letters, written by a broad pen at the screen's full resolution, smooth rather
 * than pixel, for the few places that carry a name or a title (the main menu's player names on the scroll, the game's
 * name in the sky, titles and page numbers on books and parchment). Pure TypeScript: no Phaser, no DOM, no font of the
 * computer (d288), so the same letters come out on every machine.
 *
 * Two sets of the one face: `front`, upright on a level line, for books, menus and page numbers; and `angled`, the
 * same letters as written on the shared scroll, which rolls about 13 degrees: the line rises by `ANGLED.turn` and the
 * letters lean by `ANGLED.lean` on it, so on the screen their stems lean a little to the right, as on the 1991 game's
 * island scrolls.
 */

export type LetteringSet = 'front' | 'angled';

/** The pen: a flat nib `width` units wide and `thickness` thick, held at `angle` degrees from the line. */
export const PEN = { width: 1.1, thickness: 0.1, angle: 20 } as const;
/** The angled set: how far the line turns up (degrees, counter-clockwise) and how far the letters lean on it. */
export const ANGLED = { turn: 13, lean: 28 } as const;

/** The colours a word is inked in: a dark edge round it, the ink, and a lighter core in its thick strokes. */
export interface Ink {
  readonly edge: number | null;
  readonly body: number;
  readonly core: number | null;
}

export const INKS = {
  /** The scroll's red letters with a dark edge, as on the 1991 island scrolls. */
  scroll: { edge: 0x3d0f0b, body: 0xa8261c, core: 0xd2473a },
  /** A book's brown ink, no edge: titles and page numbers on paper. */
  book: { edge: null, body: 0x3b2414, core: 0x5a3a20 },
  /** Pale letters with a deep edge, for the game's name in the sky. */
  sky: { edge: 0x2a1408, body: 0xe9c46a, core: 0xfbe7a4 },
} as const satisfies Record<string, Ink>;

export interface LetteringOptions {
  readonly set: LetteringSet;
  /** The small letters' height in screen pixels. */
  readonly xHeight: number;
  readonly ink: Ink;
  /** A long swash under the word, curling into a spiral, from its last letter (a title's flourish). */
  readonly swash?: boolean;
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

/** How far the pen moves for `text`, in units (multiply by `xHeight / X_HEIGHT` for pixels on the line). */
export function letteringAdvance(text: string): number {
  let x = 0;
  for (const ch of text) x += ch === ' ' ? SPACE : (letteringGlyph(ch)?.advance ?? SPACE);
  return x;
}

/** The strokes of `text`, placed along the line, with the swash after it when asked. */
function placed(text: string, swash: boolean): Stroke[] {
  const out: Stroke[] = [];
  let x = 0;
  for (const ch of text) {
    const glyph = letteringGlyph(ch);
    if (glyph)
      for (const s of glyph.strokes)
        out.push({
          smooth: s.smooth,
          pts: s.pts.map(([px, py]) => [px + x, py] as Pt),
        });
    x += ch === ' ' ? SPACE : (glyph?.advance ?? SPACE);
  }
  if (swash && x > 0) {
    const e = x - 1.3,
      w = x;
    out.push({
      smooth: true,
      pts: [
        [e, 0.5],
        [e + 0.7, -0.6],
        [e - 0.4, -2.3],
        [w * 0.55, -3.1],
        [w * 0.25, -3.3],
        [2.0, -3.6],
        [0.7, -4.6],
        [1.0, -5.7],
        [2.1, -5.6],
        [2.3, -4.7],
        [1.6, -4.4],
      ],
    });
  }
  return out;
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

/** The set's turn from the letters' own frame (units, y up) to the line on the screen. */
function setTransform(set: LetteringSet): (p: Pt) => Pt {
  if (set === 'front') return (p) => p;
  const lean = Math.tan((ANGLED.lean * Math.PI) / 180);
  const c = Math.cos((ANGLED.turn * Math.PI) / 180),
    s = Math.sin((ANGLED.turn * Math.PI) / 180);
  return ([x, y]) => {
    const sx = x + lean * y;
    return [sx * c - y * s, sx * s + y * c];
  };
}

/** The pen's prints along every stroke: one convex shape per step, in screen units after the set's turn. */
function penShapes(strokes: readonly Stroke[], set: LetteringSet, step: number): Pt[][] {
  const a = (PEN.angle * Math.PI) / 180;
  const hx = (Math.cos(a) * PEN.width) / 2,
    hy = (Math.sin(a) * PEN.width) / 2;
  const tx = (-Math.sin(a) * PEN.thickness) / 2,
    ty = (Math.cos(a) * PEN.thickness) / 2;
  const nib = (p: Pt): Pt[] => [
    [p[0] + hx + tx, p[1] + hy + ty],
    [p[0] + hx - tx, p[1] + hy - ty],
    [p[0] - hx + tx, p[1] - hy + ty],
    [p[0] - hx - tx, p[1] - hy - ty],
  ];
  const turn = setTransform(set);
  const shapes: Pt[][] = [];
  for (const stroke of strokes) {
    const pts = sample(stroke, step);
    if (pts.length === 1) shapes.push(hull(nib(pts[0]!).map(turn)));
    for (let i = 0; i < pts.length - 1; i++) shapes.push(hull([...nib(pts[i]!), ...nib(pts[i + 1]!)].map(turn)));
  }
  return shapes;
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
function morph(c: Float32Array, w: number, h: number, r: number, grow: boolean): Float32Array {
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

/** The coverage of `text` (0 to 1 per pixel), with where its line starts and ends, before it is inked. */
export function letteringCoverage(text: string, opts: Pick<LetteringOptions, 'set' | 'xHeight' | 'swash'>, margin = 0) {
  const unit = opts.xHeight / X_HEIGHT;
  const strokes = placed(text, opts.swash ?? false);
  const shapes = penShapes(strokes, opts.set, 0.5 / (unit * SS));
  const turn = setTransform(opts.set);
  const endUnits = turn([letteringAdvance(text), 0]);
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
  const pad = margin + 1;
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
  return {
    width,
    height,
    coverage,
    origin: { x: ox, y: oy },
    end: { x: ex, y: ey },
  };
}

/** `text` in the display lettering, inked, as an RGBA picture with a clear background. */
export function renderLettering(text: string, opts: LetteringOptions): LetteringPicture {
  const unit = opts.xHeight / X_HEIGHT;
  const edgeR = opts.ink.edge === null ? 0 : Math.max(1, unit * 0.16);
  const { width, height, coverage, origin, end } = letteringCoverage(text, opts, Math.ceil(edgeR) + 1);
  const layers: [Float32Array, number][] = [];
  if (opts.ink.edge !== null) layers.push([morph(coverage, width, height, edgeR, true), opts.ink.edge]);
  layers.push([coverage, opts.ink.body]);
  const coreR = unit * 0.22;
  if (opts.ink.core !== null && coreR >= 0.8) {
    const core = morph(coverage, width, height, coreR, false);
    for (let i = 0; i < core.length; i++) core[i] = core[i]! * 0.75;
    layers.push([core, opts.ink.core]);
  }
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    let r = 0,
      g = 0,
      b = 0,
      a = 0;
    for (const [alpha, colour] of layers) {
      const t = alpha[i]!;
      if (t <= 0) continue;
      r = r * (1 - t) + ((colour >> 16) & 255) * t;
      g = g * (1 - t) + ((colour >> 8) & 255) * t;
      b = b * (1 - t) + (colour & 255) * t;
      a = a * (1 - t) + t;
    }
    // r, g, b are premultiplied by a here
    rgba[i * 4] = a > 0 ? r / a : 0;
    rgba[i * 4 + 1] = a > 0 ? g / a : 0;
    rgba[i * 4 + 2] = a > 0 ? b / a : 0;
    rgba[i * 4 + 3] = a * 255;
  }
  return { width, height, rgba, origin, end };
}
