import { clamp01 } from '../paint/ease.ts';
import { noise2 } from '../paint/noise.ts';
import { F, of, R } from './plazaInks.ts';

/** The small things of the plaza's picture (`plazaPicture.ts`), each painted in fine pixels at its place: the well, the boat shed's gear, the shore's stones, what sails and flies. All ours, but the well stands where Keri's well house does. */

export type Put = (x: number, y: number, c: number) => void;
/** Lays a small picture told in letters, its left upper corner at `x`, `y`. */
function lay(put: Put, x: number, y: number, rows: readonly string[], inks: Readonly<Record<string, number>>): void {
  rows.forEach((row, j) => [...row].forEach((c, i) => { const ink = inks[c]; if (ink !== undefined) put(Math.round(x) + i, Math.round(y) + j, ink); }));
}

const WELL = [
  '.........KK.........', '.......KKtTKK.......', '.....KKtTttTsKK.....', '...KKtTttTtTsTsKK...', '..KtTttTtTttTsTssK..', '.KtTttTtTttTtTsTssK.', '.KKKKKKKKKKKKKKKKKK.',
  '...pP...rr.....pP...', '...pPwwwrrwwwwwpPhh.', '...pPvvvrrvvvvvpP.h.', '...pP...r......pP...', '...pP..bbbb....pP...', '...pP..bBBb....pP...', '...pP...BB.....pP...',
  '..LLLLLLLLLLLLLLLL..', '.LLOOOOOOOOOOOOOOGL.', '.LLLLLLLLLLLLLLLGGL.', '.kLLkLLLkLLGkGGkSSk.', '.LLkLLkLLLkGGkGSkSS.', '.kLLLkLLkLLGkGGSSk..', '..LLkLLLkLGGGkSSkS..', '...kkkkkkkkkkkkkk...',
] as const;
/** The well: a round of pale stones under a small roof on two posts, a bucket on its rope. `x` its left end, `foot` its lowest row. */
export function well(put: Put, x: number, foot: number): void {
  lay(put, x, foot - WELL.length + 1, WELL, { K: F.tile[0]!, t: of(F.tile, 0.8), T: of(F.tile, 0.6), s: of(F.tile, 0.3), p: of(F.boards, 0.9), P: of(F.boards, 0.3), r: of(F.lime, 0.9), w: of(F.boards, 0.8), v: of(F.boards, 0.3), h: of(F.crag, 0.3), b: of(F.boards, 0.2), B: of(F.boards, 0.7), L: of(F.lime, 0.94), G: of(F.crag, 0.66), S: of(F.crag, 0.4), O: F.crag[0]!, k: of(F.crag, 0.3) });
}

const SIGN = [
  '.........pP.........', '.........pP.........', '..KKKKKKKKKKKKK.....', '.KWWWWWWWWWWWWWK....', 'KWWWnWnnWWnWnWWK....', '.KwwwwwwwwwwwwwK....', '..KKKKKKKKKKKKK.....', '.....KKKKKKKKKKKK...', '.....KRRRRRRRRRRRK..', '.....KRRnnRnRnnRRRK.', '.....KrrrrrrrrrrrK..', '.....KKKKKKKKKKKK...',
  '.........pP.........', '.........pP.........', '.........pP.........', '.........pP.........', '.........pP.........', '.......g.pP.g.......', '......gg.pPgg.g.....', '.......ggpPg.gg.....',
] as const;
/** The road sign at the fork: a post with two boards cut to arrows, one to the knoll and one up the road. The marks on them are only strokes, no words. `x`, `y` is the post's foot. */
export function sign(put: Put, x: number, y: number): void {
  lay(put, x - 9, y - SIGN.length + 1, SIGN, { K: of(F.boards, 0), p: of(F.boards, 1), P: of(F.boards, 0.3), W: of(F.lime, 1), w: of(F.lime, 0.7), n: of(F.boards, 0.2), R: of(F.tan, 0.8), r: of(F.tan, 0.56), g: of(F.bush, 0.5) });
}

