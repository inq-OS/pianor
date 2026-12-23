import { clamp01, smoothstep as smooth } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, dot, mul, norm, rayOf, Stage, type V3 } from '../paint/stage.ts';
import { bushAt } from './kit/bushes.ts';
import type { KitBrush } from './kit/kit.ts';
import { F, fromVillage, of } from './pierInks.ts';
import { EYE, pierView, SUN } from './pierShape.ts';
import { chimney, house, HOUSES, lathe, LEVEL, MADE, onRidge, type Flat } from './plazaBuild.ts';
import { DRUM, drumReach } from './plazaTower.ts';
import { paintShoreTree } from './shoreTree.ts';

/**
 * The land behind the pier (`docs/keri/scene-port.md`): rolling hills one behind the other, the road that goes up each, over
 * its top out of sight and comes up again smaller on the next, and at its end the village, small and far away. The island is
 * larger here than it is. The village is the plaza's (`plazaBuild.ts`: the same houses in the same places, with the same
 * roofs), only its small things are left out. Told in fine pixels, but for the houses.
 */

type Put = (x: number, y: number, c: number) => void;
/** The road's middle and width at a row. */
type Way = readonly (readonly [number, number, number])[];
interface Swell { crest: readonly Flat[]; deep: number; road: Way }

/** The hills, far to near. A crest runs from left to right; `deep` is how far down the hill is seen; the road runs from its foot to its crest. */
const SWELLS: readonly Swell[] = [
  { crest: [[326, 114], [346, 102], [366, 94], [388, 91], [408, 93], [432, 87], [456, 80], [484, 77], [516, 77], [548, 80], [576, 88], [604, 90], [642, 84]], deep: 40, road: [[533, 112, 3], [525, 103, 2.6], [512, 97, 2.2], [507, 93, 2]] },
  { crest: [[328, 128], [352, 120], [380, 121], [410, 114], [440, 106], [470, 107], [500, 111], [530, 106], [562, 97], [594, 97], [620, 104], [642, 107]], deep: 42, road: [[498, 137, 5.4], [512, 128, 4.8], [541, 119, 4.2], [548, 112, 3.6], [540, 106, 3], [536, 104, 2.8]] },
  { crest: [[338, 154], [368, 147], [396, 136], [424, 131], [452, 135], [484, 137], [512, 130], [546, 129], [580, 125], [612, 116], [642, 112]], deep: 40, road: [[594, 160, 9.4], [570, 152, 8.4], [534, 146, 7.4], [505, 139, 6.4], [499, 132, 5.6]] },
  { crest: [[408, 172], [446, 163], [486, 160], [526, 161], [560, 152], [594, 142], [620, 141], [642, 145]], deep: 60, road: [[532, 181, 15], [549, 176, 14], [578, 168, 12.6], [597, 159, 11], [596, 150, 10], [588, 142, 9.4]] },
];
/** A bent line's height at a column. */
const along = (line: readonly Flat[], x: number): number => {
  const found = line.findIndex((q) => q[0] >= x), i = found < 0 ? line.length - 1 : Math.max(1, found), [a, p] = line[i - 1]!, [b, q] = line[i]!, t = clamp01((x - a) / (b - a));
  const before = line[Math.max(0, i - 2)]![1], after = line[Math.min(line.length - 1, i + 1)]![1];
  return 0.5 * (2 * p + (q - before) * t + (2 * before - 5 * p + 4 * q - after) * t * t + (3 * p - before - 3 * q + after) * t * t * t);
};
function roadAt(way: Way, y: number): { x: number; half: number } | undefined {
  for (let i = 1; i < way.length; i++) {
    const [a, p, r] = way[i - 1]!, [b, q, s] = way[i]!;
    if (y > p || y < q) continue;
    const t = (p - y) / Math.max(1, p - q), before = way[Math.max(0, i - 2)]![0], after = way[Math.min(way.length - 1, i + 1)]![0];
    return { x: 0.5 * (2 * a + (b - before) * t + (2 * before - 5 * a + 4 * b - after) * t * t + (3 * a - before - 3 * b + after) * t * t * t), half: (r + (s - r) * t) / 2 };
  }
  return undefined;
}

