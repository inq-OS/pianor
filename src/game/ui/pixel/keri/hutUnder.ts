import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01, smoothstep } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, Build, dot, mul, norm, seen, Stage, viewFrom, type V3, type View } from '../paint/stage.ts';
import { inRock, rock, SUN, walk, type Hollow } from './hutPicture.ts';
import { blows, face, timber } from './hutRoom.ts';
import { runeDepth } from './hutRunes.ts';
import { growth, land, of, paintClouds, paintSea, paintSky, seaOf, SHARED, shoreOf, type Lens } from './hutScene.ts';
import { buildHut, DEG, FLOOR, MADE, torn } from './hutTimber.ts';
import { brushOn } from './kit/kit.ts';

/**
 * Under the docks hut (`docs/keri/scene-docks.md`, "The hut's own scenes"): from the walk's end, up at the underside of the
 * stone the hut stands on. It carries the other side of the floor's rings and signs, at first under a thin crust of dirt
 * and moss. The game shows the covered picture and lets the clean one through where the player has scraped.
 */

export const UNDER_W = 640, UNDER_H = 360;
/** The viewer at the walk's end with the back to the open sea, looking up. */
const EYE: V3 = [2.98, 1.3, 3.12], UP = 18.5 * DEG, K = 334, HORIZON = 300;
const underView = (): View => {
  const way = Math.atan2(-EYE[2], -EYE[0]);
  return viewFrom(EYE, add(EYE, [Math.cos(way) * Math.cos(UP), Math.sin(UP), Math.sin(way) * Math.cos(UP)]), K, UNDER_W / 2, HORIZON - K * Math.tan(UP));
};
/** From here the stalk is slim up to the very stone, which swells down toward it, so that two of the rings and their signs stand clear and face the viewer. */
const HOLLOW: Hollow = { stalk: [[-0.6, 2.3], [0, 1.75], [0.6, 1.2], [1.2, 0.84], [2, 0.7], [2.3, 0.74], [2.75, 1]], hangs: (r) => 2.27 + 0.4 * smoothstep(0.6, 1.9, r), lumps: 0.03 };
/** How far a place lies from the hollow's middle, in degrees round the stalk. */
const offMiddle = (x: number, z: number): number => Math.abs(((Math.atan2(z, x) / DEG - 33 + 540) % 360) - 180);
/** How high the plate's underside hangs over the sea at a distance from the middle. */
const hangs = (r: number): number => 1 + ((HOLLOW.hangs(r) - 1) * (FLOOR - 1)) / 1.95;
/** The same, quick to answer for the open air under the hut, which most looks go through. */
/** Whether a place is on the hollow's own side of the boulder. */
const inHollow = (p: V3): boolean => p[1] < FLOOR - 0.45 && offMiddle(p[0], p[2]) < 100;
/** Whether a place on the rock, `up` its normal's height, is the plate's underside. */
const overhead = (p: V3, up: number): boolean => up < -0.45 && p[1] > hangs(Math.hypot(p[0], p[2])) - 0.1 && Math.hypot(p[0], p[2]) < 2.8;
const inStone = (x: number, y: number, z: number): boolean => {
  const r = Math.hypot(x, z);
  if (r < 0.4 && y < 3.2) return true;
  if (y > 3.05 && y < 3.25 && r < 2.3) return true;
  if (r > 1.2 && y > 0.4) { const off = offMiddle(x, z); if (off < 74 && (y < 2.42 ? r > (y < 1 ? 1.75 : 1.2) : r > 3)) return false; }
  return r < 5 && y < FLOOR + 0.5 && inRock(x, y, z, HOLLOW);
};

const R = SHARED.run, F = SHARED.fine;
const ROCK = F.crag, WOODS = [R.ink, ...F.wood], STRAW = F.thatch;
const banded = (t: number, bands: number): number => Math.round(t * bands) / bands;

