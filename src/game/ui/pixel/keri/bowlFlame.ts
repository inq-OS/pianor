import { hash2, noise2 } from '../paint/noise.ts';

/**
 * The fire in a pan held high (the pier's statue holds it over her head, so the eye looks up at it from below and never
 * into the bowl). Pan and fire are one sphere: the pan is its bottom slice, the fire the rest. The wind comes in over the
 * upwind rim, runs along the inside of the bowl and leaves at the far rim, and the fire follows the same circle: one
 * flame climbs the far side, arches over the crown along the sphere and ends upwind in a sharp point, where the wind
 * comes in. Billows ride its outer edge with the flow. Inside the wrap a few fire-clouds roll, each its own rolled head
 * with a curl, as a cloud's are (art direction rule 13): flat bands, no outline, sky between them and the flame. The
 * point grows, tears off a small curl that drifts away upwind, cooling until it is gone, and grows again; sparks leave
 * it on the same eddy. Pure, from the time and a seed (d156, d314). Fine pixels.
 */

/** A fire pan seen from below: its middle, the row of its rim, its half width, how deep its belly looks under the lip (seen from below, so foreshortened), and how thick the lip is. */
export interface FirePan {
  cx: number;
  rim: number;
  half: number;
  depth: number;
  lip: number;
}

/** The grid the fire and its pan are drawn on. */
export const FLAME_GRID = { w: 72, h: 64 } as const;

/** The pan: wide, its belly a slice of the fire's sphere. */
export const FIRE_PAN: FirePan = { cx: 34, rim: 50, half: 19, depth: 4, lip: 2 };

/** The fire and its pan at one moment: a tone for each pixel of `FLAME_GRID`. */
export interface FlameFrame {
  /** The fire: 0 clear, 1 to 6 the fire's run (`EMBER` in `keriPalette.ts`), dark to light. */
  fire: Uint8Array;
  /** The pan: 0 none, 1 to 4 its iron dark to light, 5 and 6 its iron lit warm by the fire. */
  pan: Uint8Array;
}

type P = readonly [number, number];

/** The sphere's radius over the pan's half width: the pan is the slice of the sphere under its rim. */
const SPHERE = 1.16;
/** How long the flow takes once round the wrap, ms: billows and clouds ride it. */
const FLOW_MS = 4200;
/** How long the point takes to grow and tear off a curl, ms, and how long the torn curl lives. */
const SHED_MS = 2900, PUFF_MS = 1500;

const smooth = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const wrap1 = (v: number): number => ((v % 1) + 1) % 1;

interface Canvas {
  w: number;
  h: number;
  fire: Uint8Array;
}

/** What the parts of one moment's fire share. */
interface Fire {
  c: Canvas;
  pan: FirePan;
  t: number;
  seed: number;
  sway: (k: number, pace: number) => number;
  /** The sphere's radius and middle, and the angle of the far rim on it. */
  Rs: number;
  S: P;
  aRim: number;
  /** How far round the flow has turned, in whole turns of `FLOW_MS`. */
  flow: number;
  /** The pan's size over the one the fire was drawn for. */
  sc: number;
}

/** Marks a round dot of radius `r` at (`x`, `y`) in `mask`. */
function dot(c: Canvas, mask: Uint8Array, x: number, y: number, r: number): void {
  for (let j = Math.floor(y - r); j <= Math.ceil(y + r); j++) for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) {
    if (i < 0 || j < 0 || i >= c.w || j >= c.h) continue;
    const dx = i + 0.5 - x, dy = j + 0.5 - y;
    if (dx * dx + dy * dy <= r * r + 0.05) mask[j * c.w + i] = 1;
  }
}

/** For each pixel of a mask, how many pixels in from its edge it lies (1 on the edge, at most 8); 0 outside. */
function depthIn(mask: Uint8Array, w: number, h: number): Uint8Array {
  const d = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (mask[i]) d[i] = 255;
  for (let pass = 1; pass <= 8; pass++) {
    const next = d.slice();
    for (let i = 0; i < w * h; i++) {
      if (d[i] !== 255) continue;
      const x = i % w, y = (i - x) / w;
      const n = (xx: number, yy: number) => (xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : d[yy * w + xx]!);
      if (Math.min(n(x + 1, y), n(x - 1, y), n(x, y + 1), n(x, y - 1)) === pass - 1) next[i] = pass;
    }
    d.set(next);
  }
  for (let i = 0; i < w * h; i++) if (d[i] === 255) d[i] = 8;
  return d;
}