const GULL = ['.......WWW....', '......WWWKWY..', '......WWWWWYY.', 'S....WWWWW....', 'SSSSSSWWWW....', '.DSSSSSWWW....', '...DSSWWW.....', '.....Y.Y......', '.....Y.Y......'] as const;
/** A gull that sits and looks to the left, its feet at `x`, `y`. */
export function gull(put: Put, x: number, y: number): void {
  lay((px, py, c) => put(2 * Math.round(x) - px, py, c), x - 6, y - 9, GULL, { W: F.cloud[0]!, S: of(F.cloud, 0.8), D: of(F.crag, 0.3), K: R.ink, Y: of(F.tan, 0.9) });
}
/** A small one that stands far off. */
export function standing(put: Put, x: number, y: number): void {
  lay(put, x, y - 5, ['.WW..', 'YWW..', '..WWS', '..WSS', '...Y.'], { W: F.cloud[0]!, S: of(F.crag, 0.5), Y: of(F.tan, 0.8) });
}
/** One on the wing, far off. */
export function flying(put: Put, x: number, y: number, up: boolean): void {
  lay(put, x, y, up ? ['W.....W', '.WW.WW.', '...W...'] : ['..WWW..', 'WW.W.WW'], { W: F.cloud[0]! });
}

/** A stone at the shore or in the meadow: a dome with a broken back, lit from the left, a dark foot. `wide` is half its width. */
export function rock(put: Put, x: number, y: number, wide: number, high: number, seed: number): void {
  for (let dx = -wide; dx <= wide; dx++) {
    const u = dx / (wide + 0.5), top = Math.round(high * (1 - Math.abs(u) ** 2.4) ** 0.6 * (0.74 + 0.5 * noise2(u * 2.4, seed, 481)));
    for (let k = 0; k <= top; k++) {
      const v = k / Math.max(1, top), side = u + 0.3 * (noise2(k / 2.5, seed + 9, 482) - 0.5), t = v > 0.72 ? 0.92 : side < -0.1 ? 0.7 : side < 0.4 ? 0.48 : 0.3;
      put(Math.round(x) + dx, Math.round(y) - k, of(F.crag, k === 0 ? 0.16 : t));
    }
  }
}

/** A net hung from the eaves in slack folds, corks along its edge. Its corners along the eaves, and how far it hangs. */
export function net(put: Put, x0: number, y0: number, x1: number, y1: number, drop: number): void {
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0), from = y0 + (y1 - y0) * u + 2.5 * Math.sin(u * Math.PI * 3) ** 2, low = drop * (0.72 + 0.28 * Math.sin(u * 7 + 1)), fold = Math.sin(u * 15 + 0.6);
    for (let k = 0; k <= low; k++) {
      const py = Math.round(from + k), a = (x + py) % 5, b = (((x - py) % 5) + 5) % 5, last = k > low - 1;
      if (last || a === 0 || b === 0) put(x, Math.round(from + k), of(F.tan, last ? 0.9 : fold > 0.1 ? 0.76 : 0.48));
      else if (fold < -0.5) put(x, Math.round(from + k), of(F.boards, 0.1));
    }
    if (x % 6 === 0) for (const [i, j, t] of [[0, 0, 0.9], [1, 0, 0.6], [0, 1, 0.6], [1, 1, 0.3]] as const) put(x + i, Math.round(from + low) + j, of(F.tile, t));
  }
}

/** A captain's wheel on a wall: a rim, eight spokes that end in grips, a brass hub. */
export function wheel(put: Put, x: number, y: number, r: number): void {
  for (let j = -r - 4; j <= r + 4; j++) for (let i = -r - 4; i <= r + 4; i++) {
    const d = Math.hypot(i, j), a = Math.atan2(j, i), near = Math.abs(a / (Math.PI / 4) - Math.round(a / (Math.PI / 4))) * (Math.PI / 4) * d, lit = -0.5 * i - 0.8 * j;
    if (d < 1.9) put(x + i, y + j, of(F.tan, d < 1 ? 1 : 0.78));
    else if (Math.abs(d - r) < 1.05) put(x + i, y + j, of(F.tan, lit > 0 ? 0.92 : 0.6));
    else if (d < r + 3.6 && near < 0.62) put(x + i, y + j, of(F.tan, d > r + 2.4 ? 0.96 : 0.66));
    else if (Math.abs(d - r - 1.4) < 0.5) put(x + i, y + j, of(F.boards, 0));
  }
}

const ANCHOR = [
  '....KKK......', '...KgSgK.....', '...KS.SK.....', '...KgSgK.....', 'KKKKKgKKKKK..', 'KSggggggSSK..', 'KKKKKgSKKKK..', '....KgSK.....', '....KgSK.....', '....KgSK.....', '....KgSK.....', 'KK..KgSK..KK.', 'KgK.KgSK.KgK.', 'KggKKgSKKgSK.', '.KggggSggSK..', '..KKSggSSK...', '....KKKKK....',
] as const;
export function anchor(put: Put, x: number, y: number): void { lay(put, x, y - ANCHOR.length + 1, ANCHOR, { K: F.crag[0]!, g: of(F.crag, 0.62), S: of(F.crag, 0.36) }); }