/** How far the crust reaches over a place of the underside: from 0 it begins as stains, from about 0.35 it is whole. It covers all the signs. */
export const crustAt = (x: number, z: number): number => 2.02 - Math.hypot(x, z) + 0.5 * (fbm(x * 1.5 + 15, z * 1.5, 3, 230) - 0.5);
/** How well moss grows at a place: where the damp gathers, and first of all along the rock's own cracks (`edge`, how near one is). */
const mossAt = (x: number, z: number, edge: number): number => fbm(x * 1.7 + 9, z * 1.7, 3, 232) + 0.2 * clamp01(1 - edge / 0.16) - 0.1 * clamp01(0.3 - crustAt(x, z));

/**
 * The crust, after the grey cliff of the 1991 game (mi2-bg-1-058): never a sheet laid on the rock. `c` is the rock's own
 * light there, faces, blows and cracks, and the earth only colours it, thick in the middle and torn into stains and dabs
 * toward its edge; a green film creeps out from under the moss (`tufts` lets the moss itself hang).
 */
function crust(x: number, z: number, thick: number, c: number, edge: number): number {
  const dab = 0.65 * noise2(x * 8 + 3 * z, z * 19 - 6 * x, 231) + 0.35 * noise2(x * 27, z * 27, 244), whole = smoothstep(0, 0.42, thick);
  const lump = 0.5 * (fbm(x * 4 + 20, z * 4, 3, 240) - 0.5), green = mossAt(x, z, edge) + 0.3 * (dab - 0.5);
  if (dab > whole + 0.12 && green < 0.55) return of(ROCK, clamp01(banded(c - 0.07 * smoothstep(-0.05, 0.2, thick), 14)));
  if (green > 0.55) return of(F.bush, clamp01(0.2 * c + 0.2 * lump));
  return of(STRAW, clamp01(banded(0.72 * c - 0.02 + lump - 0.06 * whole, 15)));
}

/**
 * The moss itself: small tufts that hang from the rock, one over the other like a pelt, from the far ones to the near. Each
 * strand is dark at its root and catches the open's light at its tip.
 */
function tufts(stage: Stage, out: Uint8Array, over: (x: number, z: number) => boolean): void {
  const { w, h } = stage;
  for (let y = h - 14; y > 0; y--) for (let x = 3; x < w - 3; x++) {
    const i = y * w + x, chance = hash2(x, y, 245);
    if (chance > 0.34 || stage.made[i] !== MADE.rock) continue;
    const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!];
    if (!overhead(p, stage.n[i * 3 + 1]!) || !over(p[0], p[2])) continue;
    const grows = mossAt(p[0], p[2], face(p[0] + 13, p[2] + 5, 0.5).edge) - 0.555, near = 2.4 / stage.far[i]!;
    if (chance > 0.05 + 7 * grows || crustAt(p[0], p[2]) < 0) continue;
    // a clump is one tone, so that the pelt is a few soft masses and not a scatter of strands
    const clump = noise2(x / 7, y / 5, 249) + 0.35 * (noise2(x / 24, y / 14, 252) - 0.5), long = Math.round(near * (2 + 24 * Math.min(0.14, grows) + 3 * hash2(x, y, 248)));
    const body = clump > 0.6 ? 5 : clump > 0.46 ? 4 : clump > 0.32 ? 3 : 2;
    strand(out, w, x, y, long, (t) => (t < 0.3 ? F.bush[body - 2]! : t < 0.8 ? F.bush[body - 1]! : clump > 0.6 ? F.far[clump > 0.72 ? 1 : 0]! : F.bush[body]!));
  }
}
/** One strand, a pixel wide, that hangs down and strays a little to a side. */
function strand(out: Uint8Array, w: number, x: number, y: number, long: number, tone: (t: number) => number): void {
  const stray = hash2(x, y, 251) - 0.5;
  for (let k = 0; k < long; k++) out[(y + k) * w + Math.round(x + stray * 3 * (k / long) ** 2)] = tone(k / Math.max(1, long - 1));
}

/** The rock's tone with its own fine strokes, and a pale dry bloom on the faces that catch most light, as on the 1991 game's cliff (mi2-bg-1-058). No rust: beside the signs it reads as scribble. */
function weathered(c: number, a: number, b: number): number {
  const streak = noise2(a * 5 + 2 * b, b * 17, 253) - 0.5, t = c + 0.1 * streak + 0.035 * (hash2(Math.floor(a * 62), Math.floor(b * 95), 254) - 0.5);
  if (t > 0.53 && fbm(a * 2.2, b * 2.2 + 40, 3, 256) + 0.3 * streak > 0.56) return of(F.shingle, clamp01(0.1 + 1.6 * (t - 0.53)));
  return of(ROCK, clamp01(t));
}

