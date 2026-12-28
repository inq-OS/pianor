import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import type { V3 } from '../paint/stage.ts';
import { SPOT } from './mapTopGround.ts';
import { F, of } from './mapTopInks.ts';
import { HOUSES, MADE, TALL } from './mapTopThings.ts';

/**
 * The colours of what stands on the island map (`mapTopThings.ts`): flat tones and strokes that follow the thing, each
 * detail at least a pixel wide at the map's size (about a metre and a half to the pixel).
 */
export interface Spot { made: number; part: number; u: number; v: number; n: V3; /** How much of the sun it takes, below 0 none. */ sun: number; at: V3; /** Whether lamps burn behind the windows. */ lit: boolean }

/** The houses where somebody sits by a lamp when it is dark: the lighthouse's neighbour is boarded up, the sheds stand dark. */
const HOME: ReadonlySet<number> = new Set([2, 5]);
const glass = (q: Spot, up: number): number => (q.lit && HOME.has(Math.floor(q.part / 10)) ? of(F.ember, up > 0.2 ? 0.86 : 0.74) : of(F.tin, up > 0.2 ? 0.34 : 0.08));

/** A door `x` from its middle: a shed's double leaves or a house's dark one; undefined beside it. */
function doorTone(run: readonly number[], q: Spot, shed: boolean, x: number, dark: boolean, light: number): number | undefined {
  const w = shed ? 3 : 1.7, high = shed ? 7 : 7.2, off = Math.abs(x);
  if (off >= w + 0.8 || q.v >= high + 0.8 || q.v <= 0) return undefined;
  if (off > w || q.v > high) return of(q.made === MADE.ochre ? F.lime : run, light + 0.1);
  return q.made === MADE.ochre ? of(F.red, off < 0.4 ? 0.1 : dark ? 0.26 : 0.42) : of(F.boards, off > w - 0.6 ? 0.3 : 0.1);
}
/** A window in its frame, `x` and `y` from its middle; undefined beside it. */
function windowTone(q: Spot, x: number, y: number, dark: boolean): number | undefined {
  if (Math.abs(x) >= 2.3 || Math.abs(y) >= 2.7) return undefined;
  if (Math.floor(q.part / 10) === LEANS && Math.abs(y - 0.35 * x - 0.6) < 0.75) return of(F.boards, dark ? 0.6 : 0.84);
  return Math.abs(x) > 1.6 || Math.abs(y) > 2 ? of(q.made === MADE.plaster ? F.boards : F.lime, dark ? 0.4 : 0.74) : glass(q, y / 2);
}

/** The number of the building that leans on the lighthouse; its windows are boarded over, as on the plaza. */
const LEANS = 1;
function wall(run: readonly number[], q: Spot): number {
  const h = HOUSES[Math.floor(q.part / 10) - 1]!, side = q.part % 10, half = side < 2 ? h.long : h.short, dark = q.sun < 0.08, light = dark ? (side === 3 ? 0.46 : 0.34) : 0.56 + 0.42 * clamp01(q.sun);
  const count = side < 2 ? (half > 17 ? 5 : 3) : 1, cell = (2 * half) / count, i = Math.floor((q.u + half) / cell), x = q.u + half - (i + 0.5) * cell + 0.5 * (hash2(i, q.part, 630) - 0.5), y = q.v - 5.3;
  const shed = q.made === MADE.ochre || q.made === MADE.boards, middle = side < 2 && i === Math.floor(count / 2);
  // the sheds open to the plaza, away from the viewer, and the lighthouse's building shows no door at all
  const door = middle && !(shed && side === 0) && Math.floor(q.part / 10) !== LEANS;
  const hole = door || (shed && side >= 2) ? doorTone(run, q, shed, x, dark, light) : middle && shed ? undefined : windowTone(q, x, y, dark);
  if (hole !== undefined) return hole;
  if (side >= 2 && !shed && Math.hypot(q.u, q.v - h.wall - 2.6) < 1.4) return glass(q, 0);
  if (q.v < 1.2) return of(F.crag, dark ? 0.3 : 0.56);
  if (q.made === MADE.plaster) {
    // plaster gone in patches, the rubble showing
    const bare = noise2(q.u / 4, q.v / 3, q.part + 631) + 0.3 * clamp01(1 - q.v / 4);
    if (bare > 0.86) return of(F.crag, light - 0.12 - 0.1 * hash2(Math.floor(q.u), Math.floor(q.v), 632));
    return of(run, light + 0.08 * (noise2(q.u / 3, q.v / 2, 633) - 0.5) - (q.v > h.wall * 0.88 && side < 2 ? 0.16 : 0));
  }
  const at = q.u / 1.5, board = Math.floor(at), own = 0.12 * (hash2(board, q.part, 634) - 0.5);
  return of(run, light + own - (at - board < 0.3 ? 0.14 : 0) - (q.v > h.wall * 0.88 && side < 2 ? 0.12 : 0));
}

