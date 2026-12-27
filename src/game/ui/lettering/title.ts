import type { Pt, Stroke } from './glyphs';
import type { Bitmap } from '../pixel/bitmap';
import { hash, type LetteringPicture } from './lettering';

/**
 * The game's name, drawn by hand rather than set in the lettering (d321): capitals forged from brass bar, as a smith
 * bends a gate's letter, their free ends rolled into open scrolls or hooks. The P is a fat treble clef (its bowl the
 * P's, its loop round the stem, its tail a scroll under the line) and stands taller than the rest; the others stand
 * plain with room between them. An underline of the same bar runs under the word, scrolled at both ends, clear of every
 * letter. Painted like the game's pixel art, on a grid of `zoom` screen pixels: a dark outline, a bar with a flat top and
 * two bevelled sides in hard flat bands of brass lit from the upper left, hammer blows that tilt the faces a little along
 * the bar, no reflection. Units: capitals 10 tall, the baseline at 0.
 */

const PI = Math.PI;

/** Points of a scroll that leaves the bar at (jx, jy): it turns by `sweep` radians (positive counter-clockwise) round a
 * centre `r` away, opposite the direction `a0`, the radius shrinking by `shrink` toward the scroll's eye. */
function curl(jx: number, jy: number, r: number, a0: number, sweep: number, shrink = 0.45): Pt[] {
  const cx = jx - r * Math.cos(a0),
    cy = jy - r * Math.sin(a0);
  const n = Math.max(10, Math.ceil(Math.abs(sweep) * 6));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = a0 + sweep * t,
      rr = r * (1 - shrink * t);
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as Pt;
  });
}

/** One bent bar: an optional scroll it starts from, its run, and an optional scroll it ends in. The scrolled ends are
 * drawn out thinner toward their eye, as a smith draws a bar out before rolling it; an end joined to another bar stays full. */
function rod(head: Pt[] | null, run: Pt[], tail: Pt[] | null = null, weight = 1): Stroke {
  const pts = [...(head ? [...head].reverse().slice(0, -1) : []), ...run, ...(tail ? tail.slice(1) : [])];
  const taper = head && tail ? 'both' : head ? 'in' : tail ? 'out' : 'none';
  return { pts, smooth: true, taper, weight };
}

/** The fat clef P, taller than the other capitals: its stem rolls over at the head and runs down under the line into
 * the clef's tail; its bowl turns back across the stem into the clef's spiral round the stem's foot. */
const P_WEIGHT = 1.55;
const CLEF_P: Stroke[] = [
  rod(
    curl(3.4, 10.4, 1.7, 0, 1.45 * PI),
    [
      [3.4, 10.4],
      [3.55, 5.5],
      [3.45, 0.5],
      [3.1, -1.6],
    ],
    curl(3.1, -1.6, 1.7, 0, -1.3 * PI),
    P_WEIGHT,
  ),
  rod(
    null,
    [
      [3.5, 11.4],
      [6.2, 12.3],
      [8.9, 11.6],
      [10.0, 9.4],
      [9.0, 7.3],
      [6.4, 6.4],
      [3.5, 6.5],
      [1.1, 5.6],
      [-0.1, 3.3],
      [0.9, 0.8],
      [3.5, -0.2],
      [6.0, 0.7],
      [6.7, 2.8],
    ],
    curl(6.7, 2.8, 1.45, 0, 0.85 * PI),
    P_WEIGHT,
  ),
];

