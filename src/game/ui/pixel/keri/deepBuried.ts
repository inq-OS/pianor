import { clamp01, smoothstep } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './deepInks.ts';
import { DEEP_W, paintSlab, type Point, type Put, type Slab } from './deepRock.ts';
import { shade } from './deepWater.ts';
import { blows, face } from './hutRoom.ts';
import { RINGS } from './hutRunes.ts';

/**
 * What lies on the bed (`deepAbove.ts`): a boulder like the one under the docks hut, a broad cap on a thick stem, rolled over on
 * its side and half gone in the silt. Its flat carved top looks at the viewer with the rings of the hut's floor (`hutRunes.ts`):
 * the same distances, cut by the same hand; but in the middle, where the docks have their spiral, stands another sign.
 */

/** The carved top on the picture: its middle, how long its far-reaching axis is (fine pixels), how much the other is foreshortened, and which way it leans. */
const FACE = { x: 292, y: 184, metre: 39, squash: 0.78, lean: 0.95 } as const;
const C = Math.cos(FACE.lean), S = Math.sin(FACE.lean), METRE = FACE.metre;

/** The place on the carved top under a pixel, in metres from its middle. */
const onTop = (x: number, y: number): Point => { const dx = x - FACE.x, dy = y - FACE.y; return [(dx * C + dy * S) / METRE, (dy * C - dx * S) / (METRE * FACE.squash)]; };
/** Where a place round the top lies on the picture: 0 is its low right end, a quarter on the low left, a half the upper left, three quarters where the boulder goes back; `r` in metres. */
const round = (turn: number, r: number): Point => { const a = r * METRE * Math.cos(turn), b = r * METRE * FACE.squash * Math.sin(turn); return [FACE.x + a * C - b * S, FACE.y + a * S + b * C]; };
/** How far out the top is carved flat, in metres; beyond it the boulder is raw. */
const flat = (turn: number): number => 1.74 + 0.2 * (noise2(turn * 1.9 + 9, 3, 1104) - 0.5) + 0.19 * (noise2(turn * 6 + 40, 5, 1105) - 0.5) - 0.3 * Math.exp(-(((turn - 4.5) / 0.15) ** 2)) - 0.12 * Math.exp(-(((turn - 3.62) / 0.1) ** 2));

/** The sign in the middle, in metres: an arch over a dot. AX-3 provisional: it is a music sign, the hold, and may be taken for an eye. */
const ARCH = 0.36, DOT = 0.1;
function sign(u: number, v: number): number {
  const c = Math.cos(FACE.lean - 0.1), s = Math.sin(FACE.lean - 0.1), x = u * c - v * s, y = u * s + v * c + 0.0, r = Math.hypot(x, y - 0.12);
  const foot = Math.min(Math.hypot(x - ARCH, y - 0.12), Math.hypot(x + ARCH, y - 0.12)), wide = 0.036 + 0.036 * clamp01((0.12 - y) / ARCH);
  return Math.min((y < 0.12 ? Math.abs(r - ARCH) : foot) - wide, Math.hypot(x, y - 0.02) - DOT);
}
/** Whether a place on the top is cut away. The two inmost rings of the hut are left out: the sign takes their room. */
function cut(u: number, v: number): boolean {
  const r = Math.hypot(u, v), turn = Math.atan2(v, u);
  if (r < 0.58) return sign(u, v) < 0.012 * (noise2(u * 24, v * 24, 201) - 0.5);
  return RINGS.some((ring, i) => i > 1 && Math.abs(r - ring - 0.008 * Math.sin(turn * 3 + i * 2) - 0.004 * Math.sin(turn * 11 + i)) < 0.011 + 0.014 * noise2(u * 5, v * 5, 147));
}

/** The carved top: hacked flat, never smoothed, its faces a little askew, the pick's strokes all one way within each. */
function carvedTop(put: Put): void {
  for (let y = FACE.y - 90; y <= FACE.y + 90; y++) for (let x = FACE.x - 90; x <= FACE.x + 90; x++) {
    const [u, v] = onTop(x, y), r = Math.hypot(u, v), turn = Math.atan2(v, u), out = flat(turn < 0 ? turn + 2 * Math.PI : turn) - r;
    if (out < 0) continue;
    const f = face(u, v, 0.7), way = 0.5 + 1.1 * hash2(f.id, 1, 1110), c = Math.cos(way), s = Math.sin(way), stroke = noise2((f.dx * c + f.dz * s) * 17 + 40, (f.dz * c - f.dx * s) * 4 + 40, 1111) - 0.5;
    const crack = Math.abs(noise2(u * 0.8 + 7, v * 0.8 + 0.3 * noise2(u * 4 + 9, v * 4 + 9, 150), 151) - 0.5);
    let t = 0.62 + 0.2 * (hash2(f.id, 2, 1110) - 0.5) + 0.34 * stroke + 0.05 * blows(f) - 0.09 * ((x - FACE.x) / 60);
    // the raw rim stands a finger's breadth proud on the lit side and throws its shade in
    if (out < 0.03 && (turn > 0 || noise2(x / 5, y / 7, 1119) > 0.62)) t = 0.04; else if (out < 0.1 && x + y < FACE.x + FACE.y - 30) t -= 0.26; else if (out < 0.09) t += 0.14;
    if (crack < 0.009 && noise2(u * 1.6 + 30, v * 1.6 + 30, 1121) > 0.46) t -= 0.36;
    let hit = 0, lip = 0;
    for (const a of [-0.33, 0, 0.33]) for (const b of [-0.33, 0, 0.33]) { const p = onTop(x + a, y + b), q = onTop(x + a - 1, y + b - 1); if (cut(p[0], p[1])) hit++; if (cut(q[0], q[1])) lip++; }
    // the sea has worn the rings until they are barely a hint, all but lost here and there; the sign has held a little better
    const left = r < 0.58 ? 0.3 : 0.07 + 0.11 * smoothstep(0.34, 0.62, noise2(u * 1.3 + 21, v * 1.3 + 21, 1120));
    if (hit >= 4) t -= left; else if (hit >= 2) t -= 0.5 * left; else if (lip >= 4) t += 0.35 * left;
    const green = hit < 2 && noise2(u * 1.1 + 11, v * 1.1 + 9, 1112) + 0.4 * stroke + 0.12 * (r - 1.2) > 0.76, blue = noise2(u * 1.1 + 5, v * 1.1 + 30, 1116) + 0.7 * stroke > 0.72;
    put(x, y, of(green ? F.teal : blue ? F.reef : F.pearl, clamp01(Math.round((green ? t - 0.06 : t) * 11) / 11)));
  }
}

