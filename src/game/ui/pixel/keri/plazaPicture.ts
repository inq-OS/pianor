import { PLAZA_WAY, type PlazaPlan } from '../../../../core/layout/plaza.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { World } from '../../../../core/world/world.ts';
import { createBitmap, type Bitmap } from '../bitmap.ts';
import { cropTogether, type Overlay } from '../pack.ts';
import { clamp01, smoothstep as smooth } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { LiveRecorder, type LiveWater } from '../paint/live.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import type { SmokeTones } from '../paint/smoke.ts';
import { add, Build, cross, dot, mul, norm, rayOf, seen, Stage, sub, viewFrom, type Corner, type Tri, type V3, type View } from '../paint/stage.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { bushAt } from './kit/bushes.ts';
import { brushOn, optionsOf, type KitBrush } from './kit/kit.ts';
import { sea, type SeaGround } from './kit/water.ts';
import { boardLeaf, roofTone, wallTone, type Look } from './plazaHouses.ts';
import { F, of, R, SHARED } from './plazaInks.ts';
import { nightfall, nightSky, unlit, type Lamp } from './plazaNight.ts';
import { brickTone, DRUM, drumReach, drumTone, rimTone } from './plazaTower.ts';
import { anchor, bunting, creels, gull, net, oars, rack, ring, rock, sailing, shallows, sign, skerry, standing, well, wheel, type Put } from './plazaProps.ts';
import { serpents } from './plazaSerpent.ts';
import { paintShoreTree } from './shoreTree.ts';
import { paintEarth, paintTree, treeShade, type TreeAge, type TreeInks } from './plazaTree.ts';

/**
 * The village plaza seen from over the cinema's roof, looking west (`docs/keri/scene-plaza.md`): the round of worn
 * cobbles with its bed in the middle of the picture, where the player plants a tree (`plazaTree.ts`), the way in between the red shed and the lighthouse, the path to
 * the pier round the old boat shed. It is painted once; what lives in it (the clouds, the sea, the flags, the smoke) is
 * handed to the game apart, which moves it on the place's wind.
 *
 * Metres: the lighthouse is the origin, x east, z north, y up from the sea, as in the world model
 * (`content/world/keri.json`). The paving follows the 1991 game's town streets: a pale ground of worn stone with no
 * drawn joints, warm rounded cobbles in drifts, and the cast shade carrying the plane.
 */

const PLAZA_W = 640, PLAZA_H = 360;
const DEG = Math.PI / 180;
type Flat = readonly [number, number];

export const plazaRuns = (): Readonly<Record<string, readonly number[]>> => SHARED.fine;
export const plazaPalette = (phase: SkyPhase): readonly number[] => SHARED.at(phase);

// ---- where things are

const EYE: V3 = [48, 19, -19], AT: V3 = [8.4, 5.5, -24.8];
const lookOver = (): View => viewFrom(EYE, AT, 320 / Math.tan(30 * DEG), 320, 230);
/** The sun stands in the south-west, behind the houses: their near walls lie in shade and their shadows come toward the viewer. */
const SUN = norm([-0.55, 0.98, -0.7]);
/** The plaza's level over the sea, its middle and its half widths. */
const LEVEL = 2.2, MID: Flat = [12, -22.5], WIDE = 10.8, DEEP = 8.6;
/** The road in from the warden's house, its near end (the hills' painter winds the rest of it, `hills`), and the path to the pier round the boat shed. */
const ROAD: readonly Flat[] = [[1.5, -18.5], [-2.5, -13.6], [-8.6, -9.2], [-17, -6]];
/** The small path to the red shed's doors, and the cobbled lane that goes in between the side building and the cinema. */
const DOORS: readonly Flat[] = [[-4.6, -22.8], [-1.5, -22.4], [2.4, -22.4]], LANE: readonly Flat[] = [[14, -17], [16.8, -14], [19, -11.6], [21, -9], [23, -4]];
const PIER: readonly Flat[] = [[12.6, -29.8], [10.9, -34.6], [10.6, -41], [14, -46.5], [22, -49.5], [30, -51], [36.8, -54]];

/** How far out a place of the plaza lies: 0 in its middle, 1 on its rim, which is an egg and no circle. */
const out = (x: number, z: number): number => {
  const a = Math.atan2((z - MID[1]) / DEEP, (x - MID[0]) / WIDE);
  return Math.hypot((x - MID[0]) / WIDE, (z - MID[1]) / DEEP) / (1 + 0.06 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7));
};
const rim = (a: number, q = 1): Flat => { const m = q * (1 + 0.06 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7)); return [MID[0] + WIDE * m * Math.cos(a), MID[1] + DEEP * m * Math.sin(a)]; };
/** How far a place is from a path's middle, in metres. */
const off = (line: readonly Flat[], x: number, z: number): number => {
  let best = 1e9;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1]!, [c, d] = line[i]!, dx = c - a, dz = d - b, t = clamp01(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - a - dx * t, z - b - dz * t));
  }
  return best;
};
/** Tells how far inside the coast a place is, in metres (below 0 on the sea). Asked for every pixel, so the coast is laid out flat once. */
function shoreOf(coast: readonly Flat[]): (x: number, z: number) => number {
  const count = coast.length, side = Float64Array.from(coast.flatMap(([a, b], i) => { const [c, d] = coast[(i + 1) % count]!; return [a, b, c - a, d - b, 1 / ((c - a) ** 2 + (d - b) ** 2 + 1e-9)]; }));
  return (x, z) => {
    let best = Infinity, inside = false;
    for (let i = 0; i < side.length; i += 5) {
      const px = x - side[i]!, pz = z - side[i + 1]!, dx = side[i + 2]!, dz = side[i + 3]!, t = Math.max(0, Math.min(1, (px * dx + pz * dz) * side[i + 4]!));
      const ox = px - dx * t, oz = pz - dz * t, far = ox * ox + oz * oz;
      if (far < best) best = far;
      if (pz < 0 !== pz < dz && px < (pz / dz) * dx) inside = !inside;
    }
    return (inside ? 1 : -1) * Math.sqrt(best);
  };
}

/** The nineties' lean: what stands tall fans out from the picture's middle, more the higher it is. */
const FAN = 0.07, FLAT = norm([AT[0] - EYE[0], 0, AT[2] - EYE[2]]), ACROSS = cross([0, 1, 0], FLAT);
const fan = (p: V3): V3 => {
  const q = sub(p, EYE), side = Math.max(-1.2, Math.min(1.2, dot(q, ACROSS) / Math.max(1, dot(q, FLAT))));
  return add(p, mul(ACROSS, FAN * side * Math.max(0, p[1] - LEVEL)));
};

// ---- the blocks

const MADE = { none: 0, wall: 1, roof: 2, tower: 3, iron: 4, kerbTop: 5, kerbSide: 6, soil: 7, leaf: 8, rim: 9, brick: 10, post: 11, ball: 12 } as const;

interface House { at: Flat; long: number; short: number; turn: number; wall: number; roof: number; flare: number; lean: Flat; eaves: number; hip: boolean; walls: readonly number[]; tiles: readonly number[]; look: Look }
const HOUSES: readonly House[] = [
  // the lighthouse's side building, the cinema, the red shed, the old boat shed
  { at: [9, -5.6], long: 15.8, short: 6.8, turn: -14, wall: 4.3, roof: 3.7, flare: 0.19, lean: [0.55, -0.9], eaves: 0.9, hip: true, walls: F.lime, tiles: F.tin, look: 'tin' },
  { at: [31.4, -12.4], long: 13, short: 7.8, turn: -76, wall: 4.5, roof: 4.9, flare: 0.2, lean: [0.5, -0.3], eaves: 1, hip: false, walls: F.tan, tiles: F.tile, look: 'cinema' },
  { at: [-8, -21.7], long: 14, short: 6, turn: 71, wall: 3.4, roof: 3.2, flare: 0.15, lean: [-0.7, 0.2], eaves: 0.75, hip: false, walls: F.tan, tiles: F.tile, look: 'shed' },
  { at: [5.6, -36.7], long: 10, short: 5.4, turn: 80, wall: 3.5, roof: 3.6, flare: 0.22, lean: [1, 0.45], eaves: 0.8, hip: false, walls: F.boards, tiles: F.boards, look: 'boats' },
  { at: [55.7, -34.3], long: 4, short: 3.5, turn: 0, wall: 2.6, roof: 1.3, flare: 0.1, lean: [0.2, 0], eaves: 0.4, hip: false, walls: F.boards, tiles: F.boards, look: 'plain' },
  // the warden's house, drawn where the road leads to it
  { at: [-102, 16], long: 28.2, short: 8.8, turn: -25, wall: 3.6, roof: 4, flare: 0.05, lean: [0, 0], eaves: 0.6, hip: false, walls: F.lime, tiles: F.tin, look: 'warden' },
];