const BUOY = ['...RRWW..', '.RRRRWWW.', '.RR...WW.', 'WW.....RR', 'WW.....RR', 'WW.....RR', '.WW...RR.', '.WWWRRRR.', '...WWRR..'] as const;
/** A life ring on the wall. */
export function ring(put: Put, x: number, y: number): void { lay(put, x, y, BUOY, { R: of(F.tile, 0.8), W: of(F.lime, 0.94) }); }

/** Two oars leaning on a wall. */
export function oars(put: Put, x: number, y: number, high: number): void {
  for (const [n, lean] of [0.24, 0.42].entries()) for (let k = 0; k < high; k++) {
    const px = Math.round(x + n * 3 + k * lean), blade = k > high * 0.7;
    for (let i = blade ? -1 : 0; i <= 1; i++) put(px + i, y - k, of(F.tan, i === 1 ? 0.3 : blade ? 0.9 : 0.72));
  }
}

/** Creels for crabs in a small heap: bowed cages of laths with a net's shade in them. */
export function creels(put: Put, x: number, y: number): void {
  for (const [ox, oy] of [[0, 0], [13, 1], [6, -8]] as const) for (let dx = 0; dx < 13; dx++) {
    const top = Math.round(8 * (1 - ((dx - 6) / 7) ** 2) ** 0.5);
    for (let k = 0; k <= top; k++) put(x + ox + dx, y + oy - k, k === 0 || k === top ? of(F.boards, k ? 0.94 : 0.2) : dx % 4 === 0 ? of(F.boards, 0.76) : (dx + k) % 2 ? of(F.boards, 0.06) : of(F.tan, 0.32));
  }
}

/** The drying rack on the meadow: four leaning poles with a net slung between them. */
export function rack(put: Put, x: number, y: number): void {
  const at = [0, 20, 41, 60], foot = (i: number): number => y - Math.round(at[i]! * 0.12);
  for (let i = 1; i < at.length; i++) net(put, x + at[i - 1]! + 1, foot(i - 1) - 17, x + at[i]! - 1, foot(i) - 17, i === 2 ? 13 : 10);
  at.forEach((dx, i) => { for (let k = -1; k < 20; k++) for (const j of [0, 1]) put(x + dx + j + Math.round(0.06 * k * (i - 1.5)), foot(i) - k, of(F.boards, j ? 0.2 : 0.86)); });
}

const SAIL = [
  '.........m.........', '........wmo........', '.......wwmoo.......', '......Wwwmooo......', '......Wwwmoooo.....', '.....WWwwmooooo....', '....WWWwwmooooo....', '....WWWwwmoooooo...', '...WWWWwwmoooooo...', '..WWWWWwwmooooooo..', '.WWWWWWwwmooooooo..', '.........m.........', 'hhhhhhhhhhhhhhhhhhH', '.HHHHHHHHHHHHHHHHK.', '..KKKKKKKKKKKKKKK..',
] as const;
/** A small boat under sail with its light on the water. */
export function sailing(put: Put, x: number, y: number): void {
  lay(put, x, y - SAIL.length + 1, SAIL, { m: of(F.boards, 0.1), W: of(F.tan, 0.94), w: of(F.tan, 0.78), o: of(F.tile, 0.72), h: of(F.lime, 0.96), H: of(F.boards, 0.5), K: of(F.boards, 0.06) });
  for (let j = 1; j < 9; j++) for (let i = 2; i < 17; i++) if (noise2(i / 3, j * 1.7, 483) > 0.44 + j * 0.03) put(x + i, y + j, j < 3 ? of(F.sea, 0.04) : of(F.sea, i < 9 ? 0.92 : 0.12));
}