/** The other capitals, each bent from one to three bars, plain and upright, a scroll or a hook on their free ends. */
const LETTERS: readonly Stroke[][] = [
  // I: a bar a little bowed, its head rolled left, its foot hooked right
  [
    rod(
      curl(2.6, 8.4, 1.6, 0, 1.4 * PI),
      [
        [2.6, 8.4],
        [2.85, 4.6],
        [2.6, 1.2],
      ],
      curl(2.6, 1.2, 1.2, PI, 1.05 * PI),
    ),
  ],
  // A: a bent bar held under both legs, the legs hooked out at their feet, the right one running on past the apex to a drawn-out end
  [
    rod(null, [
      [2.7, 4.1],
      [4.5, 4.7],
      [6.3, 4.0],
    ]),
    rod(curl(1.5, 1.1, 1.1, 0, -1.0 * PI), [
      [1.5, 1.1],
      [3.0, 5.6],
      [4.6, 9.9],
    ]),
    {
      ...rod(curl(7.5, 1.1, 1.1, PI, 1.0 * PI), [
        [7.5, 1.1],
        [6.1, 5.6],
        [4.6, 9.9],
        [4.0, 10.9],
      ]),
      taper: 'both',
    },
  ],
  // N: the left stem hooked out at its foot, the right stem rolled out at its head
  [
    rod(
      curl(1.4, 1.1, 1.1, 0, -1.0 * PI),
      [
        [1.4, 1.1],
        [1.5, 6.0],
        [1.4, 9.9],
        [4.0, 5.0],
        [6.6, 0.1],
        [6.7, 4.5],
        [6.6, 8.4],
      ],
      curl(6.6, 8.4, 1.6, PI, -1.4 * PI),
    ),
  ],
  // O: an oval of bar, a little fuller at the foot
  [
    rod(null, [
      [3.6, 10],
      [1.2, 8.9],
      [0.1, 5.2],
      [0.9, 1.4],
      [3.6, 0],
      [6.4, 1.2],
      [7.2, 4.9],
      [6.2, 8.8],
      [3.6, 10],
      [1.2, 8.9],
    ]),
  ],
  // R: the bowl and the leg (rolled out at its foot) tucked under the stem, which is rolled left at its head and hooked at its foot
  [
    rod(null, [
      [1.6, 9.9],
      [4.6, 10.3],
      [6.5, 9.1],
      [6.5, 7.0],
      [5.0, 5.6],
      [1.7, 5.4],
    ]),
    rod(
      null,
      [
        [3.6, 5.5],
        [5.0, 3.0],
        [6.3, 1.2],
      ],
      curl(6.3, 1.2, 1.2, PI, 1.1 * PI),
    ),
    rod(
      curl(1.5, 8.4, 1.6, 0, 1.4 * PI),
      [
        [1.5, 8.4],
        [1.65, 4.6],
        [1.5, 1.1],
      ],
      curl(1.5, 1.1, 1.1, 0, -1.0 * PI),
    ),
  ],
];

/** The collars a smith wraps round a bar where another is welded to it, by letter after the P: where, and the angle
 * (degrees) of the bar the collar goes round. */
const COLLARS: readonly (readonly { at: Pt; bar: number }[])[] = [
  [],
  [
    { at: [2.75, 4.15], bar: 70.6 },
    { at: [6.25, 4.05], bar: 108 },
  ],
  [],
  [],
  [
    { at: [1.62, 5.4], bar: 90 }
  ],
];

/** A collar: a short band of thinner bar across the bar it wraps, a little longer than that bar is wide. */
function collar(x: number, y: number, bar: number): Stroke {
  const a = ((bar + 90) * PI) / 180,
    h = TITLE_BAR.width * 0.62;
  return {
    pts: [
      [x - h * Math.cos(a), y - h * Math.sin(a)],
      [x, y],
      [x + h * Math.cos(a), y + h * Math.sin(a)],
    ],
    smooth: false,
    taper: 'none',
    weight: 0.62,
  };
}

/** The bar: its width in units (about a tenth of the capitals' height), how far its scrolled ends take to draw out, and
 * how thin they end, as a share of the full width. */
export const TITLE_BAR = { width: 1.25, taper: 2.4, tip: 0.45 } as const;

/** The clear space, in units, between two letters' bars and between the letters and the underline. */
const GAP = 1.3;

const bounds = (strokes: readonly Stroke[], pad: number) => {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity;
  for (const st of strokes)
    for (const [x, y] of st.pts) {
      const r = (pad * (st.weight ?? 1)) / 2;
      minX = Math.min(minX, x - r);
      maxX = Math.max(maxX, x + r);
      minY = Math.min(minY, y - r);
    }
  return { minX, maxX, minY };
};

/** The underline: one bar under the word at `y`, a gentle wave, each end rolled down and in, so nothing of it rises to the letters. */
const underline = (x0: number, x1: number, y: number): Stroke[] => [
  rod(
    curl(x0, y, 1.1, 0.5 * PI, 1.4 * PI),
    [
      [x0, y],
      [x0 + (x1 - x0) * 0.3, y + 0.25],
      [x0 + (x1 - x0) * 0.65, y - 0.1],
      [x1, y],
    ],
    curl(x1, y, 1.1, 0.5 * PI, -1.4 * PI),
  ),
];