function roof(run: readonly number[], q: Spot): number {
  const dark = q.sun < 0.1, light = dark ? 0.32 : 0.46 + 0.36 * clamp01(q.sun);
  if (q.v < 0) return of(run, 0.06);
  if (q.v > 0.93) return of(run, light + 0.16);
  const wide = q.made === MADE.plank ? 1.7 : 3, at = q.u / wide + 0.1 * noise2(q.v * 4, q.part, 635), id = Math.floor(at), edge = at - id, own = 0.12 * (hash2(id, Math.floor(q.v * 2.2 + hash2(id, 1, 636)), q.part + 637) - 0.5);
  if (edge < 0.7 / wide) return of(run, light - 0.2);
  // rust and moss creep up from the eave
  const wear = noise2(q.u / 3.4, q.v * 2.6, q.part + 638) + 0.35 * (0.5 - q.v);
  if (q.made !== MADE.redTin && wear > 0.86) return q.made === MADE.plank ? of(F.turf, dark ? 0.3 : 0.52) : of(F.cliff, (dark ? 0.26 : 0.44) + (wear > 0.94 ? 0 : 0.1));
  return of(run, clamp01(light + own + (edge > 0.72 ? 0.08 : 0) + (q.v < 0.12 ? -0.1 : 0)));
}

const HOOPS = [1.7, 4.5, 6.6, 10.2] as const, WINDOWS = [[-2.62, 8.3], [2.9, 12.6]] as const;
function drum(q: Spot): number {
  const y = q.v / TALL, turn = q.u > Math.PI ? q.u - 2 * Math.PI : q.u, sun = 1.15 * q.sun - 0.16, dark = sun < 0, row = Math.floor(y / 1.25), cut = turn * 6.5 + 0.5 * (row & 1) + 0.2 * hash2(row, 1, 640), id = Math.floor(cut);
  const light = dark ? 0.2 + 0.2 * clamp01(1 + 1.4 * sun) : 0.5 + 0.52 * clamp01(sun + 0.1 * (hash2(id, row, 641) - 0.5));
  for (const h of HOOPS) {
    if (Math.abs(y - h) < 0.2) return of(F.crag, dark ? 0.06 : 0.2);
  }
  for (const [t, up] of WINDOWS) {
    const x = (turn - t) * 6.6;
    if (Math.abs(x) < 0.75 && Math.abs(y - up) < 1) return Math.abs(x) > 0.5 || y - up > 0.7 ? of(F.crag, 0.3) : y - up < -0.7 ? of(F.lime, 0.8) : q.lit ? of(F.ember, 0.8) : of(F.tin, 0.05);
  }
  const own = 0.09 * (hash2(id, row, 642) - 0.5), open = noise2(turn * 5, y, 643);
  if ((y / 1.25 - row < 0.3 && open > 0.5) || (cut - id < 0.13 && open > 0.62)) return of(F.lime, light - 0.15);
  return of(F.lime, clamp01(light + own + 0.14 * (fbm(turn * 6, y * 1.4, 2, 644) - 0.5) - 0.08 * clamp01(1 - y / 2)));
}

/** Bands down a round iron thing: a lit stripe, its body, its shade. */
const round = (run: readonly number[], sun: number, top = 0.8): number => of(run, sun > 0.78 ? top : sun > 0.5 ? top - 0.16 : sun > 0.16 ? top - 0.32 : sun > -0.2 ? 0.24 : 0.1);