/** The raw rock round the top, from its low left end over the upper left to the low right: from, to, how far out (metres), how light its lit plane and its dark one. */
const RAW = [[3.9, 4.8, 2.2, 0.5, 0.24], [1.5, 2.45, 2.16, 0.42, 0.2], [2.3, 3.2, 2.28, 0.56, 0.26], [3.05, 4.05, 2.14, 0.58, 0.28]] as const;
/** The boulder behind its top, a hump of slabs going down into the silt. */
const HUMP: readonly Slab[] = [
  { lit: [[244, 150], [290, 122], [350, 112], [410, 130], [448, 196]], low: [[262, 214], [310, 236], [366, 240], [420, 238], [452, 228]], top: 0.3, shade: 0.12, plane: 0.4, teal: 0.2, cracks: 0 },
  { lit: [[318, 190], [350, 182], [386, 192], [420, 196], [446, 216]], low: [[330, 250], [370, 252], [404, 250], [430, 248], [450, 242]], top: 0.34, shade: 0.12, plane: 0.36, teal: 0.2, cracks: 2 },
  { lit: [[322, 146], [356, 138], [398, 136], [436, 154], [459, 204]], low: [[326, 204], [360, 192], [394, 208], [426, 206], [451, 226]], top: 0.46, shade: 0.17, plane: 0.36, teal: 0.3, cracks: 2 },
  { lit: [[296, 116], [330, 98], [372, 97], [404, 112], [424, 138]], low: [[312, 152], [346, 148], [378, 164], [402, 172], [425, 164]], top: 0.62, shade: 0.26, plane: 0.5, teal: 0.34, cracks: 2 },
];
/** Pieces that broke off when it rolled. */
const PIECES: readonly Slab[] = [
  { lit: [[196, 244], [206, 232], [220, 230], [232, 242]], low: [[198, 256], [208, 260], [222, 260], [233, 254]], top: 0.5, shade: 0.16, plane: 0.42, teal: 0.3, cracks: 0 },
  { lit: [[466, 214], [474, 206], [486, 206], [496, 216]], low: [[468, 226], [476, 230], [486, 230], [496, 226]], top: 0.4, shade: 0.1, plane: 0.36, teal: 0.2, cracks: 0 },
];

/** Lays the boulder on the bed and the silt back over it. */
export function sunkenBoulder(put: Put, out: Uint8Array): void {
  // it shades the sand to its right, and a little of it all round its foot
  shade(out, 446, 230, 66, 17, 0.5); shade(out, 318, 238, 118, 12, 0.24);
  const was = out.slice(), run = F.deep;
  HUMP.forEach((s, k) => paintSlab(put, s, 210 + k));
  RAW.forEach(([from, to, far, top, dark], k) => {
    const arc = (r: number, worn: number): Point[] => Array.from({ length: 6 }, (_, i) => round(from + ((to - from) * i) / 5, r + worn * (hash2(i, k, 1117) - 0.5)));
    paintSlab(put, { lit: arc(far, 0.13), low: arc(1.6, 0), top, shade: dark, plane: 0.5, teal: 0.26, cracks: 1 }, 220 + k);
  });
  carvedTop(put);
  PIECES.forEach((s, k) => paintSlab(put, s, 230 + k));
  // the silt lies against it in drifts: it comes up over the low right of the rings
  const line = (x: number): number => 238 - 27 * Math.exp(-(((x - 334) / 27) ** 2)) - 13 * Math.exp(-(((x - 272) / 24) ** 2)) - 9 * Math.exp(-(((x - 236) / 16) ** 2)) - 8 * Math.exp(-(((x - 392) / 13) ** 2)) - 19 * Math.exp(-(((x - 440) / 24) ** 2)) + 12 * (noise2(x / 24, 4, 1113) - 0.5) + 4 * (noise2(x / 6, 5, 1113) - 0.5);
  for (let x = 170; x < 510; x++) for (let y = 60, top = line(x); y < 290; y++) {
    const i = y * DEEP_W + x, d = y - top, k = run.indexOf(was[i]!);
    const film = d < 0 && noise2(x / 11 + 3, y / 1.7, 1114) > 0.6 + 0.016 * -d;
    if (k < 0 || (d < 0 && !film) || (out[i] === was[i] && d > 26)) continue;
    if (film && out[i] === was[i]) continue;
    const lift = film ? -0.6 : 2.2 * Math.exp(-d / 2.4) - 1.7 * Math.exp(-(((d - 13) / 5.5) ** 2)) * noise2(x / 18, 7, 1118) * 1.6;
    out[i] = run[Math.round(Math.max(Math.min(3, k), Math.min(run.length - 1, k + lift)))]!;
  }
}