/** Lays a part over the fire in flat bands from its own edge: its rim `rim`, a step hotter each pixel in, at most `top`. */
function layBands(c: Canvas, mask: Uint8Array, rim: number, top: number): Uint8Array {
  const d = depthIn(mask, c.w, c.h);
  for (let i = 0; i < c.w * c.h; i++) if (d[i]) c.fire[i] = Math.min(top, rim + (d[i]! >= 4 ? 3 : d[i]! - 1));
  return d;
}

/**
 * A stroke that comes in along `lead` and rolls up round `at`: it winds in from radius `r` at angle `from`, `turns`
 * times the way the flow turns, fattening from `thin` at its tail to `mid` where it starts to roll and to a solid head;
 * `curl` is its soft line, laid inside the head.
 */
function curlStroke(lead: readonly P[], at: P, r: number, from: number, turns: number, thin: number, mid: number): { pts: P[]; girth: number[]; curl: P[]; head: { at: P; r: number } } {
  const start: P = [at[0] + r * Math.cos(from), at[1] + r * Math.sin(from)];
  const knots = [...lead, start];
  const pts: P[] = [], girth: number[] = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const p0 = knots[Math.max(0, i - 1)]!, p1 = knots[i]!, p2 = knots[i + 1]!, p3 = knots[Math.min(knots.length - 1, i + 2)]!;
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.4));
    for (let j = 0; j < n; j++) {
      const u = j / n, u2 = u * u, u3 = u2 * u;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const leadN = pts.length;
  for (let q = 0; q < leadN; q++) girth.push(thin + (mid - thin) * smooth(q / leadN));
  const curl: P[] = [];
  const n = Math.ceil(turns * 90);
  for (let q = 0; q <= n; q++) {
    const u = q / n, rr = r * (1 - 0.92 * u), a = from - u * turns * 2 * Math.PI;
    pts.push([at[0] + rr * Math.cos(a), at[1] + rr * Math.sin(a)]);
    // it fattens as it rolls in until its turns close into one solid head
    girth.push(mid + (r * 1.15 - mid) * smooth(u / 0.6));
    const cr = r * 0.6 * (1 - 0.85 * u), ca = a + 0.35;
    if (u > 0.1 && u < 0.85) curl.push([at[0] + cr * Math.cos(ca), at[1] + cr * Math.sin(ca)]);
  }
  return { pts, girth, curl, head: { at, r: r * 1.05 } };
}

/** The wrapping flame's centre line from the far rim over the crown to its point, round the sphere at `S` of radius `Rs`. */
function wrapPath(S: P, Rs: number, aRim: number, aTip: number, flick: number, girthAt: (u: number) => number): P[] {
  const out: P[] = [];
  const n = 160;
  for (let q = 0; q <= n; q++) {
    const u = q / n, a = aRim + (aTip - aRim) * u;
    // its outer edge runs on the sphere; past the crown the point lifts off it and flicks out
    const rr = Rs - girthAt(u) / 2 + (u > 0.8 ? flick * ((u - 0.8) / 0.2) ** 2 : 0);
    out.push([S[0] + rr * Math.cos(a), S[1] + rr * Math.sin(a)]);
  }
  return out;
}

/**
 * The fire in `pan` at `t` ms, the wind blowing `way` (1 to the right: it comes in over the left rim, the flame climbs
 * the right side and arches back over to the left).
 */