/** Straw in long strands that run down from the peak, each its own tone, their ends dark and ragged along the lip. */
function thatch(q: Spot): number {
  const id = Math.floor(q.u * 9 + 0.7 * noise2(q.v / 3, q.u * 3, 650)), own = hash2(id, Math.floor(q.v / 9 + hash2(id, 2, 651)), 652), dark = q.sun < 0.12;
  if (q.v < -0.6 - 1.5 * hash2(Math.floor(q.u * 13), 3, 653)) return of(F.boards, dark ? 0.04 : 0.16);
  return of(F.thatch, clamp01((dark ? 0.32 : 0.52 + 0.4 * q.sun) + 0.42 * (own - 0.5) - (own < 0.14 ? 0.2 : 0)));
}

/** What the simple tones share: whether it lies in shade, its light, and the roughness of its stuff. */
interface Light { dark: boolean; light: number; rough: number }
const ironTone = (q: Spot): number => round(F.red, q.sun, Math.abs(((q.v / TALL) % 3.1) - 1.4) < 0.24 && q.v < 25 * TALL ? 0.5 : 0.8);
const lampTone = (q: Spot): number => (Math.abs(((q.u / 0.52) % 1) - 0.5) > 0.39 || Math.abs(q.v / TALL - 30.6) < 0.2 ? of(F.red, 0.16) : q.lit ? of(F.ember, q.sun > -0.3 ? 1 : 0.86) : of(F.thatch, q.sun > 0.3 ? 0.9 : q.sun > -0.3 ? 0.76 : 0.55));
function pierTop(q: Spot, light: number): number {
  const row = Math.floor(q.u / 3.4), id = Math.floor(q.v * 1.5 + 0.5 * (row & 1));
  return of(F.crag, light + 0.14 * (hash2(row, id, 661) - 0.5) - (q.u / 3.4 - row < 0.26 ? 0.16 : 0) + (Math.abs(q.v) > 0.8 ? 0.1 : 0));
}
/** The docks' boulder: each face a tone of its own, worn pale along its brow, cracked. */
const boulderTone = (q: Spot): number => {
  // the hut's floor, dark under the straw but for its edge
  if (q.n[1] > 0.9) return of(F.crag, Math.hypot(q.at[0] - SPOT.docks[0], q.at[2] - SPOT.docks[1]) < 7 ? 0.08 : q.sun < 0 ? 0.4 : 0.78);
  const lit = q.sun < 0 ? 0.14 + 0.16 * hash2(q.part, 1, 663) : 0.4 + 0.34 * clamp01(q.sun) + 0.14 * (hash2(q.part, 1, 663) - 0.5);
  return of(F.crag, clamp01(lit + (q.v > 0.86 ? 0.16 : 0) - (Math.abs(noise2(q.at[1] / 2.2, q.u * 2 + q.part, 664) - 0.5) < 0.05 ? 0.3 : 0) + 0.12 * (noise2(q.u * 5, q.v * 3, 665) - 0.5)));
};
const flagTone = (q: Spot): number => (q.v < 1 ? of(F.tin, 0.62) : q.v < 2 ? of(F.crag, 0.02) : of(F.lime, 0.96));