export function gameTitleStrokes(): { strokes: Stroke[]; underline: Stroke[]; width: number } {
  const strokes: Stroke[] = [...CLEF_P];
  const pad = TITLE_BAR.width;
  let right = bounds(CLEF_P, pad).maxX;
  const collars: Stroke[] = [];
  LETTERS.forEach((letter, n) => {
    const b = bounds(letter, pad);
    const x = right + GAP - b.minX;
    strokes.push(...letter.map((st) => ({ ...st, pts: st.pts.map(([px, py]) => [px + x, py] as Pt) })));
    for (const c of COLLARS[n] ?? []) collars.push(collar(c.at[0] + x, c.at[1], c.bar));
    right = x + b.maxX;
  });
  strokes.push(...collars);
  // the underline starts right of the clef's tail, which hangs below the line, and keeps clear under the rest
  const tailRight = bounds([CLEF_P[0]!], pad).maxX;
  const rest = strokes.slice(CLEF_P.length);
  const y = bounds(rest, pad).minY - GAP - pad / 2;
  return { strokes, underline: underline(tailRight + GAP + 1.2, right - 1.2, y), width: right };
}

/** Forged brass, a little olive, in flat bands from the outline to the lit top, and the shadow it casts on the sky. */
export const TITLE_BRASS = [0x2a1a08, 0x5a3e12, 0x84621e, 0xa88c34, 0xcaae52, 0xe4d284] as const;
const SHADOW = 0x10142c;

/** A point of a bar's centre line, in fine pixels: where it is, which way it runs, how wide the bar is there, and
 * which hammer blow it lies under (and how far through it). */
interface BarPoint {
  x: number;
  y: number;
  tx: number;
  ty: number;
  r: number;
  bar: number;
  blow: number;
  through: number;
  /** How far along the bar, in fine pixels, this point lies from the blow's middle. */
  fromMid: number;
  /** Whether the hammer left a mark in the middle of this blow. */
  peen: boolean;
}

