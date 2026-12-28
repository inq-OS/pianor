import { DOCKS_HUT_INSIDE_HORIZON } from '../../../../core/layout/docksHut.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import type { LiveRecorder } from '../paint/live.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, cross, dot, mul, norm, rayOf, Stage, viewFrom, type Corner, type V3, type View } from '../paint/stage.ts';
import { hutLayers, hutRecorder, type Cloud, type HutLayers } from './hutLayers.ts';
import { foreground } from './hutProps.ts';
import { bent, collar, collarTone, face, floorPainter, shadeIn, sunk, timber } from './hutRoom.ts';
import { grown } from './kit/clouds.ts';
import { CLOUDS as SHAPES } from './kit/cloudShapes.ts';
import { cloudsOf, growth, house, land, lighthouse, of, paintSea, paintSky, seaOf, SHARED, shoreOf, TIN, type Lens } from './hutScene.ts';
import { buildHut, DEG, EAVES, FLOOR, inOutcrop, MADE, polar, torn } from './hutTimber.ts';
import { brushOn } from './kit/kit.ts';
import { lampLit } from './kit/lights.ts';

/**
 * The docks hut from inside (`docs/keri/scene-docks.md`, "The hut's own scenes"): just in at the door, over the flat stone
 * floor with its three rings of runes, out through the open rail to the sea, the lighthouse at the far right. The picture is
 * for the engravings: they lie in its middle, the sun falls on half of them. Same timber and straw as from the sea.
 */

export const INSIDE_W = 640, INSIDE_H = 360;
/** The viewer stands in the door and looks over the runes' middle, a little down. */
const EYE: V3 = [-1.96, FLOOR + 1.16, -0.42], DOWN = 14 * DEG, K = 278;
const HORIZON = DOCKS_HUT_INSIDE_HORIZON;
/** The straw hangs so low that it would cover the lighthouse. From inside the whole hat sits higher, and is pushed up on that side as one pushes up a hat to see (metres). */
const lift = (x: number, z: number): number => 0.36 + 0.5 * clamp01(0.15 + (0.45 * x - 0.9 * z) / 3) ** 1.5;
export const insideView = (): View => {
  const way = Math.atan2(-EYE[2], -EYE[0]);
  return viewFrom(EYE, add(EYE, [Math.cos(way) * Math.cos(DOWN), -Math.sin(DOWN), Math.sin(way) * Math.cos(DOWN)]), K, INSIDE_W / 2, HORIZON + K * Math.tan(DOWN));
};
const R = SHARED.run, F = SHARED.fine;
const ROCK = F.crag, STRAW = F.thatch, WOODS = [R.ink, ...F.wood], MOSS = [...F.bush.slice(1, 5), ...F.far];

/** What only shows from inside: the braces between the posts and the ring under the eaves, and the net hung to dry over the rail. */
function fittings(b: Build): void {
  for (const [i, deg] of [331, 392, 455].entries()) for (const s of [-1, 1]) {
    const far = 13 + 4 * hash2(i, s + 2, 145);
    const at = (turn: number, r: number, under: number): V3 => { const p = polar(deg + s * turn, r, EAVES - under); return [p[0], p[1] + lift(p[0], p[2]), p[2]]; };
    b.pole([at(1.5, 2.08, 0.62 - 0.1 * hash2(i, s + 2, 146)), at(far * 0.55, 2.07, 0.28), at(far, 2.1, -0.02)], () => 0.055, MADE.pole, undefined, 8);
  }
  // the net: thrown over the rail in loose folds, longer in its middle; `u` runs along the rail and `v` down, in metres
  const net = b.part(), from = NET.from, wide = NET.to - NET.from, m = 26, k = 8;
  const at = (i: number, j: number): Corner => {
    const t = i / m, long = 0.24 + 0.46 * Math.sin(t * Math.PI) ** 0.7 + 0.13 * Math.sin(t * 15), down = (j / k) * long, fold = 0.035 * Math.sin(t * 40 + j * 0.2) * (j / k);
    return { p: polar(from + wide * (t + 0.16 * (0.5 - t) * (j / k)) + 1.2 * Math.sin(t * 9) * (j / k), 2.02 - fold, FLOOR + 1.02 - 0.05 * noise2(t * 9, 4, 167) - down), u: t * wide * DEG * 2.3, v: down, n: [-1, 0, 0] };
  };
  for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) b.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), MADE.rope, net);
}
/** Where the net hangs on the rail (turns), and whether a place in it is a hole between its knots. */
const NET = { from: 404, to: 441 } as const;
const mesh = (made: number, u: number, v: number): boolean => {
  if (made !== MADE.rope) return torn(made, u, v);
  const a = (u + v) / 0.085, c = (u - v) / 0.085;
  return !(v < 0.045 && u % 0.17 < 0.075) && Math.min(Math.abs(a - Math.round(a)), Math.abs(c - Math.round(c))) > 0.1;
}