const corner = (p: V3, u: number, v: number, n: V3): Corner => ({ p, u, v, n });
/** A plain house: four walls that widen upward, a roof that sags along its ridge and curls at its eaves. Its part is its number, twice for walls and roof. */
function house(b: Build, h: House, k: number): void {
  const u: V3 = [Math.cos(h.turn * DEG), 0, Math.sin(h.turn * DEG)], w: V3 = [-u[2], 0, u[0]], L = h.long / 2, W = h.short / 2;
  const at = (a: number, c: number, y: number, s: number): V3 => add([h.at[0] + (h.lean[0] * y) / h.wall, LEVEL + y, h.at[1] + (h.lean[1] * y) / h.wall], add(mul(u, a * s), mul(w, c * s)));
  const wide = (y: number): number => 1 + h.flare * Math.max(0, Math.min(1, y / h.wall)) ** 1.6;
  const rings: readonly (readonly [Flat, Flat, V3])[] = [[[-1, 1], [1, 1], w], [[1, -1], [-1, -1], mul(w, -1)], [[1, 1], [1, -1], u], [[-1, -1], [-1, 1], mul(u, -1)]];
  for (const [f, [from, to, n]] of rings.entries()) for (let i = 0; i < 6; i++) for (let j = -1; j < 5; j++) {
    const c = (di: number, dj: number): Corner => { const t = (i + di) / 6, y = j + dj < 0 ? -1.5 : (h.wall * (j + dj)) / 5; return corner(at((from[0] + (to[0] - from[0]) * t) * L, (from[1] + (to[1] - from[1]) * t) * W, y, wide(y)), t, y / h.wall, n); };
    b.quad(c(0, 0), c(1, 0), c(1, 1), c(0, 1), MADE.wall, k * 10 + f);
  }
  if (h.look === 'boats') for (const g of [-1, 1]) {
    // the leaves of the big door, swung open
    const hinge = at(L, 0.7 * W * g, 0.05, 1), out3 = mul(norm(add(mul(u, 0.7), mul(w, g))), 1.7), up: V3 = [0, 2.7, 0], n = norm(cross(out3, up));
    b.quad(corner(hinge, 0, 0, n), corner(add(hinge, out3), 1, 0, n), corner(add(add(hinge, out3), up), 1, 1, n), corner(add(hinge, up), 0, 1, n), MADE.leaf, k * 10 + (g > 0 ? 8 : 9));
  }
  const EX = 1 + h.eaves / L, EY = 1 + h.eaves / W, ridge = h.hip ? Math.max(0.12, 1 - (1.05 * W) / L) : EX;
  const roofAt = (s: number, a: number, q: number): V3 => {
    const sg = s % 2 ? -1 : 1, al = s < 2 ? a * (EX * (1 - q) + ridge * q) : sg * (EX * (1 - q) + ridge * q), be = s < 2 ? sg * EY * (1 - q) : a * EY * (1 - q);
    const y = h.wall - 0.35 + (h.roof + 0.35) * q ** 1.22 - 0.18 * h.roof * (1 - Math.min(1, (al * al) / (EX * EX))) * q + 0.4 * Math.abs(al / EX) ** 6 * (1 - q);
    return at(al * L, be * W, y, 1 + h.flare);
  };
  for (let s = 0; s < (h.hip ? 4 : 2); s++) for (let i = 0; i < 14; i++) for (let j = 0; j < 6; j++) {
    const n0 = norm(cross(sub(roofAt(s, 0.2, 0.5), roofAt(s, -0.2, 0.5)), sub(roofAt(s, 0, 0.7), roofAt(s, 0, 0.3)))), n = n0[1] < 0 ? mul(n0, -1) : n0;
    const c = (di: number, dj: number): Corner => corner(roofAt(s, -1 + (2 * (i + di)) / 14, (j + dj) / 6), (i + di) / 14, (j + dj) / 6, n);
    b.quad(c(0, 0), c(1, 0), c(1, 1), c(0, 1), MADE.roof, k * 10 + 4 + s);
    if (j === 0) { const lip = (q: Corner): Corner => ({ ...q, p: add(q.p, [0, -0.24, 0]), v: -0.1 }); b.quad(lip(c(0, 0)), lip(c(1, 0)), c(1, 0), c(0, 0), MADE.roof, k * 10 + 4 + s); }
  }
  if (!h.hip) for (const g of [-1, 1]) for (let i = 0; i < 10; i++) {
    const c = (t: number, top: boolean): Corner => { const y = top ? h.wall - 0.1 + (h.roof - 0.2) * (1 - Math.abs(t)) ** 1.22 : h.wall; return corner(at(g * L, t * W, y, 1 + h.flare), (1 - g * t) / 2, y / h.wall, mul(u, g)); };
    b.quad(c(-1 + i / 5, false), c(-1 + (i + 1) / 5, false), c(-1 + (i + 1) / 5, true), c(-1 + i / 5, true), MADE.wall, k * 10 + (g > 0 ? 2 : 3));
  }
}

/** A round thing turned on its own upright: rings of [half width, height]. `u` is the turn in radians, `v` the height. */
function lathe(b: Build, foot: V3, rings: readonly Flat[], made: (i: number) => number, part: number, sides: number): void {
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const [r0, y0] = rings[i - 1]!, [r1, y1] = rings[i]!, c = (j: number, r: number, y: number): Corner => {
      const a = (j / sides) * Math.PI * 2;
      return corner(add(foot, [r * Math.cos(a), y, r * Math.sin(a)]), a, y, norm([(y1 - y0) * Math.cos(a), r0 - r1, (y1 - y0) * Math.sin(a)]));
    };
    b.quad(c(k, r0, y0), c(k + 1, r0, y0), c(k + 1, r1, y1), c(k, r1, y1), made(i), part);
  }
}
function tower(b: Build): void {
  lathe(b, [0, LEVEL, 0], Array.from({ length: 25 }, (_, i): Flat => [drumReach((DRUM * i) / 24), (DRUM * i) / 24]), () => MADE.tower, 900, 96);
  const top = drumReach(DRUM);
  lathe(b, [0, LEVEL, 0], [[top, DRUM - 0.2], [top + 0.75, DRUM + 0.25], [top + 0.85, DRUM + 1], [0, DRUM + 1]], () => MADE.rim, 901, 96);
  // the gallery's rail, mostly over the picture's edge
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, at = (y: number, j = i): V3 => [(top + 0.5) * Math.cos((j / 40) * Math.PI * 2), LEVEL + y, (top + 0.5) * Math.sin((j / 40) * Math.PI * 2)]; if (a >= 0) b.pole([at(DRUM + 1), at(DRUM + 2.2)], () => 0.05, MADE.iron, 903, 5, false); b.pole([at(DRUM + 1.6), at(DRUM + 1.6, i + 1)], () => 0.05, MADE.iron, 903, 5, false); }
}
/** A crooked chimney of brick, each few courses set a little off the last, a slab and a pot on top. */
function chimney(b: Build, at: V3, s: number, part: number): void {
  let y = 0;
  for (let i = 0; i < 4; i++) { const o = 0.09 * s * (i + 1) * (i % 2 ? 0.8 : 1.1), high = 0.36 * s; b.box(add(at, [o, y + high / 2, o * 0.4]), [0.42 * s, 0, 0.1], [0, high / 2, 0], [-0.1, 0, 0.36 * s], MADE.brick, part); y += high; }
  b.box(add(at, [0.36 * s, y + 0.07 * s, 0.14 * s]), [0.54 * s, 0, 0.1], [0, 0.08 * s, 0], [-0.1, 0, 0.48 * s], MADE.rim, part + 1);
  b.pole([add(at, [0.36 * s, y + 0.1 * s, 0.14 * s]), add(at, [0.4 * s, y + 0.62 * s, 0.14 * s])], (t) => (0.24 - 0.05 * t) * s, MADE.brick, part + 2, 10);
}
/** A place on a house's ridge, `a` metres from its middle, `down` metres under the ridge's top line: where a chimney has its foot, well inside the roof. */
function onRidge(h: House, a: number, down: number): V3 {
  const y = h.wall + 0.82 * h.roof, k = y / h.wall, t = h.turn * DEG;
  return [h.at[0] + h.lean[0] * k + Math.cos(t) * a, LEVEL + y - down, h.at[1] + h.lean[1] * k + Math.sin(t) * a];
}
/** A stove's pipe with a knee in it and a tin hat. */
function stovepipe(b: Build, at: V3, part: number): void {
  const p = (x: number, y: number, z: number): V3 => add(at, [x, y, z]);
  b.pole([p(0, -0.4, 0), p(0.08, 1.1, 0.05), p(0.42, 1.5, 0.12), p(0.4, 2.2, 0.12)], () => 0.17, MADE.iron, part, 8);
  lathe(b, p(0.4, 2.35, 0.12), [[0.42, 0], [0.04, 0.32]], () => MADE.iron, part + 1, 10);
}
/** The cinema's own chimney, the nearest thing to the viewer. */
const CINEMA_STACK: V3 = onRidge(HOUSES[1]!, 0.6, 0.75);
const BED = 2.6, KERB = 0.5, FOOT: V3 = [MID[0], LEVEL, MID[1]];
const bed = (b: Build): void => lathe(b, FOOT, [[BED, -0.1], [BED * 1.02, KERB], [BED * 0.8, KERB + 0.04], [BED * 0.78, KERB - 0.16], [0, KERB - 0.08]], (i) => [0, MADE.kerbSide, MADE.kerbTop, MADE.kerbSide, MADE.soil][i]!, 950, 56);

