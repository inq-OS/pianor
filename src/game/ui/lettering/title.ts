import type { Pt, Stroke } from './glyphs';
import { strokeCoverage, type LetteringPicture, type Pen } from './lettering';

/**
 * The game's name, drawn by hand rather than set in the lettering (d321): capitals bent from round brass rod, as a
 * smith bends a gate's letter, their free ends rolled into open scrolls or hooks. The P is a fat treble clef (its bowl
 * the P's, its loop round the stem, its tail a scroll under the line); the others stand plain with room between them.
 * An underline of the same rod runs under the word, scrolled down at both ends, clear of every letter. Painted like the
 * game's pixel art: on the fine grid (`zoom` screen pixels a pixel), a dark outline, and flat bands of brass lit from
 * the upper left, no reflection. Units: capitals 10 tall, the baseline at 0.
 */

const PI = Math.PI;

/** Points of a scroll that leaves the rod at (jx, jy): it turns by `sweep` radians (positive counter-clockwise) round a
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

/** One bent rod: an optional scroll it starts from, its run, and an optional scroll it ends in. The scrolled ends thin
 * a little toward their eye, as a smith draws a bar out before rolling it; an end joined to another rod stays full. */
function rod(head: Pt[] | null, run: Pt[], tail: Pt[] | null = null, weight = 1): Stroke {
  const pts = [...(head ? [...head].reverse().slice(0, -1) : []), ...run, ...(tail ? tail.slice(1) : [])];
  const taper = head && tail ? 'both' : head ? 'in' : tail ? 'out' : 'none';
  return { pts, smooth: true, taper, weight };
}

/** The fat clef P: its stem rolls over at the head and runs down under the line into the clef's tail; its bowl turns
 * back across the stem into the clef's spiral round the stem's foot. */
const P_WEIGHT = 1.5;
const CLEF_P: Stroke[] = [
  rod(
    curl(3.4, 8.6, 1.9, 0, 1.4 * PI),
    [
      [3.4, 8.6],
      [3.55, 4.5],
      [3.45, 0],
      [3.3, -1.3],
    ],
    curl(3.3, -1.3, 1.8, 0, -1.25 * PI),
    P_WEIGHT,
  ),
  rod(
    null,
    [
      [3.5, 9.9],
      [5.9, 11.0],
      [8.5, 10.5],
      [9.7, 8.5],
      [8.9, 6.5],
      [6.4, 5.6],
      [3.5, 5.8],
      [1.3, 5.1],
      [0.1, 3.0],
      [1.1, 0.7],
      [3.5, -0.1],
      [5.7, 0.8],
      [6.3, 2.7],
    ],
    curl(6.3, 2.7, 1.35, 0, 0.8 * PI),
    P_WEIGHT,
  ),
];

/** The other capitals, each bent from one to three rods, plain and upright, a scroll or a hook on their free ends. */
const LETTERS: readonly Stroke[][] = [
  // I: an S of rod, its head rolled left, its foot hooked right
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
  // A: both legs hooked out at their feet, the right one running on past the apex to a drawn-out end; a bent bar
  [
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
    rod(null, [
      [2.7, 4.1],
      [4.5, 4.7],
      [6.3, 4.0],
    ]),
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
  // O: an oval of rod, a little fuller at the foot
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
  // R: the stem rolled left at its head and hooked at its foot, the bowl, the leg rolled out at its foot
  [
    rod(
      curl(1.5, 8.4, 1.6, 0, 1.4 * PI),
      [
        [1.5, 8.4],
        [1.65, 4.6],
        [1.5, 1.1],
      ],
      curl(1.5, 1.1, 1.1, 0, -1.0 * PI),
    ),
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
  ],
];

/** The clear space, in units, between two letters' rods and between the letters and the underline. */
const GAP = 1.1;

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

/** The underline: one rod under the word at `y`, a gentle wave, each end rolled down and in, so nothing of it rises to the letters. */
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
  const pad = TITLE_PEN.width;
  let right = bounds(CLEF_P, pad).maxX;
  for (const letter of LETTERS) {
    const b = bounds(letter, pad);
    const x = right + GAP - b.minX;
    strokes.push(...letter.map((st) => ({ ...st, pts: st.pts.map(([px, py]) => [px + x, py] as Pt) })));
    right = x + b.maxX;
  }
  // the underline starts right of the clef's tail, which hangs below the line, and keeps clear under the rest
  const tailRight = bounds([CLEF_P[0]!], pad).maxX;
  const rest = strokes.slice(CLEF_P.length);
  const y = bounds(rest, pad).minY - GAP - pad / 2;
  return { strokes, underline: underline(tailRight + GAP + 1.2, right - 1.2, y), width: right };
}

/** The rod: round, about a ninth of the capitals' height thick, its scrolled ends drawn out to two thirds. */
export const TITLE_PEN: Pen = { width: 1.5, thickness: 1.5, angle: 0, taper: 2.2, round: true, tip: 0.6 };

/** Forged brass in flat bands, dark to light, with the outline and the shadow on the sky. */
const BRASS = [0x24140a, 0x6a420e, 0xa06c1a, 0xd09a30, 0xf0c860, 0xfff0b0] as const;
const SHADOW = 0x14102a;