/** The net's twine, darker where a fold turns in; corks along its upper rope. */
const netTone = (u: number, v: number): number => (v < 0.045 ? of(WOODS, v < 0.015 ? 0.95 : 0.7) : of(STRAW, 0.44 + 0.22 * Math.sin((u / (DEG * 2.3 * (NET.to - NET.from))) * 40) - 0.12 * v));

/** How far a surface is turned to the light's side as the viewer sees it: to the right, and up. */
function sideOf(view: View, at: V3, n: V3): number {
  const look = norm(add(at, mul(view.eye, -1))), right = norm(cross([0, 1, 0], look));
  return Math.max(-1, Math.min(1, dot(n, right) + 0.55 * n[1]));
}

/** The straw from below: near black in the roof's depth, long loose strands that catch the light toward the lip, course over course. */
function straw(made: number, u: number, v: number): number {
  const sway = u + 5 * noise2(u / 11, v * 3, 159), strand = noise2(sway / 0.55, v * 3.4 + 9 * hash2(Math.floor(sway / 2), 1, 160), 161) - 0.5, tuft = noise2(sway / 3.6, v * 5, 162) - 0.5;
  const course = (v * 9 + 0.3 * noise2(sway / 9, 2, 163) + 0.12 * noise2(sway, 4, 163)) % 1;
  if (made === MADE.thatch) return of(STRAW, clamp01(0.36 + 0.5 * strand + 0.24 * tuft - 0.3 * clamp01((v - 1) / 0.4)));
  const c = 0.04 + 0.34 * clamp01((v - 0.78) / 0.22) ** 1.3 + 0.34 * Math.max(-0.2, tuft) * clamp01((v - 0.7) / 0.2) + 0.12 * strand;
  return of(STRAW, clamp01(strand > 0.3 && tuft > -0.05 ? c + 0.24 * clamp01((v - 0.7) / 0.15) : course > 0.84 ? c * 0.45 : c));
}

/** The land east of the hut, well off over the bay, from its last low point in to the lighthouse's hill: a column and rows from the horizon. */
const SHORE = shoreOf(HORIZON,
  [[400, 1], [430, 4], [480, 8], [530, 15], [580, 21], [640, 30]],
  [[400, 0], [430, 1], [480, 3], [530, 7], [580, 9], [640, 14]],
  [[400, 0], [424, -3], [470, -5], [516, -8], [548, -15], [580, -19], [612, -16], [640, -9]],
  [[446, 2], [480, -2], [520, -3], [556, 2], [600, 6], [644, 1], [700, 0]]);
const LAND_FROM = 400;

const CLOUDS = (): Cloud[] => cloudsOf([
  { at: [300, 92], shape: grown(SHAPES.pair, 0.7, 111), far: 1 },
  { at: [116, 94], shape: grown(SHAPES.lens, 0.8, 112), far: 1 },
  { at: [262, 46], shape: grown(SHAPES.swell, 0.72, 113) },
  { at: [112, 42], shape: grown(SHAPES.hook, 0.85, 114) },
]);