/** The markers round the rim: square stone posts with a cap and a ball on top, after the 1991 game's harbour town; two stand at each way in. There are eight, like the notes of a scale, each clear of the houses and the picture's edge, for a game to be played on them. Told by their turn round the plaza. */
const MARKERS: readonly number[] = [79, 113, 139, 166, 196, 224, 283, 313].map((a) => a * DEG);
/** One of them, `n` its number: each leans its own little way. */
function marker(b: Build, a: number, n: number): void {
  const [x, z] = rim(a, 1.03), h = (k: number): number => hash2(n, k, 301), turn = 0.5 + 0.5 * h(1), tall = 1.12 + 0.1 * h(2), lean: V3 = [0.12 * (h(3) - 0.5), 0, 0.12 * (h(4) - 0.5)];
  const u: V3 = [Math.cos(turn), 0, Math.sin(turn)], w: V3 = [-u[2], 0, u[0]], at = (y: number): V3 => add([x, LEVEL + y, z], mul(lean, y)), part = 960 + n * 3;
  const block3 = (y: number, half: number, high: number, k: number): number => b.box(at(y + high / 2), mul(u, half), [0, high / 2, 0], mul(w, half), MADE.post, part + k);
  block3(-0.1, 0.44, tall + 0.1, 0);
  block3(tall, 0.52, 0.18, 1);
  const r = 0.52, foot = at(tall + 0.1);
  lathe(b, foot, Array.from({ length: 9 }, (_, i): Flat => { const t = (i / 8) * Math.PI; return [Math.max(0.02, r * Math.sin(t)), r - r * Math.cos(t)]; }), () => MADE.ball, part + 2, 18);
}
/** The wild bushes and the roses: round things, told by their middle and how far round they are. */
interface Round { x: number; y: number; z: number; r: number }
/** The low roses in the bed: a ring of small bushes along its kerb, the middle left free for the tree. */
const ROSES: readonly Round[] = Array.from({ length: 20 }, (_, i) => { const a = (i + 0.5 * hash2(i, 1, 391)) * ((Math.PI * 2) / 20), r = BED * (0.67 + 0.05 * hash2(i, 2, 391)), high = 0.25 + 0.11 * hash2(i, 3, 391); return { x: MID[0] + r * Math.cos(a), y: LEVEL + KERB + high * 0.7, z: MID[1] + r * Math.sin(a), r: high }; });
/** None may look over a roof's edge, or it seems to grow on the roof. */
const WILD: readonly Round[] = ([[-6.5, -34, 1.7], [-2, -31.5, 1.9], [-15.5, -12.5, 1.3], [-30, -44, 1.3], [-32, -46, 1], [-56, -10, 1.7], [6.8, -50.6, 1.2]] as const).map(([x, z, r]) => ({ x, y: LEVEL + r * 0.6, z, r }));

/** Where a window shines out of a house's long wall toward the plaza, `along` and `high` as its painter tells them. */
function shining(k: number, along: number, high: number, strong: number, reach: number): Lamp {
  const h = HOUSES[k]!, u: V3 = [Math.cos(h.turn * DEG), 0, Math.sin(h.turn * DEG)], w: V3 = [-u[2], 0, u[0]], wide = 1 + h.flare * (high / h.wall) ** 1.6;
  const to = mul(w, -1), on = add(mul(u, h.long / 2 - along), mul(w, -h.short / 2));
  const p = fan(add([h.at[0] + (h.lean[0] * high) / h.wall, LEVEL + high, h.at[1] + (h.lean[1] * high) / h.wall], mul(on, wide)));
  return { at: add(p, mul(to, 0.12)), to, strong, reach };
}
/** The boat shed's number among the houses' parts: no lamplight falls on it, or it looks lit from within through its open door. */
const BOATS = HOUSES.findIndex((h) => h.look === 'boats') + 1;
/** The windows that light the plaza before the player adds anything: the red shed's two and the cinema's two behind its roof. The lighthouse's own windows, its boarded side building and the boat shed stay dark. */
const windowLamps = (): Lamp[] => [
  shining(2, 3.5, 1.85, 1.5, 5), shining(2, 10.6, 1.85, 1.5, 5),
  shining(1, 3, 2, 1.9, 4.4), shining(1, 9.6, 2, 1.9, 4.4),
];
/** Where no lamp reaches: what stands up in the air (the roofs' ironwork) keeps the night's own colours. */
const AIR: V3 = [0, 1000, 0];
/** The lighthouse's own light, over the picture's edge. It is told higher than it hangs, or the gallery's rim would keep it off the whole plaza. */
const GREAT_LIGHT: Lamp = { at: [2, LEVEL + 46, -3], strong: 1.6, reach: 38 };

// ---- the paint

interface Ground { p: V3; far: number; inland: number }

/** The painted plaza at one hour, as `sceneLife.ts` shows it. */
export interface PlazaPicture {
  palette: readonly number[];
  /** The whole picture, its sky bare: one look, for nothing in it is painted in a loop. */
  frames: Bitmap[];
  /** What stands before the sky where the clouds go: the lighthouse. */
  fore: Overlay;
  clouds: { x: number; y: number; bitmap: Bitmap }[];
  /** The sea's strokes, lit as the game runs (`paint/live.ts`). */
  water: LiveWater;
  /** The gulls' colour, a place of the palette. */
  gull: number;
  /** The tones of the thread of smoke over the far knoll's fire. */
  smoke: SmokeTones;
  /** The carnival flags in still air, back to front, each with its corner in the picture; the wind moves them (`sway.ts`). */
  flags: { x: number; y: number; bitmap: Bitmap }[];
  /** The ropes they hang on, laid over them. */
  ropes: Overlay;
}

/** The fat lighthouse's foot would come out through the side building's roof, so where the two meet the roof goes before it. */
function behindRoof(stage: Stage, tris: readonly Tri[]): void {
  const roof = new Stage(stage.w, stage.h, stage.view);
  roof.lay(tris.filter((t) => t.made === MADE.roof && Math.floor(t.part / 10) === 1));
  for (let i = 0; i < roof.made.length; i++) {
    if (!roof.made[i] || stage.made[i] !== MADE.tower) continue;
    const three = (a: Float32Array): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
    stage.set(i, roof.far[i]!, roof.made[i]!, roof.part[i]!, roof.uv[i * 2]!, roof.uv[i * 2 + 1]!, three(roof.n), three(roof.at));
  }
}