/** The underside itself: hacked rough from below, lit only by what the water throws up, so it is lightest along its outer edge and sinks into the dark at the stalk. */
function underside(depth: (x: number, z: number) => number): (p: V3, n: V3, covered: boolean) => number {
  return (p, n, covered) => {
    const [x, , z] = p, r = Math.hypot(x, z), f = face(x + 13, z + 5, 0.5);
    const open = clamp01((r - 0.75) / 1.7), sea = clamp01(0.5 + 0.28 * (x * 0.69 + z * 0.72));
    const lit = 0.27 + 0.2 * open + 0.1 * sea;
    let c = lit + 0.16 * (hash2(f.id, 3, 195) - 0.5) + 0.05 * blows(f) + 0.1 * (fbm(x * 1.4, z * 1.4, 2, 235) - 0.5) + 0.1 * (n[1] + 0.8);
    if (f.edge < 0.05 && noise2(x * 2.6, z * 2.6, 236) > 0.62) c -= 0.14;
    const thick = covered ? crustAt(x, z) : 0;
    if (thick > 0) return crust(x, z, thick, c, f.edge);
    const cut = r < 1.6 ? depth(x, z) - 0.013 - 0.012 * noise2(x * 7, z * 7, 237) : 9;
    if (cut < 0) return of(ROCK, 0.03);
    // the cut's far lip catches the water's light
    if (cut < 0.014) c += 0.12;
    return weathered(c, x * 1.3, z * 1.3);
  };
}

/**
 * The hollow's walls and the stalk: a few big hewn faces, each one tone, near black in the depth and a step lighter where
 * they come out toward the open or low over the water, which throws its light up at them.
 */
function wall(p: V3, n: V3): number {
  const [x, y, z] = p, r = Math.hypot(x, z), deg = Math.atan2(z, x), round = Math.abs(n[0] * Math.cos(deg) + n[2] * Math.sin(deg)) > 0.55 && r < 2.2;
  const f = face(round ? deg * 1.3 + 7.4 : r + 9, y * 0.85 + (round ? 0 : 7), 0.62), h = (k: number): number => hash2(f.id, k, 238) - 0.5;
  const seam = noise2(r * 2.2 + deg * 3, y * 2.2, 239);
  if (seam > 0.6 && f.edge < 0.3 * (seam - 0.6) + 0.02) return of(ROCK, 0.02);
  // the stalk stands clear of the dark behind it: a cold light from the open on both its flanks, lightest low down
  const flank = clamp01(1 - Math.abs(n[0] * 0.69 + n[2] * 0.72) * 1.5), low = clamp01((1.9 - y) / 1.4);
  const c = (round ? 0.2 + 0.2 * flank + 0.12 * low : 0.05 + 0.17 * clamp01((r - 1.5) / 2) + 0.05 * low) + (round ? 0.12 : 0.07) * h(1) + (f.dz < -0.1 ? -0.04 : f.dz > 0.12 ? 0.04 : 0) + 0.025 * blows(f);
  return weathered(c + 0.1 * (fbm(r * 3 + deg * 3, y * 5, 2, 242) - 0.5), round ? deg * 1.5 : r, y);
}

/** The land the hut stands off from: a low piece of shore left of the boulder and the same shore going on right of it. No house shows from here. */
const SHORE = shoreOf(HORIZON,
  [[-20, 6], [60, 7], [160, 9], [300, 8], [480, 9], [560, 12], [660, 16]],
  [[-20, 0], [60, 1], [160, 2], [300, 1], [480, 1], [560, 3], [660, 4]],
  [[-20, -14], [40, -19], [110, -17], [180, -12], [300, -12], [480, -16], [560, -24], [660, -30]],
  [[-60, -4], [0, -6], [50, -3], [90, 1]]);