function catmullRom(p0: Pt, p1: Pt, p2: Pt, p3: Pt, u: number): Pt {
  const d = (a: Pt, b: Pt) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t1 = d(p0, p1),
    t2 = t1 + d(p1, p2),
    t3 = t2 + d(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const lerp = (a: Pt, b: Pt, ta: number, tb: number): Pt => {
    const f = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const a1 = lerp(p0, p1, 0, t1),
    a2 = lerp(p1, p2, t1, t2),
    a3 = lerp(p2, p3, t2, t3);
  return lerp(lerp(a1, a2, 0, t2), lerp(a2, a3, t1, t3), t1, t2);
}

/** The centre line of a stroke as a smooth curve, in its own units, a point every `step` units. */
function centreLine(stroke: Stroke, step: number): Pt[] {
  const p = stroke.pts;
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i]!,
      b = p[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    const p0 = p[i - 1] ?? [2 * a[0] - b[0], 2 * a[1] - b[1]];
    const p3 = p[i + 2] ?? [2 * b[0] - a[0], 2 * b[1] - a[1]];
    for (let k = 0; k < n; k++) out.push(catmullRom(p0, a, b, p3, k / n));
  }
  out.push(p[p.length - 1]!);
  return out;
}

/** Every bar's centre line in fine pixels (y down), with its width drawn out toward free ends and swelling a little
 * under each hammer blow, a smith's work rather than a drawn tube. */
function barPoints(strokes: readonly Stroke[], unit: number, place: (p: Pt) => Pt): BarPoint[] {
  const out: BarPoint[] = [];
  strokes.forEach((st, bar) => {
    const pts = centreLine(st, 0.2 / unit).map(place);
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const total = lens[lens.length - 1]!;
    const full = (TITLE_BAR.width * (st.weight ?? 1) * unit) / 2;
    const taperLen = TITLE_BAR.taper * unit;
    const tapersIn = st.taper === 'in' || st.taper === 'both',
      tapersOut = st.taper === 'out' || st.taper === 'both';
    // hammer blows: each a little over a bar's width long, their lengths steady but uneven
    const blows: number[] = [0];
    for (let k = 0; blows[blows.length - 1]! < total; k++) blows.push(blows[blows.length - 1]! + full * 2 * (1.0 + 0.6 * hash(bar * 131 + k)));
    let b = 0;
    for (let i = 0; i < pts.length; i++) {
      const s = lens[i]!;
      while (b < blows.length - 2 && s >= blows[b + 1]!) b++;
      const through = (s - blows[b]!) / Math.max(1e-6, blows[b + 1]! - blows[b]!);
      const j = Math.min(pts.length - 1, i + 1),
        h = Math.max(0, i - 1);
      const dx = pts[j]![0] - pts[h]![0],
        dy = pts[j]![1] - pts[h]![1],
        dl = Math.hypot(dx, dy) || 1;
      let share = 1;
      const ease = (u: number) => TITLE_BAR.tip + (1 - TITLE_BAR.tip) * Math.min(1, u) ** 0.7;
      if (tapersIn) share = Math.min(share, ease(s / taperLen));
      if (tapersOut) share = Math.min(share, ease((total - s) / taperLen));
      // the bar swells and thins a little from blow to blow, and its line wanders a hair, as a hand-bent bar does
      const swell = 1 + 0.12 * Math.sin(PI * through) * (hash(bar * 977 + b) - 0.35);
      const wander = unit * (0.07 * Math.sin(s / (1.9 * unit) + 6 * hash(bar * 71)) + 0.035 * Math.sin(s / (0.8 * unit) + 6 * hash(bar * 73)));
      out.push({
        x: pts[i]![0] - (dy / dl) * wander,
        y: pts[i]![1] + (dx / dl) * wander,
        tx: dx / dl,
        ty: dy / dl,
        r: full * share * swell,
        bar,
        blow: b,
        through,
        fromMid: s - (blows[b]! + blows[b + 1]!) / 2,
        peen: hash(bar * 4099 + b) < 0.35,
      });
    }
  });
  return out;
}

/** Light from the upper left and the front (x right, y down, z toward the eye). */
const LIGHT = (() => {
  const l = [-0.55, -0.7, 0.45];
  const n = Math.hypot(l[0]!, l[1]!, l[2]!);
  return l.map((v) => v / n) as [number, number, number];
})();

/** The brass band (1 dark to 5 light) of a pixel `u` of the way from the bar's middle to its edge, on `side` of it. The
 * bar's section is a flat top and a bevel either side, so each face is one flat colour; a hammer's mark across the top
 * is a small dent, dark where it faces away from the light and catching it on its far wall. */
function brassBand(p: BarPoint, side: number, u: number): number {
  const tilt = u < 0.26 ? 0 : u < 0.72 ? 0.7 : 1.2;
  const nx = -p.ty * side * Math.sin(tilt),
    ny = p.tx * side * Math.sin(tilt),
    nz = Math.cos(tilt);
  const lit = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
  const band = lit > 0.85 ? 5 : lit > 0.62 ? 4 : lit > 0.38 ? 3 : lit > 0.15 ? 2 : 1;
  if (!p.peen || u >= 0.5 || Math.abs(p.fromMid) >= 1.5 || band === 1) return band;
  const towardLight = p.tx * LIGHT[0] + p.ty * LIGHT[1] > 0 ? 1 : -1;
  return Math.max(1, Math.min(5, band + (p.fromMid * towardLight < 0 ? -1 : 1)));
}

/** The game's name as the game lays it over a picture: its brass (places of `GAME_TITLE_PALETTE`), its shadow alone (place 1 where it falls, laid as `GAME_TITLE_SHADOW` says), and where its line starts. */
export interface GameTitle {
  picture: Bitmap;
  shadow: Bitmap;
  origin: { x: number; y: number };
  /** The word's width along its line, without the shadow. */
  run: number;
}
export const GAME_TITLE_PALETTE: readonly number[] = [0x000000, 0x000000, ...TITLE_BRASS];
export const GAME_TITLE_SHADOW = { palette: [0x000000, SHADOW] as readonly number[], alpha: 120 / 255 } as const;

/** The game's name, forged, its capitals `capital` fine pixels tall. */
export function paintGameTitle(capital: number): GameTitle {
  const unit = capital / 10;
  const { strokes, underline: under, width: w } = gameTitleStrokes();
  const all = [...strokes, ...under];
  const lean = Math.tan((5 * PI) / 180);
  // units (y up, leaning 5 degrees) to fine pixels (y down), before the margin is added
  const raw = barPoints(all, unit, ([x, y]) => [(x + lean * y) * unit, -y * unit]);
  const margin = 4;
  let minX = 0,
    maxX = w * unit,
    minY = 0,
    maxY = 0;
  for (const p of raw) {
    minX = Math.min(minX, p.x - p.r);
    maxX = Math.max(maxX, p.x + p.r);
    minY = Math.min(minY, p.y - p.r);
    maxY = Math.max(maxY, p.y + p.r);
  }
  const width = Math.ceil(maxX - minX) + 2 * margin,
    height = Math.ceil(maxY - minY) + 2 * margin;
  const ox = margin - minX,
    oy = margin - minY;
  // each fine pixel takes the bar on top there (a later bar crosses over an earlier one) and the nearest point of it
  const top = new Int32Array(width * height).fill(-1);
  const near = new Int32Array(width * height).fill(-1);
  const dist = new Float32Array(width * height).fill(Infinity);
  raw.forEach((p, k) => {
    const cx = p.x + ox,
      cy = p.y + oy;
    for (let y = Math.floor(cy - p.r - 1); y <= Math.ceil(cy + p.r + 1); y++)
      for (let x = Math.floor(cx - p.r - 1); x <= Math.ceil(cx + p.r + 1); x++) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d > p.r) continue;
        const i = y * width + x;
        const share = d / p.r;
        if (p.bar > top[i]! || (p.bar === top[i]! && share < dist[i]!)) {
          top[i] = p.bar;
          near[i] = k;
          dist[i] = share;
        }
      }
  });
  const fine = new Uint8Array(width * height); // 0 clear, 1 shadow, 2 + n the brass band n
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const k = near[i]!;
      if (k < 0) continue;
      const p = raw[k]!;
      // the outline: a pixel at the bar's edge, or one whose neighbour is clear or lies under a bar crossing this one
      const edge =
        dist[i]! * p.r > p.r - 1 ||
        [i - 1, i + 1, i - width, i + width].some((n) => n < 0 || n >= top.length || top[n]! < 0 || (top[n]! !== p.bar && raw[near[n]!]!.bar > p.bar));
      if (edge) {
        fine[i] = 2;
        continue;
      }
      const side = Math.sign((x + 0.5 - p.x - ox) * -p.ty + (y + 0.5 - p.y - oy) * p.tx) || 1;
      fine[i] = 2 + brassBand(p, side, dist[i]!);
    }
  // a painter leaves no lone pixel of a band inside the bar: each takes the band most of its neighbours have
  const lone = fine.slice();
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x,
        v = lone[i]!;
      if (v < 3) continue;
      const nb = [lone[i - 1]!, lone[i + 1]!, lone[i - width]!, lone[i + width]!].filter((n) => n >= 3);
      if (nb.length < 3 || nb.includes(v)) continue;
      fine[i] = nb.sort((p, q) => nb.filter((n) => n === q).length - nb.filter((n) => n === p).length)[0]!;
    }
  // the hard shadow the brass casts on the sky, down and to the right
  for (let y = height - 1; y >= 2; y--)
    for (let x = width - 1; x >= 2; x--) {
      const i = y * width + x;
      if (!fine[i] && fine[(y - 2) * width + x - 2]! >= 2) fine[i] = 1;
    }
  return {
    picture: { width, height, pixels: fine.map((v) => (v > 1 ? v : 0)) },
    shadow: { width, height, pixels: fine.map((v) => (v === 1 ? 1 : 0)) },
    origin: { x: ox, y: oy },
    run: w * unit,
  };
}

/** The game's name on a grid of `zoom` screen pixels, its capitals `capHeight` screen pixels tall: for the sample sheet. */
export function renderGameTitle(capHeight: number, zoom = 3): LetteringPicture {
  const { picture, shadow, origin, run } = paintGameTitle(capHeight / zoom);
  const width = picture.width * zoom, height = picture.height * zoom;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = Math.floor(y / zoom) * picture.width + Math.floor(x / zoom), brass = picture.pixels[i]!;
    if (!brass && !shadow.pixels[i]) continue;
    const colour = brass ? GAME_TITLE_PALETTE[brass]! : SHADOW;
    rgba.set([(colour >> 16) & 255, (colour >> 8) & 255, colour & 255, brass ? 255 : 120], (y * width + x) * 4);
  }
  return { width, height, rgba, origin: { x: origin.x * zoom, y: origin.y * zoom }, end: { x: (origin.x + run) * zoom, y: origin.y * zoom } };
}