/** The sea and the land the open rail looks out on; the sky stays bare. Tells what moves on the water, and the sea before the land was painted over it. */
function outside(out: Uint8Array, phase: SkyPhase): { live: LiveRecorder; open: Uint8Array } {
  const brush = brushOn({ width: INSIDE_W, height: INSIDE_H, pixels: out }, SHARED, phase, 0.6), burns = lampLit(brush);
  const put = (x: number, y: number, c: number): void => brush.put(x, y, c), lens: Lens = { horizon: HORIZON, eye: EYE[1], k: K, middle: INSIDE_W / 2 };
  const live = hutRecorder(INSIDE_W, INSIDE_H, out, HORIZON);
  live.on = true;
  paintSea({ ...brush, live }, seaOf(lens, INSIDE_W, INSIDE_H, [], { ...SHORE, edge: (x) => (x < LAND_FROM ? HORIZON + 1 - 0.5 * (LAND_FROM - x) : SHORE.edge(x)) }, 90, 0.17));
  live.on = false;
  const open = out.slice();
  house(put, SHORE, { x: 522, foot: 5, end: 8, long: 18, wall: 8, rise: 8, hip: false, roof: TIN, walls: F.shingle, lean: -0.05, chimney: 4 }, burns);
  house(put, SHORE, { x: 604, foot: 6, end: 8, long: 21, wall: 8, rise: 8, hip: false, roof: F.wood.slice(2, 9), walls: F.thatch, lean: 0.06, chimney: 0 }, burns);
  lighthouse(put, 566, Math.round(SHORE.belly(566)) + 3, 60, -3, burns);
  land(put, SHORE, LAND_FROM, INSIDE_W);
  growth(brush, SHORE, [[452, 0.5, 2], [494, 0.6, 4], [536, 0.45, 4], [604, 0.4, 5], [560, 0.75, 4], [626, 0.75, 6]]);
  return { live, open };
}

/** Paints the hut's inside at an hour. `shown` are the signs the player has brought out (`hutRunes.ts`): at first none, only the rings. */
export function paintHutInside(phase: SkyPhase = 'day', shown: ReadonlySet<number> = new Set()): HutLayers {
  const w = INSIDE_W, h = INSIDE_H, view = insideView(), stage = new Stage(w, h, view), out = new Uint8Array(w * h), b = new Build();
  buildHut(b, lift);
  fittings(b);
  bent(b);
  stage.lay(b.tris, mesh);
  stage.carve(inOutcrop, { x: 420, y: 140, w: 200, h: 110 }, 2, 7, MADE.rock, 60000, 0.03, 0.07);
  const shaded = shadeIn();
  const { live, open } = outside(out, phase);
  const floor = floorPainter(shown), onFloor = (x: number, y: number): V3 | undefined => {
    const d = rayOf(view, x, y);
    return d[1] > -0.01 ? undefined : add(EYE, mul(d, (FLOOR - EYE[1]) / d[1]));
  };
  const own = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = onFloor(x, y), deg = p ? Math.atan2(p[2], p[0]) / DEG : 0;
    if (p && Math.hypot(p[0], p[2]) < 2.62 + 0.16 * (noise2(deg / 14 + 30, 2, 163) - 0.5) + 0.05 * (noise2(deg / 2.5 + 90, 5, 164) - 0.5) && (p[0] - EYE[0]) ** 2 + (p[2] - EYE[2]) ** 2 + (p[1] - EYE[1]) ** 2 < stage.far[i]! ** 2 * dot(rayOf(view, x, y), rayOf(view, x, y))) {
      const right = onFloor(x + 1, y)!, under = onFloor(x, y + 1)!;
      out[i] = floor(p, shaded(p, [0, 1, 0]), add(right, mul(p, -1)), add(under, mul(p, -1)));
      own[i] = 1;
      continue;
    }
    const made = stage.made[i]!;
    if (!made) continue;
    own[i] = 2;
    const at: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!;
    if (made === MADE.rock) {
      // the outcrop: its back is the floor's own stone, its broken sides flat faces, each one tone
      own[i] = 1;
      out[i] = outcrop(at, n, shaded(at, n));
      continue;
    }
    const stands = made === MADE.pole && at[1] < FLOOR + 0.5 ? (at[1] - FLOOR) / Math.max(0.001, collar(at)) : 9;
    if (stands < 1) { out[i] = collarTone(at, stands, shaded(at, n)); continue; }
    out[i] = made === MADE.pole ? sunk(timber(u, v, sideOf(view, at, n), shaded(at, n), stage.part[i]!, stage.far[i]! < 2.2 && x > w / 2), at) : made === MADE.rope ? netTone(u, v) : straw(made, u, v);
  }
  // the floor's far edge is broken rock: teeth of it stand up against the sea
  for (let x = 0; x < w; x++) {
    const chunk = Math.floor((x + 5 * noise2(x / 9, 4, 214)) / 5), tall = Math.round(4.5 * hash2(chunk, 5, 215) ** 1.6 + 7 * Math.max(0, noise2(x / 17, 6, 216) - 0.55));
    const y = Array.from({ length: h }, (_, k) => k).find((k) => own[k * w + x] === 1);
    if (y !== undefined && stage.made[y * w + x] !== MADE.rock) for (let k = 1; k <= tall; k++) { const i = (y - k) * w + x; if (own[i]) break; own[i] = 1; out[i] = of(ROCK, k === tall ? 0.78 : 0.28 + 0.34 * hash2(chunk, 6, 217)); }
  }
  edges(stage, own, out);
  const covered = out.map((c, i) => (c === open[i] ? 0 : 1));
  grain(out, w, [STRAW, ROCK, MOSS], { seed: 9, strength: 0.05 });
  foreground((x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < w && py < h) { out[py * w + px] = c; covered[py * w + px] = 1; } });
  const sky = new Uint8Array(w * h);
  paintSky((x, y, c) => { sky[y * w + x] = c; }, w, HORIZON, phase);
  return hutLayers({ w, h }, out, sky, CLOUDS(), live, covered, phase);
}