/** Paints the plaza of `world` at an hour; `age` is how far the player's tree has grown. */
export function paintPlaza(world: World, plan: PlazaPlan, phase: SkyPhase, age: TreeAge = 'none', cut?: (name: string, mask: Uint8Array) => void): PlazaPicture {
  const inland = shoreOf(world.coast), { w, h } = plan.fine, view = lookOver(), stage = new Stage(w, h, view), pic = new Uint8Array(w * h), b = new Build();
  b.bend = fan;
  HOUSES.forEach((q, k) => house(b, q, k + 1));
  tower(b);
  chimney(b, onRidge(HOUSES[0]!, -1.6, 0.9), 1.35, 910);
  stovepipe(b, add(onRidge(HOUSES[0]!, 3.4, 1.1), [0.3, 0, -1]), 915);
  chimney(b, CINEMA_STACK, 0.95, 920);
  chimney(b, onRidge(HOUSES[5]!, 9, 0.9), 1.6, 925);
  bed(b);
  MARKERS.forEach((a, n) => marker(b, a, n));
  stage.lay(b.tris);
  behindRoof(stage, b.tris);
  // what the sun does not reach: the same shapes seen from the sun
  const from = add([10, LEVEL, -20], mul(SUN, 300)), dark = new Stage(1100, 1100, viewFrom(from, [10, LEVEL, -20], 3300, 550, 550));
  dark.lay(b.tris);
  const crown = treeShade(age, view.k / seen(view, FOOT)[2]).map((q): Round => ({ x: MID[0] + ACROSS[0] * q.across, y: LEVEL + KERB + q.up, z: MID[1] + ACROSS[2] * q.across, r: q.r }));
  const shaded = (p: V3): boolean => {
    const s = seen(dark.view, p), x = Math.floor(s[0]), y = Math.floor(s[1]);
    if (x >= 0 && y >= 0 && x < 1100 && y < 1100 && dark.far[y * 1100 + x]! < s[2] - 0.2) return true;
    return [...crown, ...ROSES, ...WILD].some((q) => { const d = sub([q.x, q.y, q.z], p), t = dot(d, SUN); return t > 0 && dot(d, d) - t * t < q.r * q.r * 0.9; });
  };
  const put = (x: number, y: number, c: number): void => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < w && py < h) pic[py * w + px] = c; };
  const brush = brushOn({ width: w, height: h, pixels: pic }, SHARED, phase, -0.7);
  const night = brush.hour.night, dusk = phase === 'dusk', { horizon } = plan;
  const ground = new Array<Ground | undefined>(w * h);
  for (let y = horizon + 1; y < h; y++) for (let x = 0; x < w; x++) {
    const d = rayOf(view, x, y), hit = (lvl: number): V3 => add(EYE, mul(d, (lvl - EYE[1]) / d[1]));
    let p = hit(LEVEL), deep = inland(p[0], p[2]);
    if (deep < 14) for (let k = 0; k < 3; k++) { p = hit(Math.max(0, Math.min(LEVEL, 0.17 * deep))); deep = inland(p[0], p[2]); }
    ground[y * w + x] = { p, far: dot(sub(p, EYE), view.ahead), inland: deep };
  }
  paintSky(put, w, horizon);
  const sky = pic.slice(), live = new LiveRecorder(w, h, () => pic, horizon, PLAZA_WAY, R.foam);
  live.on = true;
  paintSea({ ...brush, live }, ground, horizon, phase === 'day');
  live.on = false;
  const open = pic.slice();
  for (let i = 0; i < pic.length; i++) { const g = ground[i], c = g && g.inland <= 0 && g.far < 118 ? shallows(i % w, Math.floor(i / w), -g.inland) : undefined; if (c !== undefined) pic[i] = c; }
  offshore(put);
  for (let i = 0; i < pic.length; i++) {
    const g = ground[i];
    if (g && g.inland > 0 && g.far < stage.far[i]! - 0.02) { stage.made[i] = 0; stage.part[i] = 0; stage.far[i] = 1e9; }
    const made = stage.made[i]!, x = i % w, y = Math.floor(i / w);
    if (made) pic[i] = block(stage, i, shaded, night || dusk);
    else if (g && g.inland > 0) pic[i] = land(g, x, y, shaded);
  }
  const hidden = (x: number, y: number, far: number): boolean => stage.far[Math.round(y) * w + Math.round(x)]! < far;
  hills((x, y, c) => {
    const i = y * w + x;
    if (x < 0 || x >= w || stage.far[i]! < 90) return;
    // what the hill hides is gone: no line is drawn round it afterwards
    if (y > 113 && stage.made[i]) { stage.made[i] = 0; stage.part[i] = 0; stage.far[i] = 1e9; }
    pic[i] = c;
  }, (x, y) => ground[y * w + x]!.p);
  const free: Put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h && !stage.made[y * w + x]) pic[y * w + x] = c; };
  boulders(free, ground);
  flowers(free, ground, stage);
  growth(put, ground, hidden, shaded);
  sign(free, 485, 147);
  for (const q of [...WILD].sort((a, c) => seen(view, [c.x, c.y, c.z])[2] - seen(view, [a.x, a.y, a.z])[2])) {
    const [x, y, far] = seen(view, [q.x, q.y, q.z]), r = (q.r * view.k) / far, clear = { ...brush, put: (px: number, py: number, c: number): void => { if (!hidden(px, py, far)) put(px, py, c); } };
    bushAt(clear, [{ x, y, r }, { x: x - r * 0.9, y: y + r * 0.35, r: r * 0.7 }, { x: x + r * 0.85, y: y + r * 0.4, r: r * 0.66 }], F.bush, Math.round(q.x * 5), y + r * 0.7);
    // grass before its foot, so it stands in the meadow
    for (let dx = Math.round(-1.6 * r); dx < 1.6 * r; dx++) for (let k = Math.round(2.6 * hash2(dx, Math.round(q.x), 373)); k >= 0; k--) clear.put(Math.round(x) + dx, Math.round(y + r * 0.7 - 1.8 * Math.abs(dx / (1.6 * r)) ** 2 + 1.4 * noise2(dx / 3, q.z, 374)) - k, k > 1 ? of(F.far, 0.2) : of(F.bush, 0.5));
  }
  outline(stage, pic);
  const unplanted = pic.slice();
  planted(brush, view, age);
  // the bed with its roses and tree, told at once: the grain and the night change pixels all over
  const bedMask = Uint8Array.from(pic, (c, i) => (c !== unplanted[i] || stage.part[i] === 950 ? 1 : 0));
  gear(put);
  const perch = seen(view, fan(add(CINEMA_STACK, [0.38, 1.98, 0.14])));
  gull(put, perch[0], perch[1]);
  const bare = pic.slice();
  serpents(put);
  const high = pic.map((c, i) => (c === bare[i] ? 0 : 1)), before = pic.map((c, i) => (c === sky[i] ? 0 : 1)), covered = pic.map((c, i) => (c === open[i] ? 0 : 1));
  // in the half light and by night the sea's tones stand further apart to the eye: the day's grain would be static there
  if (phase === 'day') grain(pic, w, [{ run: F.sea, dash: 3 }], { seed: 7, strength: 0.3 });
  grain(pic, w, [{ run: F.tan, dash: 2 }, F.crag, F.shingle, F.far, F.bush], { seed: 9, strength: 0.1 });
  grain(pic, w, [{ run: F.tin, dash: 2 }, { run: F.tile, dash: 2 }, { run: F.boards, dash: 2 }], { seed: 10, strength: 0.05 });
  grain(pic, w, [{ run: F.lime, dash: 2 }], { seed: 8, strength: 0.05 });
  if (night) {
    nightSky(pic, w, horizon);
    const up: V3 = [0, 1, 0], three = (a: Float32Array, i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
    nightfall(pic, w, (i) => (high[i] ? { p: AIR, n: up } : stage.made[i] ? { p: three(stage.at, i), n: three(stage.n, i), unlit: Math.floor(stage.part[i]! / 10) === BOATS } : (ground[i]?.inland ?? -1) > 0 ? { p: ground[i]!.p, n: up } : undefined), b.tris, GREAT_LIGHT, windowLamps());
  }
  live.settle();
  handCuts(cut, stage, bedMask, high);
  const picture: Bitmap = { width: w, height: h, pixels: pic }, fore = createBitmap(w, h), clouds = CLOUDS.map(({ at, spec }) => ({ x: at[0], y: at[1], bitmap: tintedCloud(spec, true, R.cloud) }));
  for (let i = 0; i < w * Math.max(...clouds.map((c) => c.y + c.bitmap.height)); i++) if (before[i]) fore.pixels[i] = pic[i]!;
  return {
    palette: plazaPalette(phase), frames: [picture], fore: cropTogether([fore]), clouds, water: live.seal(picture, (i) => covered[i] === 1), gull: F.cloud[0]!,
    smoke: { light: of(F.cloud, 1), mid: of(F.cloud, 0.66), root: of(F.crag, 0.6), shade: of(F.cloud, 0.66) },
    ...strings(w, h, night),
  };
}