function outside(out: Uint8Array, phase: SkyPhase): void {
  const brush = brushOn({ width: UNDER_W, height: UNDER_H, pixels: out }, SHARED, phase, 0.6);
  const put = (x: number, y: number, c: number): void => brush.put(x, y, c), lens: Lens = { horizon: HORIZON, eye: EYE[1], k: K, middle: UNDER_W / 2 };
  paintSky(put, UNDER_W, HORIZON, phase);
  paintClouds(put, [
    { at: [10, 164], spec: { length: 104, girth: 13, belly: 0.7, neck: 0.9, taper: 0.9, bend: 5, wave: 1.1, phase: 0.4, head: { size: 14, turns: 1.25 } } },
    { at: [566, 92], spec: { length: 70, girth: 5, belly: 0.5, neck: 1, taper: 0.6, bend: 1, wave: 1, phase: 0.3 } },
  ]);
  paintSea(brush, seaOf(lens, UNDER_W, UNDER_H, [], SHORE, 90, 0.17));
  land(put, SHORE, 0, UNDER_W);
  growth(brush, SHORE, [[24, 0.4, 7], [58, 0.7, 5], [96, 0.35, 6], [540, 0.4, 6], [600, 0.35, 9], [628, 0.7, 6]]);
}

/** The boards the viewer stands before, broad and few; under the stone they lie in its shade. */
function board(u: number, v: number, n: V3, part: number, dark: boolean): number {
  if (n[1] < 0.5) return of(WOODS, dark ? 0.08 : 0.2);
  const vein = noise2(u * 2.2, v * 7 + part * 3, 92) - 0.5;
  let c = 0.6 + 0.24 * (hash2(part, 1, 91) - 0.5) + 0.2 * vein;
  if (v < 0.07 || v > 0.94) c += v < 0.1 ? 0.2 : -0.28;
  if (noise2(u * 1.1 + part, v * 14, 93) > 0.84) c -= 0.16;
  return of(WOODS, clamp01(banded(dark ? c * 0.5 : c, 12)));
}

/** The shapes, laid once for every hour and every state of the crust: they are the slow part. */
let laid: ReturnType<typeof lay> | undefined;
function lay(): { stage: Stage; shaded: (p: V3, n: V3) => boolean } {
  const w = UNDER_W, h = UNDER_H, stage = new Stage(w, h, underView()), b = new Build();
  buildHut(b);
  walk(b);
  stage.lay(b.tris, torn);
  stage.carve(inStone, { x: 0, y: 0, w, h }, 0.9, 8.5, MADE.rock, 60000, 0.1);
  whole(stage);
  const shade = new Stage(720, 720, viewFrom(mul(SUN, 40), [-0.6, 2, 0.6], 2300, 360, 360));
  shade.lay(b.tris, torn);
  const shaded = (p: V3, n: V3): boolean => {
    if (dot(n, SUN) < 0 || (p[1] < 2.7 && Math.hypot(p[0], p[2]) < 2.3 && offMiddle(p[0], p[2]) < 80)) return true;
    const q = add(p, mul(n, 0.05)), s = seen(shade.view, q), x = Math.floor(s[0]), y = Math.floor(s[1]);
    if (x >= 0 && y >= 0 && x < 720 && y < 720 && shade.far[y * 720 + x]! < s[2] - 0.12) return true;
    for (let t = 0.12; t < 4; t += 0.16) if (inStone(q[0] + SUN[0] * t, q[1] + SUN[1] * t, q[2] + SUN[2] * t)) return true;
    return false;
  };
  return { stage, shaded };
}