/** The outcrop: big flat faces, its back pale and worn by those who sit there, its sides darker, near black at the foot; an ink seam between two of them here and there. */
function outcrop(p: V3, n: V3, dark: boolean): number {
  const f = face(p[0] * 1.2 + p[1] * 0.8 + 50, p[2] * 1.2 + p[1] * 0.9 + 20, 0.42), h = hash2(f.id, 9, 284) - 0.5, up = clamp01((n[1] - 0.35) / 0.5);
  if (f.edge < 0.022 && noise2(p[0] * 3, p[2] * 3 + p[1] * 3, 285) > 0.42) return of(ROCK, up > 0.6 ? 0.3 : 0.08);
  const c = (dark ? 0.18 : 0.32) + (dark ? 0.2 : 0.5) * up + 0.2 * h * (1.2 - 0.5 * up) - 0.25 * clamp01((FLOOR - p[1]) / 0.4) + (hash2(Math.floor(p[0] * 40), Math.floor(p[2] * 40), 286) > 0.93 ? -0.12 : 0);
  return of(ROCK, clamp01(Math.round(c * 11) / 11));
}

/** A dark line where timber or the floor's rim stands before what lies further off; it gives way toward the sun. */
function edges(stage: Stage, own: Uint8Array, out: Uint8Array): void {
  const { w, h } = stage;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!own[i] || (own[i] === 2 && stage.made[i] !== MADE.pole)) continue;
    for (const [dx, dy] of [[-1, 0], [0, 1], [0, -1], [1, 0]] as const) {
      const j = i + dy * w + dx;
      if (own[i] === 1) { if (own[j] || dy > 0) continue; }
      else if (own[j] === 2 && (stage.part[j] === stage.part[i] || stage.far[j]! < stage.far[i]! + 0.05)) continue;
      else if (dx > 0 && hash2(x >> 2, y >> 2, 95) < 0.6) continue;
      out[i] = own[i] === 1 ? of(ROCK, 0.16) : WOODS[1]!;
      break;
    }
  }
}