/** What a walker can pass behind, told by the parts it is built of (`house`, `marker`, the chimneys). */
const CUTS_BY_PART: readonly (readonly [string, (part: number) => boolean])[] = [
  ...MARKERS.map((_, n) => [`post-${n + 1}`, (p: number) => p >= 960 + n * 3 && p < 963 + n * 3] as const),
  ['side-building', (p) => Math.floor(p / 10) === 1 || (p >= 910 && p < 920) || (p >= 900 && p < 904)],
  ['cinema', (p) => Math.floor(p / 10) === 2 || (p >= 920 && p < 925)],
  ['red-shed', (p) => Math.floor(p / 10) === 3],
  ['boat-shed', (p) => Math.floor(p / 10) === 4],
];

/** Hands over each thing a walker can pass behind, as the pixels of the picture that are its own. */
function handCuts(cut: ((name: string, mask: Uint8Array) => void) | undefined, stage: Stage, bed: Uint8Array, serpent: Uint8Array): void {
  if (!cut) return;
  cut('bed', bed);
  for (const [name, is] of CUTS_BY_PART) cut(name, Uint8Array.from(stage.part, (p, i) => (stage.made[i] && is(p) ? 1 : 0)));
  cut('serpents', serpent);
}

/** The strings of flags, every cloth and the ropes on their own; no lamp reaches them by night. */
function strings(w: number, h: number, night: boolean): Pick<PlazaPicture, 'flags' | 'ropes'> {
  const cloths: Bitmap[] = [], ropes = createBitmap(w, h);
  const on = (b: Bitmap): Put => (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) b.pixels[y * w + x] = night ? unlit(c) : c; };
  bunting(() => { const b = createBitmap(w, h); cloths.push(b); return on(b); }, on(ropes));
  return { flags: cloths.map((b) => { const { x, y, frames } = cropTogether([b]); return { x, y, bitmap: frames[0]! }; }), ropes: cropTogether([ropes]) };
}

const CLOUDS: readonly { at: Flat; spec: CurlSpec }[] = [
  { at: [330, 30], spec: { length: 82, girth: 5, belly: 0.5, neck: 1, taper: 0.6, bend: 1, wave: 1, phase: 0.3 } },
  { at: [470, 12], spec: { length: 60, girth: 4, belly: 0.4, neck: 0.8, taper: 0.8, bend: 1, wave: 2, phase: 0.6 } },
  { at: [30, 16], spec: { length: 74, girth: 9, belly: 0.65, neck: 0.8, taper: 0.9, bend: 3, wave: 1, phase: 0.5, head: { size: 9, turns: 1.1 } } },
  { at: [168, 6], spec: { length: 112, girth: 17, belly: 0.75, neck: 0.9, taper: 1, bend: 5, wave: 1, phase: 0.2, head: { size: 15, turns: 1.2 } } },
];
function paintSky(put: (x: number, y: number, c: number) => void, w: number, horizon: number): void {
  for (let y = 0; y <= horizon; y++) for (let x = 0; x < w; x++) {
    const row = y >> 1;
    put(x, y, of(F.sky, clamp01(0.42 + 0.54 * (y / horizon) + 0.12 * (noise2(x / 90 + row * 0.13, row / 3.5, 76) - 0.5))));
  }
}

function paintSea(brush: KitBrush, ground: readonly (Ground | undefined)[], horizon: number, day: boolean): void {
  const w = PLAZA_W, side = (p: V3): Flat => { const d = sub(p, EYE); return [dot(d, ACROSS), dot(d, FLAT)]; };
  const region: SeaGround = {
    width: w, height: PLAZA_H, horizon, glint: day ? 120 : -9999, stands: [],
    place(x, y) {
      const g = x >= 0 && x < w && y > horizon && y < PLAZA_H ? ground[Math.floor(y) * w + Math.floor(x)] : undefined;
      if (!g || g.inland > 0) return null;
      const [gx, gz] = side(g.p);
      return { shore: Math.max(0.01, -g.inland), gx, gz };
    },
  };
  for (let y = horizon + 1; y < PLAZA_H; y++) for (let x = 0; x < w; x++) brush.put(x, y, of(F.sea, 0.6));
  sea.paint({ ...brush, run: { ...brush.run, foam: of(F.sea, 0.8) } }, region, optionsOf(sea, undefined, { band: 40, way: 1, mix: 0 }), 0);
}

/** A house or the lighthouse as a plain block: a sunny side and a shady one, the shade a step darker under the eaves; and the bed's kerb. */
function block(stage: Stage, i: number, shaded: (p: V3) => boolean, lit: boolean): number {
  const made = stage.made[i]!, part = stage.part[i]!, u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!;
  const n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!];
  const face = dot(n, SUN), dark = face <= 0.02 || shaded(add(p, mul(n, 0.12)));
  if (made === MADE.kerbSide || made === MADE.kerbTop) return kerb(made, u, v, dark, n);
  if (made === MADE.soil) return of(F.tan, dark ? 0.06 : 0.16);
  if (made === MADE.tower) return drumTone(u, v, (a) => dot(norm([Math.cos(a), 0.06, Math.sin(a)]), SUN) * 1.2, dark && face > 0.02);
  if (made === MADE.rim) return rimTone(part === 901 ? u : 0.1, part === 901 && n[1] < -0.2 ? -0.2 : 0, face, dark);
  if (made === MADE.brick) return brickTone(u, p[1], dark);
  if (made >= MADE.post) return markerTone(made, part, n, p, dark);
  if (made === MADE.iron) return of(F.crag, dark ? 0.1 : 0.34);
  const h = HOUSES[Math.floor(part / 10) - 1]!, side = part % 10;
  if (made === MADE.leaf) return boardLeaf(u, v, shaded(add(p, mul(sub(EYE, p), 0.004))));
  if (h.look !== 'plain') return made === MADE.roof ? roofTone(h.look, { along: roofAlong(h, side - 4, u, v), up: v, dark, sheet: side < 6 ? 1.3 : 0.85 }) : wallTone(h.look, { side, along: u * (side < 2 ? h.long : h.short), high: v * h.wall, wide: side < 2 ? h.long : h.short, wall: h.wall, dark, lit });
  if (made === MADE.roof) return of(h.tiles, v < 0 ? 0.08 : dark ? 0.26 : h.tiles === F.boards ? 0.62 : 0.66);
  return of(h.walls, dark ? (v > 0.86 ? 0.12 : 0.26) : v > 0.9 ? 0.5 : 0.84);
}

/** A marker's post and cap: worn pale stone, its top and sunny sides cream, the others deep violet grey, moss at the foot. */
function postTone(part: number, n: V3, p: V3, dark: boolean): number {
  const y = p[1] - LEVEL, worn = 0.14 * (noise2((p[0] + p[2]) * 5, y * 7, 461) - 0.5), own = 0.08 * (hash2(part, 1, 462) - 0.5);
  if (y < 0.24 * noise2((p[0] - p[2]) * 6, 1, 463)) return of(F.bush, dark ? 0.3 : 0.5);
  if (!dark) return of(F.lime, (n[1] > 0.5 ? 0.96 : 0.82) + worn + own);
  // what light comes back from the paving falls on the side that looks at it
  return of(F.crag, (n[1] > 0.5 ? 0.74 : 0.46) + 0.14 * clamp01(dot(n, [0.8, 0, 0.6])) + worn + own);
}
const markerTone = (made: number, part: number, n: V3, p: V3, dark: boolean): number => (made === MADE.ball ? ballTone(n, p, dark && dot(n, SUN) > 0.02) : postTone(part, n, p, dark));
/** Its ball: a crescent of sun, a broad dark side, a little light thrown back up from the ground. */
function ballTone(n: V3, p: V3, cast: boolean): number {
  const sun = dot(n, SUN) + 0.1 * (noise2(p[0] * 6, p[1] * 8 + p[2] * 3, 464) - 0.5);
  const pale = cast ? 0.16 : 0;
  if (sun > 0.5) return of(F.lime, 1 - pale);
  if (sun > 0.16) return of(F.lime, 0.8 - pale);
  if (sun > -0.1) return of(F.crag, 0.68 - pale);
  return of(F.crag, sun > -0.42 ? 0.48 : n[1] < -0.45 ? 0.46 : 0.34);
}

