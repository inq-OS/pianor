import type { Pt, Stroke } from './glyphs';
import { coverageAt, grain, hash, layered, mixRgb as mix, morph, rgb, strokeCoverage, type LetteringPicture, type Pen } from './lettering';

/**
 * The game's name, drawn by hand rather than set in the lettering (d321): big capitals in the manner of the 1991
 * game's own title, cast in forged brass: each stroke a rounded rod, like wrought work, whose face mirrors a bright sky
 * over a dark horizon, with a glint and light hammer dents, standing on a filed slab with a black outline and a cast
 * shadow. Stems run out into spikes. The P is a fat treble clef whose top loop is the P's bowl, with curls; the other
 * capitals stand plain with room between them. Ornaments: two swashes under the word, gold sparkles. Units: capitals
 * 10 tall, the baseline at 0.
 */

const L = (...pts: Pt[]): Stroke => ({ pts, smooth: false });
const S = (...pts: Pt[]): Stroke => ({ pts, smooth: true });
const thin = (s: Stroke, weight: number): Stroke => ({ ...s, weight });

/** A small closed blob the pen fills: a note's head, a clef's ball, a diamond. */
const blob = (x: number, y: number, rx: number, ry: number, tilt = 0, weight = 0.8): Stroke => {
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  const pts: Pt[] = [];
  for (let i = 0; i <= 9; i++) {
    const a = (i / 8) * Math.PI * 2;
    const u = Math.cos(a) * rx,
      v = Math.sin(a) * ry;
    pts.push([x + u * c - v * s, y + u * s + v * c]);
  }
  return thin(S(...pts), weight);
};

/** A stem from above the cap line down past the baseline into a spike. */
const spikedStem = (x: number, top = 10.4, foot = -1.8): Stroke => L([x, top], [x, foot]);
/** A thin bar of a serif across a stem's top. */
const capSerif = (x: number, w = 1.2): Stroke => thin(L([x - w, 10.2], [x + w, 10.5]), 0.55);

/** The treble clef that is also a P, fat: the stem rises from the clef's hooked tail and ball under the line, the top
 * loop is the P's bowl, and a thinner spiral winds round the stem's lower half. */
const CLEF_P: Stroke[] = [
  thin(S([0.4, -3.4], [1.2, -4.8], [2.8, -4.8], [3.4, -2.8], [3.2, 2.0], [3.1, 6.5], [3.3, 11.4]), 1.45),
  thin(S([3.3, 11.4], [5.8, 12.6], [8.8, 11.8], [9.8, 9.2], [8.5, 6.4], [5.6, 5.5], [3.2, 6.2]), 1.45),
  thin(S([3.2, 6.2], [1.0, 5.0], [0.2, 2.8], [1.4, 0.4], [4.2, -0.3], [6.6, 0.9], [6.9, 3.2], [5.4, 4.6], [3.9, 3.9]), 0.9),
  blob(0.1, -2.9, 0.75, 0.65, 0.3, 0.9),
  // curls off the bowl's top and its back
  thin(S([3.3, 11.4], [1.6, 12.8], [-0.4, 12.4], [-0.6, 11.0], [0.5, 10.6], [0.9, 11.4]), 0.45),
  thin(S([9.6, 9.8], [10.8, 11.4], [10.4, 12.6], [9.4, 12.4], [9.6, 11.6]), 0.4),
];

/** The other capitals stand as plain as the scroll's: straight, upright, each its own room so the slabs never run
 * together; only the P is fat and ornamented. */
const LETTERS: readonly { strokes: Stroke[]; advance: number }[] = [
  { strokes: [spikedStem(1.4), capSerif(1.4)], advance: 5.2 },
  {
    strokes: [thin(L([-0.2, -1.2], [0.5, 0], [3.4, 10.8]), 0.8), L([3.4, 10.8], [6.2, 0], [6.6, -1.8]), thin(L([1.9, 3.8], [5.0, 3.8]), 0.7)],
    advance: 9.4,
  },
  {
    strokes: [thin(spikedStem(0.6, 10.0), 0.75), L([0.6, 10.3], [5.6, 0], [5.6, -0.6]), thin(spikedStem(5.6, 10.4, 0.4), 0.75), capSerif(5.6, 1.0)],
    advance: 9.4,
  },
  { strokes: [S([3.4, 10], [0.9, 8.6], [0, 5], [0.9, 1.4], [3.4, 0], [5.9, 1.4], [6.8, 5], [5.9, 8.6], [3.4, 10], [0.9, 8.6])], advance: 10.2 },
  {
    strokes: [spikedStem(0.6), S([0.6, 10], [3.6, 10.1], [5.4, 9.0], [5.5, 7.0], [4.0, 5.5], [0.6, 5.4]), S([2.8, 5.4], [4.2, 2.6], [5.4, 0.3], [6.4, -1.6])],
    advance: 7.0,
  },
];