export function bowlFlameAt(t: number, pan: FirePan = FIRE_PAN, way: 1 | -1 = 1, seed = 0): FlameFrame {
  const { w, h } = FLAME_GRID;
  const c: Canvas = { w, h, fire: new Uint8Array(w * h) };
  const sway = (k: number, pace: number) => (noise2(t / pace + k * 3.1, k, 1300 + seed) - 0.5) * 2;
  // everything is worked out for the wind blowing right and turned at the end
  const Rs = pan.half * SPHERE * (1 + 0.025 * sway(1, 1700));
  const S: P = [pan.cx, pan.rim - Math.sqrt(Rs * Rs - pan.half * pan.half)];
  const f: Fire = { c, pan, t, seed, sway, Rs, S, aRim: Math.atan2(pan.rim - S[1], pan.half), flow: t / FLOW_MS, sc: pan.half / 19 };
  bed(f);
  innerCurls(f);
  const { path, shed } = wrapFlame(f);
  shedCurl(c, path[path.length - 1]!, shed, sway(23, 600), f.sc);
  sparks(c, path, t, seed, sway, f.sc);
  const panTones = paintPan(c, pan, S, sway(30, 400));
  return way < 0 ? { fire: mirror(c.fire, w, h, pan.cx), pan: mirror(panTones, w, h, pan.cx) } : { fire: c.fire, pan: panTones };
}

/** The bed: low licks along the bowl's mouth leaning downwind, taller toward the far rim. */
function bed(f: Fire): void {
  const { c, pan, t } = f;
  const { w } = c;
  // the bed: the bowl is full of fire, low licks along its mouth leaning downwind, taller toward the far rim
  for (let x = Math.ceil(pan.cx - pan.half + 1); x <= Math.floor(pan.cx + pan.half - 1); x++) {
    const u = (x - (pan.cx - pan.half)) / (2 * pan.half);
    const wave = 0.5 + 0.5 * Math.sin(x * 1.5 - t / 170);
    const tall = (1 + 2 * u) * (0.4 + 0.6 * wave);
    for (let k = 0; k < tall; k++) {
      const y = pan.rim - 1 - k, xx = Math.round(x + k * 0.5);
      if (y >= 0 && xx < w) c.fire[y * w + xx] = k >= tall - 1.2 ? 3 : k >= tall - 2.4 ? 4 : 5;
    }
  }

}

/** Inside the wrap: the wind's path rolled up into two stacked curls (see the comment within). */
function innerCurls(f: Fire): void {
  const { c, pan, sway, Rs, S, flow, sc } = f;
  // inside, the wind's own path rolled up as the clouds' strokes are (rule 13): one stroke comes in over the upwind rim
  // with a fine point, runs along the bowl, climbs the far side under the flame and rolls over, as the flame does, into
  // a solid head under the crown; under it a second, smaller stroke leaves its climb and rolls up the same way. Each
  // head is solid with its curl a soft line inside; the whole fire turns one way
  {
    const rim = pan.rim - 3.2;
    const U: P = [S[0] + 0.2 * Rs + 0.4 * sway(80, 1500), S[1] - 0.36 * Rs + 0.4 * sway(81, 1400)];
    const L: P = [S[0] + 0.18 * Rs + 0.4 * sway(82, 1300), S[1] + 0.13 * Rs + 0.3 * sway(83, 1200)];
    const rU = Rs * (0.36 + 0.02 * sway(84, 1000)), rL = Rs * (0.26 + 0.02 * sway(85, 900));
    const spinU = -flow * 2 * Math.PI * 0.35, spinL = -flow * 2 * Math.PI * 0.45;
    const strokeA = curlStroke(
      [[S[0] - 0.72 * Rs, rim + 0.5], [S[0] - 0.3 * Rs, rim - 0.8 + 0.6 * sway(86, 700)], [S[0] + 0.2 * Rs, rim - 1.2 + 0.6 * sway(87, 800)], [S[0] + 0.52 * Rs, S[1] + 0.1 * Rs]],
      U, rU, 0.55 + spinU, 1.15, 0.6 * sc, 5 * sc,
    );
    const strokeB = curlStroke([[S[0] + 0.5 * Rs, S[1] - 0.1 * Rs], [S[0] + 0.3 * Rs, L[1] - rL * 1.05]], L, rL, -1.75 + spinL, 1.05, 1 * sc, 3 * sc);
    for (const stroke of [strokeA, strokeB]) layCurlStroke(c, stroke);
  }

}