/** How far along a roof a place is, in metres from the slope's middle line on a hipped roof (its sheets run straight up, the hips cut them) and from its end on a gabled one. */
function roofAlong(h: House, s: number, u: number, v: number): number {
  if (!h.hip) return u * h.long;
  const L = h.long / 2, W = h.short / 2, ridge = Math.max(0.12, 1 - (1.05 * W) / L);
  return 40 + (u * 2 - 1) * (s < 2 ? L * ((1 + h.eaves / L) * (1 - Math.max(0, v)) + ridge * v) : W * (1 + h.eaves / W) * (1 - Math.max(0, v)));
}

/** The bed's kerb: a ring of cut stones, no two as long, each its own near tone; pale on top, a dark joint between them, moss at its foot. */
const CUTS = ((): readonly number[] => { const at = [0]; for (let k = 0; at[k]! < Math.PI * 2 - 0.3; k++) at.push(at[k]! + 0.3 + 0.2 * hash2(k, 1, 321)); return at; })();
function kerb(made: number, u: number, v: number, dark: boolean, n: V3): number {
  const k = CUTS.findIndex((a, j) => u >= a && u < (CUTS[j + 1] ?? 7)), start = CUTS[k]!, end = CUTS[k + 1] ?? Math.PI * 2, own = 0.13 * (hash2(k, 2, 321) - 0.5);
  const joint = Math.min(u - start, end - u) < 0.026;
  if (made === MADE.kerbTop) return joint ? of(F.lime, dark ? 0.12 : 0.44) : of(F.lime, (dark ? 0.36 : 0.9) + own);
  if (v < 0.3 * noise2(u * 5, 1, 322) - 0.06) return of(F.bush, dark ? 0.3 : 0.5);
  if (v > KERB - 0.09 && !joint) return of(F.crag, (dark ? 0.5 : 0.82) + own);
  return joint ? of(F.crag, 0.12) : of(F.crag, (dark ? 0.36 : 0.56 + 0.2 * clamp01(dot(n, SUN))) + own);
}

/** The land round the plaza, plain: the meadow in a few flat tones laid in strokes, the shingle, and the paved places on it. */
function land({ p, inland: deep }: Ground, x: number, y: number, shaded: (p: V3) => boolean): number {
  const [gx, , gz] = p, q = out(gx, gz), rag = 0.5 * (fbm(gx / 1.6, gz / 1.6, 2, 331) - 0.5) + 0.3 * (noise2(gx * 2.6, gz * 2.6, 332) - 0.5);
  // the border of the shade is a little ragged, as it falls over uneven stones
  const dark = shaded([gx + 0.24 * (noise2(gx * 2.2, gz * 2.2, 333) - 0.5), p[1] + 0.06, gz + 0.24 * (noise2(gx * 2.2 + 40, gz * 2.2, 333) - 0.5)]);
  if (q < 1 + rag * 0.22) return paving(gx, gz, dark, clamp01((q - 0.8) / 0.22));
  if (off(LANE, gx, gz) < 2.1 + rag * 0.8) return paving(gx, gz, dark, 0.2);
  const way = Math.min(off(ROAD, gx, gz) / 1.15, off(PIER, gx, gz) / 0.95, off(DOORS, gx, gz) / 1.05);
  if (way < 1 + rag) return trodden(gx, gz, dark, clamp01((way - 0.4) / 0.6));
  if (deep < 5.5 + 5 * (fbm(gx / 7, gz / 7, 2, 334) - 0.5)) {
    const pebble = hash2(Math.floor(gx * 2.6), Math.floor(gz * 2.6), 335), band = noise2(gx / 9 + deep, deep * 0.9, 336);
    return of(F.shingle, (dark ? 0.1 : 0.58) + 0.3 * band + (pebble > 0.8 ? 0.16 : pebble < 0.14 ? -0.24 : 0));
  }
  return meadow(gx, gz, dark, x, y);
}

/** `lift` makes it paler where the ground turns up to the light, darker below 0. */
function meadow(gx: number, gz: number, dark: boolean, x: number, y: number, lift = 0): number {
  const drift = fbm(gx / 6.5, gz / 4.5, 2, 341), stroke = noise2(x / 5, y / 1.3, 342) - 0.5, c = drift + 0.26 * stroke + lift;
  if (dark) return of(F.bush, c > 0.55 ? 0.38 : 0.26);
  return c > 0.68 ? of(F.far, 0.66) : c > 0.54 ? of(F.far, 0.42) : c > 0.36 ? of(F.far, 0.18) : of(F.bush, 0.64);
}

/** The pale ground between and under the cobbles, in broad soft patches of three near tones; violet in the shade. */
const pale = (gx: number, gz: number, dark: boolean): number => {
  // paler where feet go: in from the road, round the bed and out to the pier
  const worn = smooth(4.2, 1.2, Math.min(off(WALK, gx, gz), 9)), mottle = Math.round((fbm(gx / 2.6, gz / 2.2, 2, 351) - 0.5) * 5) / 2;
  return dark ? 0.26 + 0.05 * mottle + 0.03 * worn : 0.8 + 0.06 * mottle + 0.1 * worn;
};
const WALK: readonly Flat[] = [[1.5, -18.5], [6, -19.2], [8.4, -24.6], [11.5, -27], [12.6, -29.8]];

/**
 * The plaza: worn cobbles in rings round the bed. They show in drifts, so here the ground is busy with stones and
 * there it is worn pale; each is one flat tone with a lit edge toward the sun and a dark one away from it. Warm ones
 * mostly, some pale, some grey, a rusty one here and there. `edge` is 0 inside and 1 at the rim, where the stones thin out.
 */
function paving(gx: number, gz: number, dark: boolean, edge: number): number {
  const a = Math.atan2((gz - MID[1]) / DEEP, (gx - MID[0]) / WIDE), r = out(gx, gz) * 10.4 + 0.26 * (noise2(gx / 1.7, gz / 1.7, 352) - 0.5);
  const course = Math.floor(r / 0.66), v = r / 0.66 - course, count = Math.max(8, Math.round(((course + 0.5) * 0.66 * 2 * Math.PI) / 0.94)), turn = (a / (2 * Math.PI) + 1) * count + 0.5 * (course % 2) + 0.6 * hash2(course, 1, 353);
  const stone = Math.floor(turn) % count, s = turn - Math.floor(turn), h = (k: number): number => hash2(stone * 7 + k, course, 354);
  const base = pale(gx, gz, dark), near = smooth(5.4, 3, r);
  const shows = h(1) < 0.62 + 1.5 * (fbm(gx / 4.4 + 3, gz / 3.4, 2, 355) - 0.45) + 0.5 * near - 0.3 * edge;
  // a rounded block, worn askew
  const dx = (s - 0.5 - 0.08 * (h(2) - 0.5)) / (0.41 + 0.06 * h(3)), dv = (v - 0.5 - 0.08 * (h(4) - 0.5)) / (0.39 + 0.06 * h(5)), wide = (Math.abs(dx) ** 3 + Math.abs(dv) ** 3) ** (1 / 3) + 0.14 * (noise2(gx * 3, gz * 3, 356) - 0.5);
  // where the sun's side of the stone is: the lit edge, and the dark one that is its line
  const sunward = dv * (Math.cos(a) * SUN[0] + Math.sin(a) * SUN[2]) + dx * (-Math.sin(a) * SUN[0] + Math.cos(a) * SUN[2]);
  if (!shows || wide > 1.16 || (wide > 1 && sunward > -0.12)) return of(F.lime, base);
  const kind = h(6), own = 0.12 * (h(7) - 0.5);
  if (wide > 1) return dark ? of(F.lime, 0.13) : h(9) > 0.6 ? of(F.tan, 0.56) : of(F.lime, base);
  // by day most stones are only their shaded side, a warm blotch that fades into the pale ground toward the sun
  if (!dark && h(8) < 0.62 && sunward > 0.12 + 0.3 * (noise2(gx * 4, gz * 4, 357) - 0.5)) return of(F.lime, base + 0.04);
  const lip = dark || wide < 0.62 ? 0 : sunward < -0.36 ? -0.1 : 0;
  if (dark && kind < 0.4) return of(F.lime, (kind < 0.2 ? 0.17 : 0.4) + own * 0.5);
  if (kind < 0.62) return of(F.tan, (dark ? 0.27 : 0.76) + own + lip);
  if (kind < 0.72) return dark ? of(F.lime, 0.38 + own * 0.6) : of(F.shingle, 0.7 + own + lip);
  if (kind < 0.78) return of(F.crag, (dark ? 0.4 : 0.7) + own + lip);
  return of(F.tan, (dark ? 0.2 : 0.54) + own + lip);
}