/** One hill: its back pale where it turns up to the sun, brushed along its fall, deep green down in the dip where the next one hides its foot. */
function swell(put: Put, { crest, deep, road }: Swell, n: number): void {
  const before = SWELLS[n + 1]?.crest, from = crest[0]![0], near = n / (SWELLS.length - 1);
  for (let x = from; x < 640; x++) {
    const top = Math.round(along(crest, x) + (1 + near) * (noise2(x / (4 + 3 * near), n, 811) - 0.5)), fall = along(crest, x + 6) - along(crest, x - 6), seen = before && x > before[0]![0] ? Math.max(8, along(before, x) - top) : Math.min(deep, 34);
    for (let y = top; y < top + deep; y++) {
      const v = clamp01((y - top) / seen), way = roadAt(road, y), across = way ? (x - way.x) / (way.half + 0.7 * (noise2(x / 4, y / 1.6, 812) - 0.5)) : 9;
      if (n === SWELLS.length - 1 && noise2(x / 9, y / 2, 813) * 0.7 + (y - top) / deep > 1.1) continue;
      if (Math.abs(across) < 1) { put(x, y, Math.abs(across) > 0.76 || noise2(x / (2 + 3 * near), y / 1.3, 814) > 0.74 ? of(F.tan, 0.74) : of(F.lime, 0.86 - 0.12 * v)); continue; }
      const folds = noise2((x + 1.6 * y) / (14 + 18 * near), y / (5 + 6 * near) + n * 7, 815) - 0.5, stroke = noise2((x + y) / (4 + 3 * near), y / 1.2, 816 + n) - 0.5;
      const c = 1.02 - 0.86 * v ** 1.2 - 0.05 * fall + 0.62 * folds + 0.32 * stroke - (across > 1 && across < 1.7 ? 0.22 : 0);
      put(x, y, c > 0.84 ? of(F.far, 0.84) : c > 0.66 ? of(F.far, 0.6) : c > 0.48 ? of(F.far, 0.36) : c > 0.32 ? of(F.far, 0.12) : of(F.bush, c > 0.16 ? 0.66 : c > 0 ? 0.52 : 0.42));
    }
  }
}

/** How many fine pixels a metre of the village takes, and where the lighthouse's foot stands. */
const SMALL = 2.05, FOOT: Flat = [508, 83];
/** The far village: the plaza's houses and the whole lighthouse, its iron tower and lantern too, moved off as they stand; whatever lies nearer the viewer lies a little further down the hill. */
function village(put: Put): void {
  const view = pierView(), stage = new Stage(640, 360, view), b = new Build(), ray = rayOf(view, FOOT[0], FOOT[1]), at = add(EYE, mul(ray, view.k / SMALL / dot(ray, view.ahead)));
  const toward = norm([EYE[0], 0, EYE[2]]);
  b.bend = (p) => add(at, [p[0], p[1] - LEVEL - 0.13 * dot([p[0], 0, p[2]], toward), p[2]]);
  HOUSES.slice(0, 4).forEach((h, k) => house(b, h, k + 1));
  chimney(b, onRidge(HOUSES[0]!, -1.6, 0.9), 1.7, 910);
  lathe(b, [0, LEVEL, 0], [...Array.from({ length: 9 }, (_, i): Flat => [drumReach((DRUM * i) / 8), (DRUM * i) / 8]), [8.3, DRUM + 0.1], [8.3, DRUM + 1], [0, DRUM + 1]], () => MADE.tower, 900, 48);
  // the iron tower: a flared foot, the slim column, the gallery, the lantern and its dome
  lathe(b, [0, LEVEL + DRUM + 1, 0], [[3.4, 0], [2.1, 1.6], [1.7, 7.4], [3.3, 8.3], [3.3, 9], [1.7, 9], [1.7, 11.6], [2.3, 11.7], [1.9, 12.8], [0.5, 13.8], [0.3, 15], [0, 15]], () => MADE.iron, 930, 32);
  stage.lay(b.tris);
  for (let i = 0; i < stage.made.length; i++) if (stage.made[i]) put(i % 640, Math.floor(i / 640), small(stage, i));
}
/** Its roof and walls, in the colours it has on the plaza. */
function houseTone(made: number, part: number, u: number, v: number, dark: boolean, own: number): number {
  const look = HOUSES[Math.floor(part / 10) - 1]!.look, boards = look === 'boats';
  if (made === MADE.roof) return of(boards ? F.boards : look === 'tin' ? F.tin : F.tile, (v < 0.02 ? 0.1 : dark ? 0.34 : 0.7) + own + (Math.floor(u * 14) % 3 ? 0 : -0.08));
  if (v > 0.36 && v < 0.74 && part % 10 < 2 && [0.22, 0.5, 0.78].some((w) => Math.abs(u - w) < 0.05)) return of(look === 'shed' && Math.abs(u - 0.5) < 0.06 ? F.tile : F.tin, 0.14);
  return boards ? of(F.boards, (dark ? 0.24 : 0.5) + own) : of(look === 'tin' ? F.lime : F.tan, (dark ? 0.42 : 0.86) + own);
}
/** The far village's tones: each side of a thing one or two flat tones, a dark window here and there. */
function small(stage: Stage, i: number): number {
  const made = stage.made[i]!, part = stage.part[i]!, u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, x = i % 640, y = Math.floor(i / 640), n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!];
  const sun = dot(n, SUN) + (made === MADE.tower ? 0.24 * (noise2(y / 1.4, 3, 820) - 0.5) : 0), dark = sun < 0.06, own = 0.12 * (noise2(x / 1.6, y / 1.2, 821) - 0.5);
  if (made === MADE.tower) {
    if ([1.6, 5.8, 11.4].some((hoop) => Math.abs(v - hoop) < 0.27)) return of(F.crag, dark ? 0.08 : 0.24);
    return of(F.crag, (v > DRUM ? 0.1 : 0) + (sun > 0.45 ? 0.92 : sun > 0.1 ? 0.76 : sun > -0.2 ? 0.46 : 0.34) + own);
  }
  if (made === MADE.iron) return v > 9.1 && v < 11.5 ? of(F.tin, sun > 0.2 ? 0.9 : 0.3) : of(F.tile, sun > 0.4 ? 0.6 : sun > 0 ? 0.36 : 0.12);
  if (made === MADE.brick || made === MADE.rim) return of(F.tile, dark ? 0.16 : 0.46);
  return houseTone(made, part, u, v, dark, own);
}