/** A tarred board weathered red-brown: each its own tone, a streak along it, dark where it ends. */
function plankTone(q: Spot, l: Light): number {
  const own = hash2(Math.floor(q.at[2] / 2.7), q.part, 664), up = q.n[1] > 0.6;
  if (!up) return of(F.cliff, 0.14 + 0.1 * own);
  return of(F.cliff, clamp01((l.dark ? 0.44 : 0.64) + 0.24 * (own - 0.5) + (q.v > 0.8 ? 0.08 : q.v < 0.14 ? -0.12 : 0) - (Math.abs(q.u) > 0.86 ? 0.24 : 0)));
}
const wood = (_: Spot, l: Light): number => of(F.boards, l.light + l.rough);
const TONES: Readonly<Record<number, (q: Spot, l: Light) => number>> = {
  [MADE.plaster]: (q) => wall(F.lime, q),
  [MADE.ochre]: (q) => wall(F.ochre, q),
  [MADE.boards]: (q) => wall(F.boards, q),
  [MADE.sauna]: (q) => wall(F.hut, q),
  [MADE.tin]: (q) => roof(F.tin, q),
  [MADE.redTin]: (q) => roof(F.red, q),
  [MADE.plank]: (q) => roof(F.boards, q),
  [MADE.drum]: drum,
  [MADE.rim]: (q, l) => of(F.lime, l.light + 0.06 + (Math.abs(((q.u / 0.22) % 1) - 0.5) > 0.42 ? -0.14 : 0)),
  [MADE.iron]: ironTone,
  [MADE.glass]: lampTone,
  [MADE.dome]: (q) => round(F.red, q.sun, 0.92),
  [MADE.brick]: (_, l) => of(F.red, (l.dark ? 0.2 : 0.5) + 1.4 * l.rough),
  [MADE.post]: wood,
  [MADE.log]: wood,
  [MADE.walk]: (q, l) => plankTone(q, l),
  [MADE.leg]: (_, l) => of(F.cliff, (l.dark ? 0.2 : 0.4) + 1.2 * l.rough),
  [MADE.rail]: (q) => of(F.crag, q.at[1] < 2.6 ? 0.4 : 0.84),
  [MADE.sign]: (_, l) => of(F.boards, 0.72 + 0.3 * l.light + l.rough),
  [MADE.plaque]: () => of(F.crag, 0.05),
  [MADE.deck]: (_, l) => of(F.boards, l.light + l.rough + 0.05),
  [MADE.thatch]: thatch,
  [MADE.pier]: (q, l) => pierTop(q, l.light),
  [MADE.pierSide]: (q) => pierSide(q),
  // paler than the rock she is hewn from, and than the iron she holds
  [MADE.carved]: (q, l) => of(F.crag, (l.dark ? 0.44 : 0.62 + 0.3 * clamp01(q.sun)) + l.rough),
  [MADE.pan]: (_, l) => of(F.crag, l.dark ? 0.08 : 0.26),
  // dark earth in the middle, low roses along the kerb
  [MADE.bed]: (q, l) => (q.v < 1.62 ? (hash2(Math.floor(q.u * 3.2), Math.floor(q.v * 9), 666) > 0.55 ? of(F.red, 0.96) : of(F.turf, 0.4)) : of(F.cliff, 0.18 + l.rough)),
  [MADE.ball]: (q, l) => of(F.lime, (l.dark ? 0.26 : 0.6 + 0.3 * clamp01(q.sun)) + l.rough),
  [MADE.pennant]: (q, l) => of([F.red, F.ochre, F.lime, F.tin][q.part % 4]!, l.dark ? 0.6 : 0.9),
  [MADE.cloth]: flagTone,
  [MADE.slab]: (_, l) => of(F.crag, l.light + 0.08 + l.rough),
  [MADE.boulder]: boulderTone,
  // red-brown posts, that stand out from the dark under the straw
  [MADE.stake]: (q, l) => of(F.cliff, (l.dark ? 0.46 : 0.62) + l.rough),
  [MADE.lamp]: (q) => (q.lit ? of(F.ember, 0.86) : of(F.thatch, 0.4)),
  [MADE.pot]: (q) => of(F.crag, q.n[1] > 0.6 ? 0.34 : 0.2),
  [MADE.hollow]: () => of(F.boards, 0),
  [MADE.ash]: (_, l) => of(F.crag, 0.14 + l.rough),
};
export function thingTone(q: Spot): number {
  const dark = q.sun < 0.08, light = dark ? 0.32 : 0.52 + 0.4 * clamp01(q.sun), rough = 0.16 * (noise2(q.at[0] * 0.7, q.at[1] * 0.9 + q.at[2] * 0.7, 660) - 0.5);
  return TONES[q.made]!(q, { dark, light, rough });
}
/** The pier's side: rough courses, dark arches that the sea runs through, weed at the waterline. */
function pierSide(q: Spot): number {
  const at = ((q.u / 13) % 1) - 0.5, arch = Math.abs(at) < 0.24 && q.v < 3.2 * Math.sqrt(Math.max(0, 1 - (at / 0.24) ** 2));
  if (arch) return of(F.crag, 0);
  if (q.v < 0.7) return of(F.turf, 0.1);
  const row = Math.floor(q.v / 1.4), id = Math.floor(q.u / 2.6 + 0.5 * (row & 1)), dark = q.sun < 0.08;
  return of(F.crag, (dark ? 0.3 : 0.52) + 0.18 * (hash2(id, row, 662) - 0.5));
}