/** How far each pixel of `m` lies from the nearest pixel outside it (a chamfer distance, in pixels). */
function insideDistance(m: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? 1e6 : 0;
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]!);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[y * w + x])
        d[y * w + x] = Math.min(d[y * w + x]!, get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + 1.41, get(x + 1, y - 1) + 1.41);
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--)
      if (d[y * w + x])
        d[y * w + x] = Math.min(d[y * w + x]!, get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + 1.41, get(x - 1, y + 1) + 1.41);
  return d;
}

/** One pass of a box blur `r` pixels long along (dx, dy). */
function boxPass(a: Float32Array, w: number, h: number, r: number, dx: number, dy: number): Float32Array {
  const b = new Float32Array(w * h);
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? a[y * w + x]! : 0);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += at(x + dx * k, y + dy * k);
      b[y * w + x] = sum / (2 * r + 1);
    }
  return b;
}

/** `m` blurred by three passes of a box `r` pixels each way, so the slope of the result is a smooth outward direction. */
function soften(m: Uint8Array, w: number, h: number, r: number): Float32Array {
  let a: Float32Array = Float32Array.from(m);
  for (let pass = 0; pass < 3; pass++) a = boxPass(boxPass(a, w, h, r, 1, 0), w, h, r, 0, 1);
  return a;
}

/** The game's name, forged, at a cap height of `capHeight` screen pixels, painted on a grid of `zoom` screen pixels. */
export function renderGameTitle(capHeight: number, zoom = 3): LetteringPicture {
  const unit = capHeight / zoom / 10;
  const { strokes, underline: under, width: w } = gameTitleStrokes();
  const lean = Math.tan((5 * PI) / 180);
  const turn = ([x, y]: Pt): Pt => [x + lean * y, y];
  const margin = 4;
  const all = strokeCoverage([...strokes, ...under], { unit, pen: TITLE_PEN, turn, endUnits: [w, 0], margin });
  const { width, height, origin, end } = all;
  const m = new Uint8Array(width * height);
  for (let i = 0; i < m.length; i++) m[i] = all.coverage[i]! >= 0.5 ? 1 : 0;
  // pinholes where two rods meet are closed, as the smith's weld fills them
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (!m[i] && m[i - 1]! + m[i + 1]! + m[i - width]! + m[i + width]! >= 3) m[i] = 1;
    }
  const d = insideDistance(m, width, height);
  // a rod is lit on the side that faces the light (upper left) and dark on the other, brightest along its lit edge and
  // even across its middle: the slope of the softened rod says which side a pixel is on, the distance how near the edge
  const radius = (TITLE_PEN.width * unit) / 2;
  const soft = soften(m, width, height, Math.max(1, Math.round(radius * 0.6)));
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : soft[y * width + x]!);
  const light = [-0.45, -0.89]; // toward the light, on the screen (y runs down)
  const fine = new Uint8Array(width * height); // 0 clear, 1 shadow, 2 + n the brass band n
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!m[i]) {
        if (x >= 1 && y >= 2 && m[(y - 2) * width + x - 1]) fine[i] = 1;
        continue;
      }
      if (d[i]! <= 1) {
        fine[i] = 2;
        continue;
      }
      // outward: down the slope of the softened rod
      const gx = at(x - 1, y) - at(x + 1, y),
        gy = at(x, y - 1) - at(x, y + 1);
      const len = Math.hypot(gx, gy);
      const facing = len < 1e-3 ? 0 : (gx * light[0]! + gy * light[1]!) / len;
      const rim = 1 - Math.min(1, (d[i]! - 1) / Math.max(1, radius - 1));
      const v = facing * Math.min(1, 0.2 + rim);
      const band = v > 0.5 ? 5 : v > 0.12 ? 4 : v > -0.18 ? 3 : v > -0.5 ? 2 : 1;
      fine[i] = 2 + band;
    }
  // a painter leaves no lone pixel of a band inside the rod: each takes the band most of its neighbours have
  const lone = fine.slice();
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x,
        v = lone[i]!;
      if (v < 3) continue;
      const near = [lone[i - 1]!, lone[i + 1]!, lone[i - width]!, lone[i + width]!].filter((n) => n >= 3);
      if (near.length < 3 || near.includes(v)) continue;
      fine[i] = near.sort((p, q) => near.filter((n) => n === q).length - near.filter((n) => n === p).length)[0]!;
    }
  const W = width * zoom,
    H = height * zoom;
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = fine[Math.floor(y / zoom) * width + Math.floor(x / zoom)]!;
      if (!v) continue;
      const col = v === 1 ? SHADOW : BRASS[v - 2]!;
      const o = (y * W + x) * 4;
      rgba[o] = (col >> 16) & 255;
      rgba[o + 1] = (col >> 8) & 255;
      rgba[o + 2] = col & 255;
      rgba[o + 3] = v === 1 ? 140 : 255;
    }
  return {
    width: W,
    height: H,
    rgba,
    origin: { x: origin.x * zoom, y: origin.y * zoom },
    end: { x: end.x * zoom, y: end.y * zoom },
  };
}