/** Bushes on the hills: a column, how far under the crest their foot lies, their size, the hill. */
const BUSHES: readonly (readonly [number, number, number, number])[] = [[440, 9, 2.6, 0], [566, 8, 2.8, 0], [588, 10, 2.2, 0], [402, 12, 3.4, 1], [470, 10, 3.2, 1], [590, 12, 4, 1], [604, 13, 3, 1], [418, 12, 5, 2], [450, 16, 6, 2], [548, 9, 4.4, 2], [628, 18, 7, 2], [462, 13, 7, 3], [500, 11, 6, 3], [630, 24, 12, 3], [560, 9, 5, 3]];
/** Paints it all, back to front; `brush` lays only what the pier and the shore's stones leave free. */
export function paintHills(brush: KitBrush): void {
  const put: Put = (x, y, c) => brush.put(Math.round(x), Math.round(y), c);
  SWELLS.forEach((q, n) => {
    swell(put, q, n);
    for (const [k, [x, under, r]] of BUSHES.entries()) if (BUSHES[k]![3] === n) {
      const foot = Math.round(along(q.crest, x)) + under, h = (j: number): number => hash2(k, j, 822) - 0.5;
      bushAt(brush, [{ x, y: foot - r * 0.8, r }, { x: x - r * (1 + 0.4 * h(1)), y: foot - r * 0.4, r: r * (0.66 + 0.3 * h(2)) }, { x: x + r * (1 + 0.4 * h(3)), y: foot - r * 0.34, r: r * (0.6 - 0.3 * h(2)) }], F.bush, 60 + k, foot);
      for (let d = -r * 2; d <= r * 2; d++) for (let s = Math.round((0.6 + r * 0.2) * noise2((x + d) / 2, k, 823)); s >= 0; s--) put(x + d, foot + 1 - s, of(F.far, 0.4 + 0.3 * hash2(Math.round(d), k, 824)));
    }
    if (n > 0) return;
    // the slumped tree on its knoll over the sea, half as large as from the plaza
    paintShoreTree((px, py, c) => { if (Math.round(px) % 2 === 0 && Math.round(py) % 2 === 0) put(385 - Math.round(px) / 2, 93 + Math.round(py) / 2, fromVillage(c)); }, 0, 0, () => false);
    village(put);
    for (const [ax, ay, bx, by] of [[531, 72, 561, 71], [482, 74, 500, 78]] as const) for (let x = ax; x <= bx; x++) {
      const t = (x - ax) / (bx - ax), y = Math.round(ay + (by - ay) * t + 14 * t * (1 - t));
      put(x, y, of(F.boards, 0.1));
      if ((x - ax) % 3 === 1) put(x, y + 1, of([F.tile, F.lime, F.tin, F.tan][Math.floor((x - ax) / 3) % 4]!, 0.86));
    }
    // the round before the houses, pale, and the strings of flags between the roofs
    for (let x = 482; x < 536; x++) for (let y = 86; y < 95; y++) if (Math.hypot((x - 508) / 25, (y - 90.6) / 3.4) < 1 + 0.2 * (noise2(x / 3, y, 825) - 0.5) && y > 88) put(x, y, noise2(x / 2, y, 826) > 0.66 ? of(F.tan, 0.72) : of(F.lime, 0.9));
  });
  const last = SWELLS[SWELLS.length - 1]!;
  for (let k = 0; k < 1500; k++) {
    const x = Math.floor(400 + 240 * hash2(k, 1, 827)), y = Math.round(along(last.crest, x) + 4 + 50 * hash2(k, 2, 827)), way = roadAt(last.road, y);
    if (noise2(x / 14, y / 6, 828) < 0.56 || (way && Math.abs(x - way.x) < way.half + 2)) continue;
    const tall = 1 + Math.round(2 * hash2(k, 3, 827) * smooth(140, 180, y)), flower = k % 9 === 0;
    if (flower) put(x, y, hash2(k, 4, 827) > 0.5 ? of(F.lime, 1) : of(F.tile, 0.9));
    else for (let s = 0; s <= tall; s++) put(x + Math.round(s * 0.4), y - s, of(F.bush, 0.56 + 0.2 * hash2(k, 5, 827)));
  }
}
