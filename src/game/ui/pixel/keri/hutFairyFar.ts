import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';

/**
 * The docks' stone fairy seen from the shore (`hutShore.ts`): the one of `hutFairy.ts`, too small there to be made smaller
 * by a machine, so drawn again pixel by pixel. She leans to the left over the walk and holds the firepan out on its chains.
 * All places are fine pixels from the pan's middle.
 */

export type FairyStuff = 'stone' | 'iron' | 'moss';
type P = readonly [number, number];

/** The robe's front, from the waist down to where it grows into the rock, and its back, which sweeps out to the hut's floor. */
const FRONT: readonly P[] = [[17, -16], [20, -4], [23, 8], [25, 20], [26, 32]], BACK: readonly P[] = [[23, -16], [27, -9], [34, -2], [45, 3], [58, 6], [59, 32]];
const at = (line: readonly P[], y: number): number => {
  const k = Math.max(1, line.findIndex((p) => p[1] >= y)), a = line[k - 1]!, b = line[k]!;
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
};
const near = (p: P, a: P, b: P): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp01(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};

function robe(x: number, y: number): number | undefined {
  if (y < -16 || y > 31) return undefined;
  const front = at(FRONT, y), back = at(BACK, y);
  if (x < front || x > back) return undefined;
  // folds that fall from the girdle and spread, each with a lit side and a deep one
  const s = (x - front) / (back - front), at5 = s ** 0.8 * 4.4 + 0.25 * Math.sin(y / 7), fold = at5 % 1;
  // each fold runs out in the boulder at its own height, the ones at the back first
  if (y > 24 - 20 * s + 7 * (hash2(Math.floor(at5), 3, 271) - 0.5)) return undefined;
  return (fold < 0.26 ? 0.16 : fold < 0.62 ? 0.84 : 0.55) - 0.14 * s;
}

/**
 * Her head and her hair, pixel by pixel: the face pale and clear, looking out over the walk, the hair a tone darker, light and
 * full, blown back over her shoulders into two curls. `#` is the ink, then `d`, `m`, `l` and `w` from dark to light.
 */
const HEAD = [
  '......#####',
  '....##lllmm##',
  '...#llmmmlllm##',
  '..#lllwwlllmmml#',
  '..#wwwdmlwwllmmm#',
  '.#wwwwwdmmlwwllmm#',
  '.#w#wwwdllmmlwwllm#',
  '.#wwwwwdmllmdmlwwlm#.##',
  '#wwwwwldwmmlldmmlwwl#llm#',
  '.#wwwwldmwlmmllddmlwwlmdlm#',
  '.#ddwwldmlwwmlmdlldmmllmdl#',
  '.#wwwwldmllmwwllmmddmlldlm#',
  '..#wwldmmddmllwwlllmmddmm#',
  '...##wldmmlldmmllwwllm##',
  '....#wldmdmlldmmmllwwlm#',
  '....#wlldmmlllddmmlllwm#',
  '.........ddmmlllddmmlldm#',
  '.........dmmlllddmmlldm#',
  '.........ddmmmlllddmm##',
  '..........#ddmmlll##lm#',
  '...........#mdmml#llm#',
  '...........#ddmml##dm#',
  '............#mdml#mm#',
  '.............#dmlm##',
  '..............####',
] as const;
const HEAD_AT: P = [9, -45], TONES: Readonly<Record<string, number>> = { '#': 0.05, d: 0.24, m: 0.48, l: 0.72, w: 1 };
const head = (x: number, y: number): number | undefined => TONES[HEAD[y - HEAD_AT[1]]?.[x - HEAD_AT[0]] ?? ''];

/** The breast and the waist, and the girdle. */
function body(x: number, y: number): number | undefined {
  if (y < -29 || y >= -16) return undefined;
  const l = 13 + 0.3 * (y + 29), r = y < -21 ? 18.4 : 21.5;
  if (x < l || x > r) return undefined;
  return y === -17 ? 0.95 : y === -16 || y === -18 ? 0.2 : x < l + 2 ? 0.9 : x < l + 4 ? 0.62 : 0.34;
}

/** Her two arms, held out: shoulder, elbow, hand; the far one first. */
const ARMS: readonly (readonly P[])[] = [[[15, -26], [7, -25], [-2, -25]], [[16, -24], [9, -19], [2, -20]]];
function arms(x: number, y: number): number | undefined {
  let tone: number | undefined;
  for (const [a, b, c] of ARMS as readonly [P, P, P][]) {
    const d = Math.min(near([x, y], a, b), near([x, y], b, c));
    if (d < 1.1) tone = Math.min(near([x, y - 1], a, b), near([x, y - 1], b, c)) < d ? 0.95 : 0.5;
  }
  return tone;
}

/** Tells every pixel of her: its place from the pan's middle, how light it is and what it is of. */
export function paintFairyFar(put: (x: number, y: number, light: number, of: FairyStuff) => void): void {
  const stone = (x: number, y: number): number | undefined => arms(x, y) ?? body(x, y) ?? head(x, y) ?? robe(x, y);
  for (let y = -47; y < 32; y++) for (let x = -8; x < 62; x++) {
    const light = stone(x, y);
    if (light === undefined) {
      // a line round her where she stands before the sky
      if (y < 4 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => stone(x + a!, y + b!) !== undefined)) put(x, y, 0.06, 'stone');
      continue;
    }
    if (y > -14 && light > 0.4 && noise2(x / 3 + 4, y / 4, 272) > 0.7) put(x, y, light * 0.8, 'moss');
    else put(x, y, light, 'stone');
  }
  // the chains from her hands, a link and a gap, and the shallow bowl
  for (const [from, to] of [[[-2, -23], [-5, -1]], [[-2, -23], [0, -1]], [[2, -18], [5, -1]]] as const) for (let k = 0, n = to[1] - from[1]; k <= n; k++) if (k % 3 !== 2) put(Math.round(from[0] + ((to[0] - from[0]) * k) / n), from[1] + k, 0.15, 'iron');
  for (let y = 0; y < 4; y++) for (let x = -6 + (y > 1 ? y - 1 : 0); x <= 6 - (y > 1 ? y - 1 : 0); x++) put(x, y, y === 0 ? 0.6 : y === 1 ? 0.3 : 0.1, 'iron');
}
