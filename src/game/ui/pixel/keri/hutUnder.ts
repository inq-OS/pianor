import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01, smoothstep } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, Build, dot, mul, norm, seen, Stage, viewFrom, type V3, type View } from '../paint/stage.ts';
import { inRock, rock, SUN, walk, type Hollow } from './hutPicture.ts';
import { face, timber } from './hutRoom.ts';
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
/** How far out the plate's broken edge reaches at a turn and a height: straight breaks with corners between them. */
function broken(deg: number, y: number): number {
  const at = deg / 17 + 40.6 + 0.5 * (y - 2.6), k = Math.floor(at), t = at - k, out = (n: number): number => 2.42 + 0.42 * hash2(n, 5, 258);
  return out(k) + (out(k + 1) - out(k)) * smoothstep(0.72, 0.9, t) - 0.1 * t + 0.14 * (y < 2.95 ? hash2(k, 6, 258) - 0.7 : 0);
}
const inStone = (x: number, y: number, z: number): boolean => {
  const r = Math.hypot(x, z);
  if (r < 0.4 && y < 3.2) return true;
  // big pieces have broken off the plate's edge, so its outline is a hewn stone's and not a round cake's
  if (r > 2.36 && y > 1.9 && r > broken(Math.atan2(z, x) / DEG, y)) return false;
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

/** What the draughtsman is told of a place on the stone: how light it is (0 to 1), which face it belongs to, how its strokes run, and the colours it is drawn in. */
interface Mark { light: number; face: number; way: 'out' | 'along' | 'down'; run: readonly number[]; ink?: boolean }
/** The colours the stone is drawn in: every second one is a tone (`draw`), the ones between only roughen it. The earth on it is darker, the green film on that darker still. */
const STONES = ROCK, EARTHS = STRAW.slice(0, 10), GREENS = F.bush.slice(0, 7), TONES = 7;

/**
 * The crust, after the grey cliff of the 1991 game (mi2-bg-1-058): never a sheet laid on the rock. The rock's own faces and
 * cracks go on under it, and the earth only colours them, torn along the strokes toward its edge; a green film creeps out
 * from under the moss (`tufts` lets the moss itself hang).
 */
function crust(x: number, z: number, thick: number, light: number, edge: number): Pick<Mark, 'light' | 'run'> {
  const dab = noise2(x * 5 + 3 * z, z * 9 - 4 * x, 231), green = mossAt(x, z, edge) + 0.2 * (dab - 0.5);
  if (dab > smoothstep(-0.02, 0.36, thick) + 0.1) return { light, run: STONES };
  if (green > 0.55) return { light: 0.8 * light, run: GREENS };
  return { light: 0.95 * light - 0.04 + 0.2 * (dab - 0.5), run: EARTHS };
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

/**
 * The underside itself: big hewn faces, each one plane. The light comes in low from the open sea, so it is brightest along
 * the outer edge on the sun's side and ends in the black round the stalk.
 */
function underside(depth: (x: number, z: number) => number): (p: V3, covered: boolean) => Mark {
  return (p, covered) => {
    const [x, , z] = p, r = Math.hypot(x, z), f = face(x + 13, z + 5, 0.86), side = (x * SUN[0] + z * SUN[2]) / 2.6;
    // each face is turned its own way: some to the light, some into their own shade
    const turned = hash2(f.id, 3, 195) - 0.5 + 0.5 * (hash2(f.id, 7, 195) > 0.7 ? -1 : 0), uneven = fbm(x * 1.1 + 30, z * 1.1, 2, 265) - 0.5;
    const light = 0.17 + 0.3 * smoothstep(0.7, 2, r + 0.35 * side + 1.2 * uneven) + 0.17 * side + 0.32 * turned + (r > 2.24 + 0.5 * uneven ? 0.13 : 0);
    // the signs stay clear of the dark
    const mark: Mark = { light: r < 1.75 ? Math.max(0.27, light) : light, face: f.id, way: 'out', run: STONES }, thick = covered ? crustAt(x, z) : 0;
    if (thick > 0) return { ...mark, ...crust(x, z, thick, mark.light, f.edge) };
    const cut = r < 1.6 ? depth(x, z) - 0.013 - 0.012 * noise2(x * 7, z * 7, 237) : 9;
    if (cut < 0) return { ...mark, ink: true };
    // the cut's far lip catches the water's light
    return cut < 0.014 ? { ...mark, light: mark.light + 0.2 } : mark;
  };
}

/**
 * The hollow's walls and the stalk: black, with a few big faces that come out of it where they turn to the open, the stalk's
 * on the sun's side the lightest.
 */
function wall(p: V3, n: V3): Mark {
  const [x, y, z] = p, r = Math.hypot(x, z), deg = Math.atan2(z, x), stalk = Math.abs(n[0] * Math.cos(deg) + n[2] * Math.sin(deg)) > 0.4 && r < 2.2 && offMiddle(x, z) < 100;
  const f = face(stalk ? deg * 1.3 + 7.4 : r + 9, y * 0.85 + (stalk ? 0 : 7), stalk ? 0.75 : 0.95), h = hash2(f.id, 1, 238) - 0.5;
  const turned = clamp01(0.5 + 0.9 * (n[0] * SUN[0] + n[2] * SUN[2])), low = clamp01((2.2 - y) / 1.6);
  const light = stalk ? 0.1 + 0.4 * turned * (0.45 + 0.55 * low) + 0.24 * h : 0.02 + 0.13 * clamp01((r - 1.7) / 1.8) + (h > 0.18 ? 0.26 * clamp01((r - 1.5) / 1.2) : 0.05 * h);
  return { light, face: f.id, way: stalk ? 'down' : 'along', run: STONES };
}

/** How the pencil runs at a pixel, from 0 to 1: fans out from the stalk on the underside, follows the beds of the walls, falls down the stalk. */
function stroke(way: Mark['way'], x: number, y: number): number {
  if (way === 'out') {
    const dx = x - STALK.x, dy = (y - STALK.y) * 1.5, turn = Math.atan2(dy, dx), far = Math.hypot(dx, dy);
    return 0.65 * noise2(turn * 26 + 90, far / 34, 260) + 0.35 * noise2(turn * 60 + 200, far / 17, 261);
  }
  const along = way === 'down' ? y : x + 0.3 * y, across = way === 'down' ? x + 0.1 * (x - STALK.x) * (y / 90) : y - 0.22 * x;
  return 0.65 * noise2(across / 3.4 + 90, along / 24, 262) + 0.35 * noise2(across / 1.7 + 90, along / 11, 263);
}
/** Where the stalk meets the underside in the picture, from which the strokes fan out. */
const STALK = { x: 318, y: 214 } as const;

/**
 * Draws the stone by hand, as the 1991 game's rocks are: a few flat tones that tooth into each other along the strokes, never
 * a smooth fall of light; ink where two faces meet, thick and thin and now and then broken off, with a pale lip beside it.
 */
function draw(marks: readonly (Mark | undefined)[], out: Uint8Array, w: number): void {
  const ink = (i: number): number => {
    const a = marks[i], x = i % w, y = Math.floor(i / w), press = noise2(x / 21, y / 17, 264);
    if (!a) return 0;
    const meets = (j: number): boolean => { const b = marks[j]; return !!b && b.face !== a.face && b.way === a.way; };
    return press > 0.44 && (meets(i + 1) || meets(i + w)) ? 1 : press > 0.58 && (meets(i - 1) || meets(i - w)) ? 1 : 0;
  };
  const lines = marks.map((_, i) => ink(i));
  marks.forEach((m, i) => {
    if (!m) return;
    if (m.ink || lines[i]) { out[i] = ROCK[m.ink || m.light < 0.12 ? 0 : 1]!; return; }
    const lip = m.light > 0.1 && (lines[i - w] || lines[i - 1]) ? 1 : 0, dark = lines[i + w] || lines[i + 1] || lines[i + 2 * w] ? 1 : 0;
    const level = Math.floor(clamp01(m.light) * TONES + 0.5 + (m.way === 'out' ? 2.3 : 1.7) * (stroke(m.way, i % w, Math.floor(i / w)) - 0.5) + lip - dark);
    // the brush's own roughness: single dabs a shade off the tone they lie in, thicker where the stroke runs dry
    const x = i % w, y = Math.floor(i / w), dry = level < 2 ? 0 : 0.5 * noise2(x / 9, y / 9, 266), dab = hash2(x, y, 267), rough = dab < dry * 0.5 ? -1 : dab > 1 - dry * 0.5 ? 1 : 0;
    out[i] = m.run[Math.max(0, Math.min(m.run.length - 1, 2 * level + rough))]!;
  });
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
  const ceiling = underside(runeDepth(shown)), marks = new Array<Mark | undefined>(w * h).fill(undefined), hidden = typeof covered === 'function' ? covered : () => covered;
  for (let i = 0; i < w * h; i++) {
    const made = stage.made[i]!;
    if (!made) continue;
    const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!];
    if (p[1] < 0) continue;
    const u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, part = stage.part[i]!;
    if (made === MADE.rock) {
      if (overhead(p, n[1])) marks[i] = ceiling(p, hidden(p[0], p[2]));
      else if (shaded(p, n) && inHollow(p)) marks[i] = wall(p, n);
      // the stair's foot lies in the hut's shade, so it does not draw the eye from the signs
      else out[i] = rock(p, n, shaded(p, n) || (p[1] < 1.6 && n[1] > 0.66));
    }
    else if (made === MADE.thatch || made === MADE.under) out[i] = straw(made, u, v);
    else if (made === MADE.plank) out[i] = board(u, v, n, part, shaded(p, n));
    else out[i] = timber(u, v, Math.max(-1, Math.min(1, dot(n, norm([-0.84, 0.4, 0.3])))), shaded(p, n), part, false);
  }
  draw(marks, out, w);
  rims(stage, out);
  lining(stage, out);
  tufts(stage, out, hidden);
  grain(out, w, [{ run: F.sea, dash: 3 }], { seed: 7, strength: 0.14 });
  grain(out, w, [STRAW, WOODS.slice(1)], { seed: 9, strength: 0.07 });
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
