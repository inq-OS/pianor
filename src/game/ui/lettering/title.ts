import type { Pt, Stroke } from './glyphs';
import { coverageAt, hash, morph, strokeCoverage, type LetteringPicture, type Pen } from './lettering';

/**
 * The game's name, drawn by hand rather than set in the lettering (d321), in the manner of the 1991 game's own title:
 * big red capitals cut as thick slabs (a lit face with an inline, a dark side running down and to the left, a black
 * outline and a cast shadow), stems that run out into spikes and curls, each capital its own size and tilt. The P is a
 * fat treble clef whose top loop is the P's bowl; the I is a note's stem with its head at the foot. Ornaments: two
 * swashes under the word, curls off the P, gold sparkles. Units: capitals 10 tall, the baseline at 0.
 */

const L = (...pts: Pt[]): Stroke => ({ pts, smooth: false });
const S = (...pts: Pt[]): Stroke => ({ pts, smooth: true });
const thin = (s: Stroke, weight: number): Stroke => ({ ...s, weight });

/** Moves, scales and tilts a letter about the middle of its foot, so every capital stands a little its own way. */
function pose(strokes: readonly Stroke[], dx: number, k: number, tilt: number, dy: number, cx: number): Stroke[] {
  const c = Math.cos((tilt * Math.PI) / 180),
    s = Math.sin((tilt * Math.PI) / 180);
  return strokes.map((st) => ({
    ...st,
    pts: st.pts.map(([x, y]) => {
      const u = (x - cx) * k,
        v = y * k;
      return [u * c - v * s + cx + dx, u * s + v * c + dy] as Pt;
    }),
  }));
}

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
/** A thin bar of a serif across a stem's top, curling up at its left end. */
const capSerif = (x: number, w = 1.2): Stroke => thin(S([x - w - 0.3, 11.0], [x - w, 10.3], [x, 10.35], [x + w, 10.6]), 0.55);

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