/** The flame that wraps the fire, from the far rim over the crown to its point; gives its centre line and where the point is in its shedding. */
function wrapFlame(f: Fire): { path: P[]; shed: number } {
  const { c, t, seed, sway, Rs, S, aRim, flow, sc } = f;
  const { w, h } = c;
  // the wrapping flame: thick where it climbs the far side, thinning over the crown to a sharp point upwind
  const shed = wrap1(t / SHED_MS + hash2(1, seed, 1320));
  const grow = smooth(Math.min(1, shed / 0.85));
  const aTip = -Math.PI + 0.45 - 0.35 * grow + 0.08 * sway(21, 800);
  const girthAt = (u: number) => (u < 0.4 ? 6.5 : 6.5 * (1 - (u - 0.4) / 0.6) ** 0.8 + 0.4) * sc;
  const path = wrapPath(S, Rs, aRim, aTip, (2.5 + 1.2 * sway(22, 900)) * sc, girthAt);
  const wrap = new Uint8Array(w * h);
  path.forEach(([x, y], q) => dot(c, wrap, x, y, girthAt(q / (path.length - 1)) / 2));
  // billows ride its outer edge with the flow, born at the far rim and carried over the crown
  for (let k = 0; k < 6; k++) {
    const u = wrap1(k / 6 + flow);
    if (u > 0.78) continue;
    const p = path[Math.floor(u * (path.length - 1))]!;
    const out = Math.atan2(p[1] - S[1], p[0] - S[0]);
    const r = (1.2 + 1.8 * Math.sin(Math.PI * u / 0.78)) * sc;
    dot(c, wrap, p[0] + (girthAt(u) / 2 - r * 0.4) * Math.cos(out), p[1] + (girthAt(u) / 2 - r * 0.4) * Math.sin(out), r);
  }
  // a cool seam where the flame lies over a cloud, so the wrap reads
  for (let i = w; i < w * (h - 1); i++) {
    if (wrap[i] || !c.fire[i]) continue;
    if (wrap[i - 1] || wrap[i + 1] || wrap[i - w] || wrap[i + w]) c.fire[i] = 2;
  }
  const wd = layBands(c, wrap, 3, 6);
  // the point cools: the last of it is the fire's outer colours only
  path.forEach(([x, y], q) => {
    const u = q / (path.length - 1);
    if (u < 0.72) return;
    const i = Math.round(y) * w + Math.round(x), cap = u > 0.9 ? 3 : 4;
    for (const j of [i, i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < w * h && wd[j]) c.fire[j] = Math.min(c.fire[j]!, cap);
  });

  return { path, shed };
}

/** Lays a rolled stroke over the fire in flat bands from its edge, its head pale on top and shaded under, its curl a soft line. */
function layCurlStroke(c: Canvas, stroke: ReturnType<typeof curlStroke>): void {
  const { w, h } = c;
  const m = new Uint8Array(w * h);
  stroke.pts.forEach(([x, y], q) => dot(c, m, x, y, stroke.girth[q]! / 2));
  // inside the fire one stroke lies over another with a soft seam, not a dark one
  for (let i = w; i < w * (h - 1); i++) if (!m[i] && c.fire[i]! > 3 && (m[i - 1] || m[i + 1] || m[i - w] || m[i + w])) c.fire[i] = 3;
  const d = layBands(c, m, 3, 6);
  // pale on top and shaded underneath, in flat tones, as a cloud's head is
  const { at: hc, r: hr } = stroke.head;
  for (let y = Math.floor(hc[1]); y <= Math.ceil(hc[1] + hr); y++) for (let x = Math.floor(hc[0] - hr); x <= Math.ceil(hc[0] + hr); x++) {
    const i = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || d[i]! < 2) continue;
    const dx = x + 0.5 - hc[0], dy = y + 0.5 - hc[1];
    if (dx * dx + dy * dy < hr * hr && dy > 0.3 * hr + 0.25 * dx) c.fire[i] = Math.max(4, c.fire[i]! - 1);
  }
  // the head's curl, a soft line a step cooler, under one turn
  for (const [x0, y0] of stroke.curl) {
    const x = Math.floor(x0), y = Math.floor(y0), i = y * w + x;
    if (x >= 0 && y >= 0 && x < w && y < h && d[i]! >= 3) c.fire[i] = Math.max(4, Math.min(c.fire[i]!, 6) - 1);
  }
}