/** A skerry: a low heap of stones with surf round it. */
export function skerry(put: Put, x: number, y: number, stones: readonly (readonly [number, number, number, number])[], seed: number): void {
  const from = Math.min(...stones.map((q) => q[0] - q[2])) - 5, to = Math.max(...stones.map((q) => q[0] + q[2])) + 6;
  for (const [dx, dy, wide, high] of stones) rock(put, x + dx, y + dy, wide, high, seed + dx);
  for (let i = from; i <= to; i++) {
    const u = (i - from) / (to - from), sway = Math.round(1.6 * Math.sin(u * 9 + seed)), n = noise2(i / 3, seed, 484);
    if (n > 0.28) put(x + i, y + 2 + sway, of(F.cloud, n > 0.5 ? 0 : 0.36));
    if (n > 0.46) put(x + i, y + 3 + sway, of(F.sea, 1));
    if (noise2(i / 4, seed + 3, 484) > 0.56) put(x + i + 3, y + 6 + sway, of(F.sea, 0.92));
  }
}

/** How pale a stretch of sea is near the land: the shallows over the sand, weed in dark patches, lines of surf that run in one after another. `out` is how far off the shore it is in metres; undefined where the open sea stays. */
export function shallows(x: number, y: number, out: number): number | undefined {
  const wash = 5 * (noise2(x / 26, y / 7, 485) - 0.5);
  for (const [at, wide, gap] of [[0.7, 0.8, 0.22], [4.5, 0.55, 0.5], [10, 0.6, 0.6], [19, 0.8, 0.7]] as const) if (Math.abs(out - at - wash * (at / 10)) < wide && noise2(x / 9, at, 486) > gap) return at < 1 ? of(F.cloud, 0.1) : at < 5 ? of(F.cloud, 0.4) : of(F.sea, 1);
  const deep = clamp01((out + wash) / 17), weed = noise2(x / 10, y / 2.6, 487), stroke = noise2(x / 6, y / 1.2, 488) - 0.5;
  if (deep >= 1) return undefined;
  if (weed > 0.7 && out > 2) return of(F.sea, 0.52 + 0.16 * stroke);
  return of(F.sea, 0.98 - 0.34 * deep + 0.2 * stroke);
}