/** Two swashes under the word: a bold one from the clef's tail rising into a curl, and a hairline one looping under it. */
const swashes = (w: number): Stroke[] => [
  thin(S([1.0, -4.9], [5, -3.6], [w * 0.35, -3.0], [w * 0.7, -3.3], [w - 1.5, -3.9], [w + 0.7, -2.8], [w + 1.0, -1.1], [w - 0.1, -0.4], [w - 0.9, -1.3]), 0.75),
  thin(S([4.0, -5.6], [w * 0.3, -4.5], [w * 0.55, -4.9], [w * 0.62, -5.9], [w * 0.55, -6.4], [w * 0.5, -5.6], [w * 0.62, -4.6], [w * 0.85, -4.6], [w - 0.5, -5.2]), 0.32),
  blob(w - 0.2, -5.4, 0.45, 0.45, 0.78, 0.6),
  blob(3.4, -5.7, 0.4, 0.4, 0.78, 0.6),
];

/** Where the gold sparkles stand, in units, and how big each is. */
const SPARKLES: readonly [number, number, number][] = [
  [13.6, 13.2, 1.1],
  [33.6, 12.4, 0.8],
  [49.4, 11.8, 1.3],
  [-1.6, 6.0, 0.7],
];

export function gameTitleStrokes(): { strokes: Stroke[]; width: number } {
  const strokes: Stroke[] = [...CLEF_P];
  let x = 12.2;
  for (const l of LETTERS) {
    strokes.push(...l.strokes.map((st) => ({ ...st, pts: st.pts.map(([px, py]) => [px + x, py] as Pt) })));
    x += l.advance;
  }
  strokes.push(...swashes(x - 1.2));
  return { strokes, width: x };
}

const sparkleStrokes = (): Stroke[] =>
  SPARKLES.flatMap(([x, y, r]) => [thin(L([x - r, y], [x + r, y]), 0.35), thin(L([x, y - r * 1.4], [x, y + r * 1.4]), 0.35)]);

export const TITLE_PEN: Pen = { width: 2.1, thickness: 0.3, angle: 18, taper: 1.6 };

/** Forged brass: the reflection's tones from the bright sky above to the dark ground below, the slab's side, the
 * outline and the shadow. */
const BRASS = {
  sky: 0xfff0c0,
  high: 0xe6bc58,
  mid: 0xa8761c,
  horizon: 0x2e1803,
  ground: 0x8a5a16,
  deep: 0x4a2e08,
  glint: 0xfffcf0,
  sideNear: 0x7a4c12,
  sideFar: 0x2a1604,
  outline: 0x140a02,
  shadow: 0x0a0418,
  gold: 0xffe27a,
  goldEdge: 0x8a5a10,
};

/** How far each pixel of the mask (coverage over half) lies from its edge, in pixels (a chamfer distance). */
function edgeDistance(c: Float32Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  const big = 1e6;
  for (let i = 0; i < d.length; i++) d[i] = c[i]! > 0.5 ? big : 0;
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]!);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (d[i] === 0) continue;
      d[i] = Math.min(d[i]!, get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + 1.414, get(x + 1, y - 1) + 1.414);
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (d[i] === 0) continue;
      d[i] = Math.min(d[i]!, get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + 1.414, get(x - 1, y + 1) + 1.414);
    }
  // the edge itself sits between pixels: a pixel half covered is half a pixel in
  for (let i = 0; i < d.length; i++) d[i] = d[i]! > 0 ? d[i]! - 0.5 + c[i]! * 0.5 : c[i]! * 0.5;
  return d;
}

/** A box blur of radius `r` pixels, across then down. */
function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length),
    out = new Float32Array(src.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += src[y * w + Math.min(w - 1, Math.max(0, x + k))]!;
      tmp[y * w + x] = sum / (2 * r + 1);
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x]!;
      out[y * w + x] = sum / (2 * r + 1);
    }
  return out;
}

/** Smooth value noise: dents a smith's hammer leaves, `cell` pixels apart. */
function dents(x: number, y: number, cell: number): number {
  const gx = x / cell,
    gy = y / cell;
  const x0 = Math.floor(gx),
    y0 = Math.floor(gy);
  const fx = gx - x0,
    fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy);
  const v = (i: number, j: number) => hash(i * 92837111 + j * 689287499);
  const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx;
  const bottom = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
  return top + (bottom - top) * sy;
}

/** The brass's colour for a reflected ray going up by `e` (-1 down to 1 up): bright sky, a sharp dark horizon, warm ground. */
function brassReflection(e: number): number[] {
  const B = BRASS;
  if (e > 0.55) return mix(rgb(B.high), rgb(B.sky), Math.min(1, (e - 0.55) / 0.35));
  if (e > 0.08) return mix(rgb(B.mid), rgb(B.high), ((e - 0.08) / 0.47) ** 1.5);
  if (e > -0.06) return mix(rgb(B.horizon), rgb(B.mid), Math.max(0, (e + 0.06) / 0.14) ** 3);
  return mix(rgb(B.ground), rgb(B.deep), Math.min(1, (-0.06 - e) / 0.6));
}