const LETTERS: readonly { strokes: Stroke[]; advance: number; k: number; tilt: number; dy: number; cx: number }[] = [
  // I: a note's stem, its head at the foot
  { strokes: [spikedStem(1.6, 10.4, 0.4), capSerif(1.6), blob(0.7, -0.2, 1.25, 0.85, 0.45, 0.95)], advance: 4.4, k: 1.04, tilt: -4, dy: 0.3, cx: 1.5 },
  // A: the right leg runs out into a curl
  {
    strokes: [
      thin(L([-0.3, -1.0], [0.5, 0], [3.4, 10.8]), 0.8),
      S([3.4, 10.8], [5.2, 4.0], [6.2, 0], [6.8, -1.6], [7.8, -1.9], [8.0, -1.0], [7.3, -0.8]),
      thin(S([1.6, 3.4], [3.2, 4.3], [5.2, 3.6]), 0.7),
    ],
    advance: 8.8,
    k: 1.1,
    tilt: 3,
    dy: -0.2,
    cx: 3.4,
  },
  // N: a flag curling off its top left
  {
    strokes: [
      thin(spikedStem(0.6, 10.0), 0.75),
      L([0.6, 10.3], [5.6, 0], [5.6, -0.6]),
      thin(spikedStem(5.6, 10.6, 0.4), 0.75),
      capSerif(5.6, 1.0),
      thin(S([0.6, 10.3], [-0.6, 11.4], [-1.4, 10.6], [-0.8, 9.8]), 0.5),
    ],
    advance: 8.4,
    k: 0.95,
    tilt: -3,
    dy: 0.5,
    cx: 3.0,
  },
  // O: squat and tipped like a whole note
  {
    strokes: [S([3.5, 9.6], [0.9, 8.4], [0, 4.8], [0.9, 1.2], [3.5, 0], [6.1, 1.2], [7.0, 4.8], [6.1, 8.4], [3.5, 9.6], [0.9, 8.4])],
    advance: 9.0,
    k: 0.92,
    tilt: -12,
    dy: 0.9,
    cx: 3.5,
  },
  // R: the leg kicks out and curls
  {
    strokes: [
      spikedStem(0.6),
      S([0.6, 10], [3.6, 10.1], [5.4, 9.0], [5.5, 7.0], [4.0, 5.5], [0.6, 5.4]),
      S([2.8, 5.4], [4.2, 2.6], [5.4, 0.3], [6.4, -1.2], [7.6, -1.6], [8.0, -0.6], [7.2, -0.2]),
    ],
    advance: 7.0,
    k: 1.06,
    tilt: 5,
    dy: -0.3,
    cx: 3.0,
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
  [12.2, 13.0, 1.1],
  [30.5, 12.4, 0.8],
  [45.5, 11.6, 1.3],
  [-1.6, 6.0, 0.7],
];

export function gameTitleStrokes(): { strokes: Stroke[]; width: number } {
  const strokes: Stroke[] = [...CLEF_P];
  let x = 11.0;
  for (const l of LETTERS) {
    strokes.push(...pose(l.strokes, x, l.k, l.tilt, l.dy, l.cx));
    x += l.advance;
  }
  strokes.push(...swashes(x - 1.2));
  return { strokes, width: x };
}

const sparkleStrokes = (): Stroke[] =>
  SPARKLES.flatMap(([x, y, r]) => [thin(L([x - r, y], [x + r, y]), 0.35), thin(L([x, y - r * 1.4], [x, y + r * 1.4]), 0.35)]);

export const TITLE_PEN: Pen = { width: 2.1, thickness: 0.3, angle: 18, taper: 1.6 };

/** The title's colours: the face (lit and shaded), the inline, the slab's side from near to far, outline, shadow, gold. */
const COLOURS = {
  face: 0xe03a1e,
  faceShade: 0xa81a10,
  faceLight: 0xff8a5a,
  inline: 0xffd0a0,
  sideNear: 0x8a140c,
  sideFar: 0x3a0604,
  outline: 0x120404,
  shadow: 0x0a0418,
  gold: 0xffe27a,
  goldEdge: 0x8a5a10,
};

const rgb = (v: number): [number, number, number] => [(v >> 16) & 255, (v >> 8) & 255, v & 255];
const mix = (p: readonly number[], q: readonly number[], u: number) => p.map((v, j) => v + (q[j]! - v) * u);

/** The game's name, drawn and painted, at a cap height of `capHeight` screen pixels. */
export function renderGameTitle(capHeight: number): LetteringPicture {
  const unit = capHeight / 10;
  const { strokes, width: w } = gameTitleStrokes();
  const lean = Math.tan((6 * Math.PI) / 180);
  const turn = ([x, y]: Pt): Pt => [x + lean * y, y];
  const slab = Math.max(3, Math.round(unit * 1.1)); // the slab's depth in pixels, down and to the left
  const outline = Math.max(1, unit * 0.12);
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
  // the inline: a thin light line inside each thick stroke
  const inset = morph(c, width, height, unit * 0.42, false);
  const inset2 = morph(inset, width, height, Math.max(0.8, unit * 0.09), false);

  const rgba = new Uint8ClampedArray(width * height * 4);
  const k = unit * 0.45,
    l = unit * 0.35;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      const over = (col: readonly number[], t: number) => {
        if (t <= 0) return;
        r = r * (1 - t) + col[0]! * t;
        g = g * (1 - t) + col[1]! * t;
        b = b * (1 - t) + col[2]! * t;
        a = a * (1 - t) + t;
      };
      over(rgb(COLOURS.shadow), coverageAt(outer, width, height, x + cast - slab, y - (cast - slab)) * 0.55);
      over(rgb(COLOURS.outline), outer[i]!);
      const grain = (hash(x * 73856093 + y * 19349663) - 0.5) * 0.14 + (hash((x >> 2) * 83492791 + (y >> 2) * 297121507) - 0.5) * 0.1;
      if (side[i]! > 0) {
        // the side darkens with depth, in hand-laid bands
        const band = Math.floor(sideStep[i]! * 4) / 4;
        over(mix(rgb(COLOURS.sideNear), rgb(COLOURS.sideFar), band * 0.85 + sideStep[i]! * 0.15).map((v) => v * (1 + grain)), side[i]!);
      }
      const t = c[i]!;
      if (t > 0) {
        const sh = 1 - coverageAt(c, width, height, x - k, y + k);
        const li = (1 - coverageAt(c, width, height, x + l, y - l)) * (1 - sh);
        // the face warms toward its top, as a painted title does
        const up = Math.max(0, Math.min(1, (origin.y - y) / (10 * unit)));
        let col = mix(mix(rgb(COLOURS.face), rgb(COLOURS.faceShade), 0.35 * (1 - up)), rgb(COLOURS.faceLight), 0.25 * up);
        col = mix(col, rgb(COLOURS.faceShade), Math.min(1, sh * 0.9));
        col = mix(col, rgb(COLOURS.faceLight), Math.min(1, li * 0.75));
        over(col.map((v) => v * (1 + grain)), t);
        const inl = inset[i]! - inset2[i]!;
        if (inl > 0) over(rgb(COLOURS.inline), inl * 0.8);
      }
      // the sparkles' picture has its own frame: line the two up by where each line starts
      const s = coverageAt(sparkle.coverage, sparkle.width, sparkle.height, x - origin.x + sparkle.origin.x, y - origin.y + sparkle.origin.y);
      if (s > 0) {
        over(rgb(COLOURS.goldEdge), Math.min(1, s * 1.6));
        over(rgb(COLOURS.gold), s);
      }
      rgba[i * 4] = a > 0 ? r / a : 0;
      rgba[i * 4 + 1] = a > 0 ? g / a : 0;
      rgba[i * 4 + 2] = a > 0 ? b / a : 0;
      rgba[i * 4 + 3] = a * 255;
    }
  return { width, height, rgba, origin, end };
}