type Cloth = 'tile' | 'lime' | 'tin' | 'tan' | 'hut';
type Rope = readonly (readonly [number, number])[];
/** A string of flags: its rope from left to right, and each flag's place along the picture, half width, length and cloth. */
interface Bunting { rope: Rope; flags: readonly (readonly [number, number, number, Cloth])[] }
/** Close to the viewer: in from the left edge, sagging, up to the end of the cinema's ridge. */
const NEAR: Bunting = {
  rope: [[-4, 299], [42, 315], [92, 324], [150, 330], [212, 338], [262, 338], [291, 326]],
  flags: [[17, 17, 35, 'tile'], [55, 17, 34, 'lime'], [93, 16, 32, 'tin'], [130, 16, 29, 'tan'], [166, 15, 27, 'hut'], [200, 14, 22, 'tile'], [232, 13, 19, 'lime'], [262, 12, 18, 'tin']],
};
/** From roof to roof, each tied to a corner: the boat shed's ridge end to the red shed's; the red shed's other ridge end to the blue roof's far corner; the blue roof's gable peak to the cinema's ridge end, under the ball post it passes. No flag has the colour of the roof it hangs before. */
const ROOFS: readonly Bunting[] = [
  { rope: [[264, 181], [273, 175], [283, 165], [293, 153], [302, 141]], flags: [[270, 3, 7, 'tile'], [277, 3, 7, 'tin'], [284, 3, 7, 'tan'], [290, 3, 7, 'lime'], [296, 3, 7, 'hut']] },
  { rope: [[465, 155], [476, 170], [488, 181], [500, 188], [514, 191]], flags: [[470, 3, 8, 'tin'], [477, 3, 8, 'tan'], [485, 4, 9, 'tile'], [494, 4, 9, 'hut'], [503, 4, 9, 'tin'], [511, 3, 9, 'tile']] },
  { rope: [[291, 328], [315, 335], [345, 339], [390, 336], [430, 328], [467, 318], [497, 306], [525, 287], [548, 263], [566, 238], [582, 210]], flags: [[312, 7, 16, 'lime'], [333, 7, 16, 'tin'], [354, 7, 16, 'tan'], [375, 7, 16, 'hut'], [396, 7, 16, 'lime'], [417, 7, 15, 'tin'], [437, 7, 15, 'tile'], [457, 6, 14, 'tan'], [476, 6, 14, 'hut'], [494, 6, 14, 'tile'], [511, 5, 13, 'tin'], [526, 5, 12, 'lime'], [540, 5, 12, 'tan'], [553, 4, 11, 'tile'], [564, 4, 10, 'lime'], [574, 4, 10, 'tan']] },
];
const ropeAt = (rope: Rope, x: number): number => {
  const next = rope.findIndex((q) => q[0] >= x), i = next < 0 ? rope.length - 1 : Math.max(1, next), [a, p] = rope[i - 1]!, [b, q] = rope[i]!, t = clamp01((x - a) / (b - a)), before = rope[Math.max(0, i - 2)]![1], after = rope[Math.min(rope.length - 1, i + 1)]![1];
  return 0.5 * (2 * p + (q - before) * t + (2 * before - 5 * p + 4 * q - after) * t * t + (3 * p - before - 3 * q + after) * t * t * t);
};
/** One worn three-cornered cloth, blown a little its own way, the sun coming through it from behind. `n` is its number. */
function flag(put: Put, rope: Rope, [cx, half, long, cloth]: Bunting['flags'][number], n: number): void {
  const run = F[cloth]!, tone = (t: number): number => run[Math.round((run.length - 1) * clamp01(t))]!, big = half > 8, blow = 0.14 * long * (noise2(n * 1.7, 1, 491) - 0.3), hem = big ? 3 : 0;
  for (let k = 0; k <= long; k++) {
    const v = k / long, w = half * (1 - v) ** 0.94, mid = cx + blow * v * v + 0.07 * half * Math.sin(v * 5 + n);
    for (let x = Math.floor(mid - w); x <= Math.ceil(mid + w); x++) {
      const u = (x - mid) / half, y = Math.round(ropeAt(rope, cx + u * half * (1 - v)) + k + (big ? 0.8 * Math.sin(u * 4 + n) : 0)), rim = w - Math.abs(x - mid);
      // two soft folds run from the rope to the tip, the hem is double and so darker
      const fold = Math.sin((u / Math.max(0.24, 1 - v)) * 4.4 + n * 1.3), light = 0.72 + (fold > 0.45 ? 0.16 : fold < -0.5 ? -0.2 : 0) + 0.1 * (noise2(x / 5, y / 1.3, 492) - 0.5) - (k < hem + 1 ? 0.2 : 0);
      // two rows each, so the bent cloth has no holes; the next row lies over the second
      for (const j of [0, 1]) if (k + j <= long) put(x, y + j, rim < (big ? 0.8 : 0.4) || k + j === long ? tone(big ? 0 : 0.16) : tone(rim < hem ? light - 0.24 : light));
    }
  }
}
/** Its rope: a pale twist, two pixels thick near by and one far off. */
function rope(put: Put, line: Rope, thick: boolean): void {
  let last = Math.round(ropeAt(line, line[0]![0]));
  for (let x = line[0]![0]; x <= line[line.length - 1]![0]; x++) {
    const y = Math.round(ropeAt(line, x)), step = Math.sign(last - y);
    if (thick) { put(x, y - 1, of(F.tan, (x + y) % 4 === 0 ? 0.5 : 0.96)); put(x, y, of(F.tan, (x + y) % 4 === 1 ? 0.24 : 0.6)); put(x, y + 1, of(F.tan, 0)); }
    else for (let j = y; ; j += step) { put(x, j, of(F.tan, 0.98)); put(x, j + 1, of(F.tan, 0.1)); if (step === 0 || j === last - step || j === last) break; }
    last = y;
  }
}
const KNOT = [[-2, -2, 0.9], [-1, -3, 1], [0, -3, 0.8], [1, -2, 0.6], [-2, -1, 0.6], [1, -1, 0.3], [-1, 1, 0.4], [0, 1, 0.3], [-3, 2, 0.8], [-3, 3, 0.6], [-4, 4, 0.6], [-1, 3, 0.5], [-1, 4, 0.5]] as const;
/** The strings of carnival flags: from roof to roof, and the near one across the picture's corner. */
export function bunting(put: Put): void {
  for (const q of ROOFS) {
    q.flags.forEach((f, n) => flag(put, q.rope, f, n + f[0]));
    rope(put, q.rope, false);
    for (const [x, y] of [q.rope[0]!, q.rope[q.rope.length - 1]!]) for (const [i, j] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) put(x + i, y + j, of(F.tan, j < 0 || i < 0 ? 0.96 : 0.36));
  }
  NEAR.flags.forEach((f, n) => flag(put, NEAR.rope, f, n));
  rope(put, NEAR.rope, true);
  for (const [i, j, t] of KNOT) put(291 + i, 326 + j, of(F.tan, t));
}