/** The game's name, drawn and cast in forged brass, at a cap height of `capHeight` screen pixels. */
export function renderGameTitle(capHeight: number): LetteringPicture {
  const unit = capHeight / 10;
  const { strokes, width: w } = gameTitleStrokes();
  const lean = Math.tan((6 * Math.PI) / 180);
  const turn = ([x, y]: Pt): Pt => [x + lean * y, y];
  const slab = Math.max(3, Math.round(unit * 0.9)); // the slab's depth in pixels, down and to the left
  const outline = Math.max(1, unit * 0.1);
  const cast = slab + unit * 0.6;
  const margin = Math.ceil(cast + outline) + 2;
  const face = strokeCoverage(strokes, { unit, pen: TITLE_PEN, turn, endUnits: [w, 0], margin });
  const { width, height, coverage: c, origin, end } = face;
  const sparkle = strokeCoverage(sparkleStrokes(), { unit, pen: TITLE_PEN, turn, endUnits: [w, 0], margin });

  // the slab: the nearest step back along the depth that the face covers sets the side's colour
  const side = new Float32Array(width * height);
  const sideStep = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      for (let k = 1; k <= slab; k++) {
        const v = coverageAt(c, width, height, x + k, y - k);
        if (v > 0.02) {
          side[i] = Math.max(side[i]!, v);
          if (v > 0.5) {
            sideStep[i] = k / slab;
            break;
          }
        }
      }
    }
  const solid = new Float32Array(width * height);
  for (let i = 0; i < solid.length; i++) solid[i] = Math.max(c[i]!, side[i]!);
  const outer = morph(solid, width, height, outline, true);

  // each stroke is a forged rod: its height rises from the edge to a ridge along its middle, a little dented by the
  // hammer; the distance is smoothed so the rod's shine runs on without steps
  const dist = blur(blur(edgeDistance(c, width, height), width, height, Math.max(1, Math.round(unit * 0.15))), width, height, Math.max(1, Math.round(unit * 0.15)));
  const round = unit * 1.7;
  const relief = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const t = Math.min(1, dist[i]! / round);
      relief[i] = round * Math.sqrt(1 - (1 - t) * (1 - t)) + (dents(x, y, unit * 1.6) - 0.5) * unit * 0.045;
    }
  const view = [0, 0.22, 0.975]; // the eye a little below, so a flat face mirrors the bright sky
  const sun = [0.45, -0.62, 0.64]; // light from the upper right (screen y runs down)

  const rgba = layered(width, height, (x, y, i, over) => {
    over(rgb(BRASS.shadow), coverageAt(outer, width, height, x + cast - slab, y - (cast - slab)) * 0.55);
    over(rgb(BRASS.outline), outer[i]!);
    const n = grain(x, y) * 0.5;
    if (side[i]! > 0) {
      // the slab's side darkens with depth in filed bands, with a bright lip where it meets the face
      const band = Math.floor(sideStep[i]! * 4) / 4;
      const lip = sideStep[i]! < 1.5 / slab ? 0.5 : 0;
      const col = mix(mix(rgb(BRASS.sideNear), rgb(BRASS.sideFar), band * 0.8 + sideStep[i]! * 0.2), rgb(BRASS.high), lip);
      over(col.map((v) => v * (1 + n)), side[i]!);
    }
    const t = c[i]!;
    if (t > 0) {
      const hx = (coverageAt(relief, width, height, x + 1, y) - coverageAt(relief, width, height, x - 1, y)) / 2;
      const hy = (coverageAt(relief, width, height, x, y + 1) - coverageAt(relief, width, height, x, y - 1)) / 2;
      const len = Math.hypot(hx, hy, 1);
      const N = [-hx / len, -hy / len, 1 / len];
      const nv = N[0]! * view[0]! + N[1]! * view[1]! + N[2]! * view[2]!;
      const R = N.map((v, j) => 2 * nv * v - view[j]!);
      let col = brassReflection(-R[1]!);
      const spec = Math.max(0, R[0]! * sun[0]! + R[1]! * sun[1]! + R[2]! * sun[2]!) ** 28;
      col = mix(col, rgb(BRASS.glint), Math.min(1, spec * 2.2));
      over(col.map((v) => v * (1 + n)), t);
    }
    // the sparkles' picture has its own frame: line the two up by where each line starts
    const s = coverageAt(sparkle.coverage, sparkle.width, sparkle.height, x - origin.x + sparkle.origin.x, y - origin.y + sparkle.origin.y);
    if (s > 0) {
      over(rgb(BRASS.goldEdge), Math.min(1, s * 1.6));
      over(rgb(BRASS.gold), s);
    }
  });
  return { width, height, rgba, origin, end };
}