/** The road and the pier's path: the same pale ground, beaten bare, a flat stone showing here and there; earthy at its edges. */
function trodden(gx: number, gz: number, dark: boolean, edge: number): number {
  const i = Math.floor(gx / 0.9), j = Math.floor(gz / 0.8), d = Math.hypot(gx / 0.9 - i - 0.5, gz / 0.8 - j - 0.5) + 0.16 * (noise2(gx * 3, gz * 3, 361) - 0.5);
  if (hash2(i, j, 362) > 0.62 && d < 0.44) return of(F.tan, (dark ? 0.27 : 0.7) + 0.12 * (hash2(i, j, 363) - 0.5));
  return edge > 0.55 && noise2(gx * 1.4, gz * 1.4, 364) > 0.4 ? of(F.tan, dark ? 0.24 : 0.78) : of(F.lime, pale(gx, gz, dark) - 0.04);
}

/**
 * The land between the plaza and the warden's house, far to near: rolling swells, each a pale back over the shade of the
 * one behind it, and the road that winds up each, goes over its top out of sight and comes up again on the next, narrower
 * every time. Told in fine pixels, `crest` and `foot` as lines across, `road` from its foot up to its crest.
 */
type Way = readonly (readonly [number, number, number])[];
const SWELLS: readonly { crest: readonly Flat[]; foot: readonly Flat[]; road?: Way; arm?: readonly Flat[] }[] = [
  // the warden's house's own hill, with the fork: one arm goes in by the lighthouse to the sauna, the stem on to the house
  { crest: [[474, 122], [488, 118], [502, 116], [520, 115], [534, 114], [560, 116]], foot: [[474, 123], [486, 134], [510, 142], [560, 144]], road: [[501, 139, 5], [503, 133, 4.6], [507, 127, 3.8], [513, 121, 3], [513, 116, 2.4]], arm: [[504, 131], [510, 129.6], [519, 131], [536, 137]] },
  { crest: [[446, 155], [464, 147], [484, 141], [502, 138], [520, 140], [548, 147]], foot: [[446, 156], [470, 166], [500, 170], [548, 168]], road: [[490, 168, 7.6], [503, 162, 6.8], [516, 155, 5.8], [513, 148, 5.2], [502, 143, 4.8], [500, 138, 4.4]] },
  { crest: [[462, 178], [474, 168], [488, 161], [502, 160], [518, 164], [540, 174]], foot: [[462, 179], [476, 194], [500, 202], [540, 200]], road: [[492, 206, 13], [506, 196, 12], [516, 187, 10.6], [512, 178, 9.4], [497, 170, 8.6], [489, 160, 7.6]] },
];
const between = (line: readonly Flat[], x: number): number => {
  const i = Math.max(1, line.findIndex((q) => q[0] >= x)), [a, p] = line[i - 1]!, [b, q] = line[i]!, t = clamp01((x - a) / (b - a));
  return p + (q - p) * t * t * (3 - 2 * t) * 0.5 + (q - p) * t * 0.5;
};
/** The road's middle and half width at a row of its swell, bending softly through its points; null above and below it. */
function roadAt(way: Way, y: number): { x: number; half: number } | null {
  for (let i = 1; i < way.length; i++) {
    const [a, p, r] = way[i - 1]!, [b, q, s] = way[i]!;
    if (y > p || y < q) continue;
    const t = (p - y) / Math.max(1, p - q), before = way[Math.max(0, i - 2)]![0], after = way[Math.min(way.length - 1, i + 1)]![0];
    const x = 0.5 * (2 * a + (b - before) * t + (2 * before - 5 * a + 4 * b - after) * t * t + (3 * a - before - 3 * b + after) * t * t * t);
    return { x, half: (r + (s - r) * t) / 2 };
  }
  return null;
}
function swell(put: (x: number, y: number, c: number) => void, { crest, foot, road, arm }: (typeof SWELLS)[number], n: number): void {
  const from = crest[0]![0] + 1, to = crest[crest.length - 1]![0];
  for (let x = from; x < to; x++) {
    const top = Math.round(between(crest, x) + 1.4 * (noise2(x / 5, n, 431) - 0.5)), low = between(foot, x);
    for (let y = top; y < low; y++) {
      // its left end melts into the meadow
      if (noise2(x / 5, y / 1.4, 448) * 0.8 + 0.1 > (x - from) / 30) continue;
      const v = (y - top) / Math.max(1, low - top), way = road && roadAt(road, y), across = way ? (x - way.x) / (way.half + 0.8 * (noise2(x / 3, y / 1.6, 438) - 0.5)) : 9;
      if (Math.abs(across) < 1 || (arm && off(arm, x, y) < 1.5)) { put(x, y, (Math.abs(across) > 0.72 && Math.abs(across) < 1) || noise2(x / 3.4, y / 1.3, 439) > 0.74 ? of(F.tan, 0.74) : of(F.lime, 0.84 + (v < 0.2 ? 0.1 : 0) - 0.12 * v)); continue; }
      // the bank beside the road lies in a little shade on the side away from the sun
      const c = 0.92 - 0.95 * v ** 0.8 + 0.4 * (noise2(x / 6, (y - top) / 1.2, 432 + n) - 0.5) - (across > 1 && across < 1.6 ? 0.24 : 0);
      put(x, y, c > 0.72 ? of(F.far, 0.8) : c > 0.5 ? of(F.far, 0.5) : c > 0.3 ? of(F.far, 0.2) : c > 0.1 ? of(F.bush, 0.62) : of(F.bush, 0.44));
    }
  }
}
function hills(put: (x: number, y: number, c: number) => void, place: (x: number, y: number) => V3): void {
  knoll(put, place);
  SWELLS.forEach((q, n) => { swell(put, q, n); if (n === 0) well(put, 483, 126); });
}
/**
 * The grassy knoll, almost at the edge of the sea: no thing of its own but the meadow itself, which rises steadily from
 * the right and ends against the water. `RISE` is its back in fine pixels; below it the meadow's own paint runs on, only
 * a little paler where it turns up to the light, so nothing says where the knoll begins.
 */
const RISE: readonly Flat[] = [[343, 137], [351, 131], [361, 124], [373, 118], [387, 114], [402, 112], [420, 112], [440, 113], [462, 114], [480, 116], [500, 119]];
function knoll(put: (x: number, y: number, c: number) => void, place: (x: number, y: number) => V3): void {
  for (let x = 344; x < 500; x++) {
    const top = Math.round(between(RISE, x) + 1.6 * (noise2(x / 6, 1, 445) - 0.5)), deep = 30 + 5 * noise2(x / 9, 2, 445);
    for (let y = top; y < top + deep; y++) {
      const v = (y - top) / deep, [gx, , gz] = place(x, y), side = smooth(500, 420, x) * smooth(344, 372, x);
      put(x, y, meadow(gx, gz, false, x, y, (0.3 * (1 - v) ** 2 - 0.16 * smooth(0.3, 0.6, v) * smooth(1, 0.7, v)) * side));
    }
  }
  // stones and a little shingle where the turf gives out over the water
  for (let i = 0; i < 26; i++) {
    const x = 341 + Math.round(32 * hash2(i, 1, 446)), y = Math.round(between(RISE, Math.max(344, x))) + Math.round(3 * hash2(i, 2, 446)) - 1, wide = 1 + Math.round(3 * hash2(i, 3, 446) ** 2);
    for (let k = 0; k < wide; k++) { put(x + k, y, of(F.shingle, 0.9)); put(x + k, y + 1, of(F.shingle, k < wide / 2 ? 0.5 : 0.2)); }
  }
  firePlace(put, 403, 121);
  // it lies over toward the sea
  paintShoreTree((px, py, c) => put(758 - px, py, c), 379, 123, (px, py) => py > between(RISE, 758 - px) + 1);
}
/** The fire place: trodden earth with a ragged edge, a ring of stones, the embers; the game draws its thread of smoke. */
function firePlace(put: (x: number, y: number, c: number) => void, x: number, y: number): void {
  for (let dx = -10; dx <= 10; dx++) for (let dy = -2; dy <= 3; dy++) if (Math.hypot(dx / 9.4, (dy - 0.5) / 2.4) + 0.4 * (noise2(dx / 2, dy, 447) - 0.5) < 1) put(x + dx, y + dy, of(F.tan, 0.36));
  for (const [dx, dy] of [[-5, 0], [-3, 2], [0, 2], [3, 2], [5, 0], [-3, -1], [3, -1]] as const) { put(x + dx, y + dy, of(F.crag, 0.9)); put(x + 1 + dx, y + dy, of(F.crag, 0.5)); }
  for (const dx of [-1, 0, 1, 2]) put(x + dx, y, of(F.ember, dx === 1 ? 0.8 : 0.5));
}