/** The curl torn off the point a moment ago: a little comma drifting up and upwind, smaller and cooler until it is gone. */
function shedCurl(c: Canvas, tip: P, shed: number, drift: number, s: number): void {
  const age = shed * SHED_MS;
  if (age >= PUFF_MS) return;
  const v = age / PUFF_MS;
  const head: P = [tip[0] - (2 + 7 * v) * s, tip[1] - (3 + 8 * v) * s + 1.5 * drift];
  const r = (1.9 - 1.1 * v) * s;
  const m = new Uint8Array(c.w * c.h);
  dot(c, m, head[0], head[1], r);
  for (let q = 0; q <= 8; q++) {
    const u = q / 8, a = 0.6 + u * 1.6;
    dot(c, m, head[0] + (r + u * 2.5 * s) * Math.cos(a) * 0.9, head[1] + (r * 0.4 + u * 1.5 * s) * Math.sin(a), r * (1 - u) * 0.8);
  }
  const tone = Math.max(1, 4 - Math.floor(v * 3.2));
  for (let i = 0; i < c.w * c.h; i++) if (m[i] && !c.fire[i]) c.fire[i] = tone;
}

/** Sparks leave the flame's point on the same eddy, up and upwind, cooling as they go: sharp single pixels. */
function sparks(c: Canvas, path: readonly P[], t: number, seed: number, sway: (k: number, pace: number) => number, s: number): void {
  for (let k = 0; k < 14; k++) {
    const span = 1300 + 900 * hash2(k, seed, 1310);
    const v = t / span + hash2(k, seed, 1311), n = Math.floor(v), u = v - n;
    const from = path[Math.floor((path.length - 1) * (0.6 + 0.4 * hash2(k, n + seed, 1315)))]!;
    const x = Math.round(from[0] - u * (5 + 9 * hash2(k, n + seed, 1312)) * s + 1.4 * sway(40 + k, 500));
    const y = Math.round(from[1] - u * (6 + 10 * hash2(k, n + seed, 1313)) * s);
    if (x < 0 || y < 0 || x >= c.w || y >= c.h || c.fire[y * c.w + x]) continue;
    c.fire[y * c.w + x] = Math.max(1, 5 - Math.floor(u * 4));
  }
}

/** The pan in front, its belly a slice of the sphere seen from below; it hides the fire at and under its rim, and the fire lights its rim. */
function paintPan(c: Canvas, pan: FirePan, S: P, flicker: number): Uint8Array {
  const { w, h } = c;
  const tones = new Uint8Array(w * h);
  for (let y = pan.rim; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    c.fire[i] = 0;
    const lipRow = y - pan.rim, dx = (x + 0.5 - pan.cx) / pan.half;
    if (Math.abs(dx) > 1 + 0.5 / pan.half) continue;
    if (lipRow < pan.lip) {
      tones[i] = lipRow === 0 ? 3 : 2;
      continue;
    }
    const belly = pan.lip + pan.depth * Math.sqrt(Math.max(0, 1 - dx * dx));
    if (lipRow >= belly) continue;
    const down = (lipRow - pan.lip) / Math.max(1, belly - pan.lip);
    tones[i] = lipRow >= belly - 1 ? 1 : dx > 0.3 && down < 0.5 ? 3 : dx < -0.7 ? 1 : 2;
  }
  const glow = 0.75 + 0.25 * flicker;
  for (let x = 0; x < w; x++) {
    const i = pan.rim * w + x;
    if (!tones[i]) continue;
    const near = (1 - Math.abs(x - S[0]) / (pan.half * 1.1)) * glow;
    if (near > 0.5) tones[i] = 6;
    else if (near > 0.2) tones[i] = 5;
  }
  return tones;
}

/** A grid turned left for right about the column `cx`. */
function mirror(a: Uint8Array, w: number, h: number, cx: number): Uint8Array {
  const o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xx = 2 * cx - x;
    if (xx >= 0 && xx < w) o[y * w + xx] = a[y * w + x]!;
  }
  return o;
}