/** Takes away the splinters and crumbs of rock that stand out into the air where a ragged edge was cut through: whatever a small round stone would not fit into, or only a stone or two. */
function whole({ made, far, w, h }: Stage): void {
  const size = 5, core = new Uint8Array(made.length), fits = new Uint8Array(made.length), disc: number[] = [];
  for (let dy = -size; dy <= size; dy++) for (let dx = -size; dx <= size; dx++) if (dx * dx + dy * dy <= size * size + 2) disc.push(dy * w + dx);
  const rim = (i: number): boolean => { const x = i % w, y = Math.floor(i / w); return x < size || y < size || x >= w - size || y >= h - size; };
  for (let i = 0; i < made.length; i++) if (made[i] && (rim(i) || disc.every((d) => made[i + d]))) core[i] = 1;
  for (let s = 0; s < core.length; s++) {
    if (core[s] !== 1) continue;
    const heap = [s];
    core[s] = 2;
    for (let k = 0; k < heap.length; k++) for (const j of [heap[k]! - 1, heap[k]! + 1, heap[k]! - w, heap[k]! + w]) if (core[j] === 1) { core[j] = 2; heap.push(j); }
    if (heap.length > 60) for (const i of heap) { fits[i] = 1; if (!rim(i)) for (const d of disc) fits[i + d] = 1; }
  }
  for (let i = 0; i < made.length; i++) if (made[i] === MADE.rock && !fits[i]) { made[i] = 0; far[i] = 1e9; }
}

/** Paints the view from under the hut. `shown` are the signs that are out (`hutRunes.ts`); `covered` lays the crust over them. */
export function paintHutUnder(phase: SkyPhase = 'day', shown: ReadonlySet<number> = new Set(), covered: boolean | ((x: number, z: number) => boolean) = true): Bitmap {
  const w = UNDER_W, h = UNDER_H, { stage, shaded } = (laid ??= lay()), out = new Uint8Array(w * h);
  outside(out, phase);
  const ceiling = underside(runeDepth(shown)), hidden = typeof covered === 'function' ? covered : () => covered;
  for (let i = 0; i < w * h; i++) {
    const made = stage.made[i]!;
    if (!made) continue;
    const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!];
    if (p[1] < 0) continue;
    const u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, part = stage.part[i]!;
    if (made === MADE.rock) out[i] = overhead(p, n[1]) ? ceiling(p, n, hidden(p[0], p[2])) : shaded(p, n) && inHollow(p) ? wall(p, n) : rock(p, n, shaded(p, n));
    else if (made === MADE.thatch || made === MADE.under) out[i] = straw(made, u, v);
    else if (made === MADE.plank) out[i] = board(u, v, n, part, shaded(p, n));
    else out[i] = timber(u, v, Math.max(-1, Math.min(1, dot(n, norm([-0.84, 0.4, 0.3])))), shaded(p, n), part, false);
  }
  rims(stage, out);
  lining(stage, out);
  tufts(stage, out, hidden);
  grain(out, w, [{ run: F.sea, dash: 3 }], { seed: 7, strength: 0.14 });
  grain(out, w, [STRAW, ROCK, WOODS.slice(1)], { seed: 9, strength: 0.07 });
  return { width: w, height: h, pixels: out };
}

/** The straw's lip from below: dark in its depth, loose pale strands at its edge. */
function straw(made: number, u: number, v: number): number {
  const strand = noise2((u + 5 * noise2(u / 11, v * 3, 159)) / 0.6, v * 3.4, 161) - 0.5;
  return of(STRAW, clamp01(made === MADE.thatch ? 0.4 + 0.5 * strand - 0.3 * clamp01((v - 1) / 0.4) : 0.06 + 0.2 * clamp01((v - 0.7) / 0.3) + 0.14 * strand));
}

/** Straw over the slit between the roof's lip and its lining. */
function lining(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage, straws = (i: number): boolean => stage.made[i] === MADE.thatch || stage.made[i] === MADE.under;
  for (let y = 0; y < h; y++) for (let x = 6; x < w - 6; x++) {
    const i = y * w + x;
    if (!stage.made[i] && [1, 2, 3, 4, 5].some((k) => straws(i - k)) && [1, 2, 3, 4, 5].some((k) => straws(i + k))) out[i] = STRAW[1]!;
  }
}

/** A dark line where one thing stands before another. */
function rims(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, made = stage.made[i]!;
    if (!made || made === MADE.under) continue;
    const gap = made === MADE.rock ? 0.5 : 0.05;
    if ([i - 1, i + 1, i - w, i + w].some((j) => stage.far[j]! > stage.far[i]! + gap && (made === MADE.rock || stage.part[j] !== stage.part[i]))) out[i] = made === MADE.rock ? ROCK[1]! : made === MADE.thatch ? STRAW[0]! : WOODS[1]!;
  }
}