/** Grass that has come up at the plaza's rim, along the paths and in a joint here and there: tufts of a few blades, all leaning with the wind. */
function growth(put: (x: number, y: number, c: number) => void, ground: readonly (Ground | undefined)[], hidden: (x: number, y: number, far: number) => boolean, shaded: (p: V3) => boolean): void {
  const all = Array.from({ length: 5200 }, (_, i) => ({ x: Math.floor(hash2(i, 1, 371) * PLAZA_W), y: Math.floor(60 + hash2(i, 2, 371) * 300), i })).sort((a, b) => a.y - b.y);
  for (const { x, y, i } of all) {
    const g = ground[y * PLAZA_W + x];
    if (!g || g.inland < 4 || hidden(x, y, g.far)) continue;
    const q = out(g.p[0], g.p[2]), path = Math.min(...[ROAD, PIER, DOORS, LANE].map((line) => off(line, g.p[0], g.p[2])));
    const chance = q < 0.93 ? (path < 1 ? 0 : 0.035) : q < 1.1 ? 0.95 : path < 0.9 ? 0.03 : path < 1.8 ? 0.7 : 0.2;
    if (hash2(i, 3, 371) > chance) continue;
    const dark = shaded(g.p), scale = 420 / g.far / 14, tall = Math.max(1.4, (2 + 4.5 * hash2(i, 4, 371) ** 2) * scale), blades = q < 0.93 ? 2 : 3 + Math.floor(3 * hash2(i, 5, 371));
    for (let k = 0; k < blades; k++) for (let s = 0; s < tall * (0.6 + 0.5 * hash2(i, k, 372)); s++) {
      const px = x + (k - blades / 2) * 1.4 + s * (0.22 + 0.2 * (k - blades / 2)), t = s / tall;
      if (!hidden(px, y - s, g.far)) put(px, y - s, dark ? of(F.bush, 0.1 + 0.26 * t) : t > 0.6 ? of(F.far, 0.5) : of(F.bush, 0.4 + 0.3 * t));
    }
  }
}

/** What stands in the bed, far to near: the roses behind, the turned earth, the player's tree, the roses before it. */
function planted(brush: KitBrush, view: View, age: TreeAge): void {
  const inks: TreeInks = { leaf: F.bush, bark: [F.crag[0]!, ...F.boards], earth: F.tan }, middle = seen(view, add(FOOT, [0, KERB - 0.08, 0]));
  const x = Math.round(middle[0]), y = Math.round(middle[1]) - 3, put = (px: number, py: number, c: number): void => brush.put(px, py, c);
  const far = (q: Round): number => dot(sub([q.x, 0, q.z], [MID[0], 0, MID[1]]), FLAT), ring = [...ROSES].sort((p, q) => far(q) - far(p));
  const low = (q: Round, i: number): void => {
    const [cx, cy, off] = seen(view, [q.x, q.y, q.z]), r = (q.r * view.k) / off;
    bushAt(brush, [{ x: cx, y: cy, r: r * 1.15 }, { x: cx + r * (i % 2 ? 0.9 : -0.9), y: cy + r * 0.3, r: r * 0.8 }], F.bush, 40 + i, cy + r * 0.8, 0.7);
    bloom(brush, Math.round(cx - r * 0.3), Math.round(cy - r * 0.35), i % 3 !== 0);
    if (i % 2) bloom(brush, Math.round(cx + r * 0.8), Math.round(cy + r * 0.25), false);
  };
  ring.filter((q) => far(q) > 0).forEach(low);
  paintEarth(put, x, y, inks, age);
  paintTree(put, x, y, inks, age);
  ring.filter((q) => far(q) <= 0).forEach((q, i) => low(q, i + 20));
}
/** A full-blown rose: pale on top, deep pink in its heart and under. */
function bloom(brush: KitBrush, x: number, y: number, full: boolean): void {
  const [deep, , pink, light] = R.rose, rows = full ? ['.ll.', 'lpdl', 'pdpp', '.dd.'] : ['ll', 'pd'];
  rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') brush.put(x + i - 2, y + j - 2, c === 'l' ? light! : c === 'p' ? pink! : deep!); }));
}

/** What hangs on the old boat shed and lies about it, the net on its rack in the meadow, the flowers there. */
function gear(put: Put): void {
  net(put, 118, 231, 136, 233, 21);
  wheel(put, 172, 249, 6);
  ring(put, 187, 246);
  oars(put, 202, 264, 27);
  anchor(put, 152, 265);
  creels(put, 96, 256);
  rack(put, 22, 212);
}
/** The shore's boulders, told by where they lie across the picture; each sits where the land meets the water there. */
function boulders(put: Put, ground: readonly (Ground | undefined)[]): void {
  for (let n = 0; n < 34; n++) {
    const x = Math.round(4 + (n * 338) / 34 + 14 * (hash2(n, 1, 311) - 0.5)), near = 1 - x / 420, big = hash2(n, 2, 311) ** 2.2;
    let y = 60;
    while (y < PLAZA_H - 1 && !((ground[y * PLAZA_W + x]?.inland ?? -1) > 0)) y++;
    y += Math.round(5 * near * (hash2(n, 3, 311) - 0.6));
    const wide = Math.round((2 + 7 * big) * (0.6 + 0.8 * near));
    rock(put, x, y + 1, wide, Math.max(2, Math.round(wide * (0.7 + 0.4 * hash2(n, 4, 311)))), n);
    if (big > 0.3) rock(put, x + wide + 1, y + 2, Math.max(1, wide >> 1), Math.max(2, wide >> 1), n + 50);
  }
}
/** Flowers in drifts over the meadow: wild roses' pink, white and yellow, each a pixel or two on the grass. */
function flowers(put: Put, ground: readonly (Ground | undefined)[], stage: Stage): void {
  for (let n = 0; n < 2600; n++) {
    const x = Math.floor(hash2(n, 1, 312) * PLAZA_W), y = Math.floor(100 + hash2(n, 2, 312) * 250), i = y * PLAZA_W + x, g = ground[i];
    if (!g || g.inland < 5 || stage.made[i] || out(g.p[0], g.p[2]) < 1.12 || [ROAD, PIER, DOORS, LANE].some((line) => off(line, g.p[0], g.p[2]) < 1.8)) continue;
    const kind = Math.floor(noise2(g.p[0] / 9, g.p[2] / 9, 313) * 3), drift = noise2(g.p[0] / 4, g.p[2] / 4, 314);
    if (drift < 0.62 || hash2(n, 3, 312) > (drift - 0.6) * 4) continue;
    const c = kind === 0 ? R.rose[3]! : kind === 1 ? of(F.lime, 1) : of(F.tan, 0.95);
    put(x, y, c);
    if (g.far < 75) { put(x + 1, y, c); put(x, y + 1, kind === 0 ? R.rose[2]! : of(F.tan, 0.6)); }
  }
}
/** What the sea holds: two skerries with surf round them, a small boat under sail. */
function offshore(put: Put): void {
  sailing(put, 232, 82);
  skerry(put, 78, 126, [[-17, 1, 5, 4], [0, 0, 11, 11], [15, 2, 8, 6], [27, 3, 3, 3]], 4);
  skerry(put, 288, 110, [[-6, 0, 4, 4], [3, 1, 7, 6], [13, 2, 3, 2]], 9);
  standing(put, 74, 115);
  standing(put, 90, 121);
}

/** A dark line round each block in the darkest tone of its own colour, open here and there toward the sun. */
function outline(stage: Stage, pic: Uint8Array): void {
  const { w, h } = stage;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, made = stage.made[i]!;
    if (!made || (made >= MADE.kerbTop && made < MADE.leaf)) continue;
    const run = made === MADE.tower || made === MADE.iron || made >= MADE.rim ? F.crag : made === MADE.roof ? HOUSES[Math.floor(stage.part[i]! / 10) - 1]!.tiles : HOUSES[Math.floor(stage.part[i]! / 10) - 1]!.walls;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (stage.part[j] !== stage.part[i] && stage.far[j]! >= stage.far[i]! - 0.02 && !(j === i - w && hash2(x >> 2, y >> 2, 95) < 0.4)) { pic[i] = run[0]!; break; }
  }
}
