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

/** How far the crust reaches over a place of the underside: over 0 it lies there, thicker the higher. It keeps to the signs and breaks off ragged. */
export const crustAt = (x: number, z: number): number => 1.74 - Math.hypot(x, z) + 0.42 * (fbm(x * 1.7 + 15, z * 1.7, 3, 230) - 0.5) + 0.2 * (noise2(x * 7 + 3, z * 7, 231) - 0.5);

/** The crust: dried earth in soft lumps, each lit on the side toward the open, moss where the damp gathers; it breaks off in a dark edge. */
function crust(x: number, z: number, thick: number, lit: number): number {
  const lumps = (a: number, b: number): number => fbm(a * 3.4 + 20, b * 3.4, 3, 240), here = lumps(x, z), side = here - lumps(x + 0.05, z + 0.05);
  const damp = fbm(x * 1.9 + 9, z * 1.9, 3, 232) + 0.12 * (noise2(x * 15, z * 15, 233) - 0.5), c = 0.75 * lit + 0.85 * Math.max(-0.12, Math.min(0.12, side)) + 0.22 * (here - 0.5);
  if (thick < 0.04) return of(STRAW, 0.02);
  if (damp > 0.55) return of(F.bush, clamp01(0.02 + banded(c + 0.1 * (noise2(x * 30, z * 30, 241) - 0.5), 8)));
  return of(STRAW, clamp01(banded(c - 0.08 - (thick < 0.1 ? 0.08 : 0), 9)));
}

/** The underside itself: hacked rough from below, lit only by what the water throws up, so it is lightest along its outer edge and sinks into the dark at the stalk. */
function underside(depth: (x: number, z: number) => number): (p: V3, n: V3, covered: boolean) => number {
  return (p, n, covered) => {
    const [x, , z] = p, r = Math.hypot(x, z), f = face(x + 13, z + 5, 0.5);
    const open = clamp01((r - 0.75) / 1.7), sea = clamp01(0.5 + 0.28 * (x * 0.69 + z * 0.72));
    const lit = 0.27 + 0.2 * open + 0.1 * sea;
    const thick = covered ? crustAt(x, z) : 0;
    if (thick > 0) return crust(x, z, thick, lit);
    let c = lit + 0.16 * (hash2(f.id, 3, 195) - 0.5) + 0.05 * blows(f) + 0.1 * (fbm(x * 1.4, z * 1.4, 2, 235) - 0.5) + 0.1 * (n[1] + 0.8);
    if (f.edge < 0.05 && noise2(x * 2.6, z * 2.6, 236) > 0.62) c -= 0.14;
    const cut = r < 1.6 ? depth(x, z) - 0.013 - 0.012 * noise2(x * 7, z * 7, 237) : 9;
    if (cut < 0) return of(ROCK, 0.03);
    // the cut's far lip catches the water's light
    if (cut < 0.014) c += 0.12;
    return of(ROCK, clamp01(banded(c, 14)));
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
  return of(ROCK, clamp01(banded(c + 0.08 * (fbm(r * 3 + deg * 3, y * 5, 2, 242) - 0.5), 18)));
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
    if (made === MADE.rock) out[i] = n[1] < -0.45 && p[1] > hangs(Math.hypot(p[0], p[2])) - 0.1 && Math.hypot(p[0], p[2]) < 2.8 ? ceiling(p, n, hidden(p[0], p[2])) : shaded(p, n) && inHollow(p) ? wall(p, n) : rock(p, n, shaded(p, n));
    else if (made === MADE.thatch || made === MADE.under) out[i] = straw(made, u, v);
    else if (made === MADE.plank) out[i] = board(u, v, n, part, shaded(p, n));
    else out[i] = timber(u, v, Math.max(-1, Math.min(1, dot(n, norm([-0.84, 0.4, 0.3])))), shaded(p, n), part, false);
  }
  rims(stage, out);
  hanging(stage, out);
  grain(out, w, [{ run: F.sea, dash: 3 }], { seed: 7, strength: 0.14 });
  grain(out, w, [STRAW], { seed: 9, strength: 0.05 });
  return { width: w, height: h, pixels: out };
}

/** The straw's lip from below: dark in its depth, loose pale strands at its edge. */
function straw(made: number, u: number, v: number): number {
  const strand = noise2((u + 5 * noise2(u / 11, v * 3, 159)) / 0.6, v * 3.4, 161) - 0.5;
  return of(STRAW, clamp01(made === MADE.thatch ? 0.4 + 0.5 * strand - 0.3 * clamp01((v - 1) / 0.4) : 0.06 + 0.2 * clamp01((v - 0.7) / 0.3) + 0.14 * strand));
}

/** What hangs down: moss in short threads from the crust's lower edges, and straw over the slit between the roof's lip and its lining. */
function hanging(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage, moss = new Set(F.bush), rock = new Set(ROCK), straws = (i: number): boolean => stage.made[i] === MADE.thatch || stage.made[i] === MADE.under;
  for (let x = 6; x < w - 6; x++) for (let y = 1; y < h - 8; y++) {
    const i = y * w + x;
    if (!stage.made[i] && [1, 2, 3, 4, 5].some((k) => straws(i - k)) && [1, 2, 3, 4, 5].some((k) => straws(i + k))) out[i] = STRAW[1]!;
    if (stage.made[i] !== MADE.rock || stage.at[i * 3 + 1]! < FLOOR - 1 || !moss.has(out[i - w]!) || !rock.has(out[i]!)) continue;
    const long = Math.round(6 * hash2(x, 1, 243) ** 2 + 2 * noise2(x / 5, 2, 243));
    for (let k = 0; k < long; k++) out[i + k * w] = of(F.bush, k === long - 1 ? 0.5 : 0.2);
    y += long;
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
