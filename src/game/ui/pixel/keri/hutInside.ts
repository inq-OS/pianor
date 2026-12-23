import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, Build, cross, dot, mul, norm, rayOf, seen, Stage, viewFrom, type Corner, type V3, type View } from '../paint/stage.ts';
import { runeDepth } from './hutRunes.ts';
import { growth, house, land, lighthouse, of, paintClouds, paintSea, paintSky, seaOf, SHARED, shoreOf, TIN, type Lens } from './hutScene.ts';
import { buildHut, DEG, EAVES, FLOOR, MADE, polar, torn } from './hutTimber.ts';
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
const HORIZON = 104;
/** The straw hangs so low that it would cover the lighthouse. From inside the whole hat sits higher, and is pushed up on that side as one pushes up a hat to see (metres). */
const lift = (x: number, z: number): number => 0.36 + 0.5 * clamp01(0.15 + (0.45 * x - 0.9 * z) / 3) ** 1.5;
const insideView = (): View => {
  const way = Math.atan2(-EYE[2], -EYE[0]);
  return viewFrom(EYE, add(EYE, [Math.cos(way) * Math.cos(DOWN), -Math.sin(DOWN), Math.sin(way) * Math.cos(DOWN)]), K, INSIDE_W / 2, HORIZON + K * Math.tan(DOWN));
};
/** The sun of a clear noon stands in the south, at the viewer's right, and shines in between two posts, so their shades lie either side of the runes' middle. */
const SUN = norm([-0.24, 0.6, -0.8]);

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

const banded = (t: number, bands: number): number => Math.round(t * bands) / bands;

/** The stone floor: pale and worn smooth, a few long cracks, moss toward its rim; the cuts dark, with a pale lip on the side away from the light. */
function floorPainter(): (p: V3, dark: boolean, dx: V3, dy: V3) => number {
  const depth = runeDepth(), away: readonly [number, number] = [-SUN[0], -SUN[2]], n = Math.hypot(...away);
  return (p, dark, dx, dy) => {
    const [x, , z] = p, r = Math.hypot(x, z);
    // how much of the pixel is cut: asked at nine places in it, so a far sign stays whole
    let cut = 0, lip = 0;
    const deep = r < 1.6 ? 0.012 + 0.005 * noise2(x * 6, z * 6, 147) : 0;
    if (deep) for (const a of [-0.33, 0, 0.33]) for (const c of [-0.33, 0, 0.33]) {
      const qx = x + dx[0] * a + dy[0] * c, qz = z + dx[2] * a + dy[2] * c;
      if (depth(qx, qz) < deep) cut++;
      if (depth(qx - (away[0] / n) * 0.03, qz - (away[1] / n) * 0.03) < deep) lip++;
    }
    const worn = fbm(x * 1.5 + 4, z * 1.5, 3, 148) - 0.5, chip = noise2(x * 13, z * 13, 149) - 0.5;
    let c = (dark ? 0.4 : 0.86) + (dark ? 0.24 : 0.2) * worn + 0.03 * chip;
    // feet have worn a paler way from the door round the middle; the stone falls off at its rim
    c += 0.05 * clamp01(1 - Math.abs(r - 1.75) / 0.4) - 0.2 * clamp01((r - 2.35) / 0.35);
    const crack = Math.abs(noise2(x * 0.9 + 7, z * 0.9 + 0.35 * noise2(x * 5, z * 5, 150), 151) - 0.5);
    if (crack < 0.006 + 0.004 * chip) c -= dark ? 0.2 : 0.34;
    if (cut >= 4) return of(ROCK, dark ? 0.08 : 0.2);
    if (cut >= 2) c -= dark ? 0.16 : 0.3;
    else if (lip >= 4) c += dark ? 0.12 : 0.1;
    if (r > 1.6 && fbm(x * 3, z * 3, 3, 157) + 0.16 * clamp01((r - 1.7) / 0.8) > 0.74) return of(dark ? F.bush : MOSS, dark ? 0.4 : 0.35 + 0.5 * c);
    return of(ROCK, clamp01(banded(c, 11)));
  };
}

/** A round timber: in the sun three tones; in the shade its side toward the light is a tone up and its other side near black, `lit` telling the side (-1 to 1, the light at 1). */
function timber(u: number, v: number, lit: number, dark: boolean, part: number): number {
  if (u < 0) return of(WOODS, dark ? 0.4 : 0.9);
  const along = noise2(u * 2.4, v * 9 + part * 5, 92) - 0.5, side = 0.5 + 0.5 * lit;
  let c = dark ? (side < 0.26 ? 0.05 : side < 0.5 ? 0.13 : side < 0.78 ? 0.23 : side < 0.94 ? 0.34 : 0.46) : side < 0.36 ? 0.14 : side < 0.62 ? 0.36 : side < 0.88 ? 0.6 : 0.78;
  c += (dark ? 0.09 : 0.17) * along + 0.08 * (hash2(part, 1, 91) - 0.5);
  if (noise2(u * 1.3 + part * 3, v * 3, 158) > 0.84) c -= 0.12; // a knot, a split
  return of(WOODS, clamp01(banded(c, 12)));
}

/** The net's twine, darker where a fold turns in; corks along its upper rope. */
const netTone = (u: number, v: number): number => (v < 0.045 ? of(WOODS, v < 0.015 ? 0.95 : 0.7) : of(STRAW, 0.44 + 0.22 * Math.sin((u / (DEG * 2.3 * (NET.to - NET.from))) * 40) - 0.12 * v));

/** How far a surface is turned to the light's side as the viewer sees it: to the right, and up. */
function sideOf(view: View, at: V3, n: V3): number {
  const look = norm(add(at, mul(view.eye, -1))), right = norm(cross([0, 1, 0], look));
  return Math.max(-1, Math.min(1, dot(n, right) + 0.55 * n[1]));
}

/** The straw from below: dark courses of stalks, tone on tone, and the lip's fringe with the light behind it. */
function straw(made: number, u: number, v: number): number {
  const stalk = noise2(u / 0.7 + 4 * noise2(u / 9, v * 3, 159), v * 5, 160) - 0.5, lock = noise2(u / 3, v * 4, 161) - 0.5, row = (v * 9 + 0.6 * noise2(u / 5, 2, 162)) % 1;
  if (made === MADE.thatch) return of(STRAW, clamp01(0.3 + 0.36 * stalk + 0.2 * lock - 0.16 * clamp01((v - 1) / 0.5)));
  return of(STRAW, clamp01(0.17 + 0.24 * stalk + 0.12 * lock - (row > 0.86 ? 0.1 : 0) + 0.12 * clamp01((v - 0.72) / 0.28)));
}

/** The land east of the hut, from its near beach at the right out to its last low point: a column and rows from the horizon. */
const SHORE = shoreOf(HORIZON,
  [[380, 3], [396, 12], [406, 22], [430, 38], [470, 72], [520, 108], [580, 150], [640, 190]],
  [[380, 2], [396, 7], [406, 13], [430, 22], [470, 44], [520, 70], [580, 98], [640, 120]],
  [[380, 1], [396, 2], [412, -2], [440, -4], [480, -4], [516, -8], [548, -15], [580, -19], [612, -16], [640, -9]],
  [[420, 10], [450, 4], [490, 2], [530, 6], [570, 14], [610, 10], [660, 16]]);
const LAND_FROM = 381;

function outside(out: Uint8Array, phase: SkyPhase): void {
  const brush = brushOn({ width: INSIDE_W, height: INSIDE_H, pixels: out }, SHARED, phase, 0.6), burns = lampLit(brush);
  const put = (x: number, y: number, c: number): void => brush.put(x, y, c), lens: Lens = { horizon: HORIZON, eye: EYE[1], k: K, middle: INSIDE_W / 2 };
  paintSky(put, INSIDE_W, HORIZON, phase);
  paintClouds(put, [
    { at: [92, 46], spec: { length: 118, girth: 13, belly: 0.7, neck: 0.9, taper: 0.9, bend: 5, wave: 1.1, phase: 0.4, head: { size: 15, turns: 1.25 } } },
    { at: [318, 70], spec: { length: 66, girth: 4, belly: 0.5, neck: 1, taper: 0.6, bend: 1, wave: 1, phase: 0.3 } },
  ]);
  paintSea(brush, seaOf(lens, INSIDE_W, INSIDE_H, [], { ...SHORE, edge: (x) => (x < LAND_FROM ? HORIZON + 3 - 0.5 * (LAND_FROM - x) : SHORE.edge(x)) }, 90, 0.17));
  house(put, SHORE, { x: 522, foot: 5, end: 8, long: 18, wall: 8, rise: 8, hip: false, roof: TIN, walls: F.shingle, lean: -0.05, chimney: 4 }, burns);
  house(put, SHORE, { x: 604, foot: 6, end: 8, long: 21, wall: 8, rise: 8, hip: false, roof: F.wood.slice(2, 9), walls: F.thatch, lean: 0.06, chimney: 0 }, burns);
  lighthouse(put, 566, Math.round(SHORE.belly(566)) + 3, 64, -3, burns);
  land(put, SHORE, LAND_FROM, INSIDE_W);
  growth(brush, SHORE, [[452, 0.3, 4], [498, 0.5, 7], [544, 0.4, 7], [600, 0.3, 8], [470, 0.7, 6], [628, 0.55, 11]]);
}

/** Paints the hut's inside at an hour. */
export function paintHutInside(phase: SkyPhase = 'day'): Bitmap {
  const w = INSIDE_W, h = INSIDE_H, view = insideView(), stage = new Stage(w, h, view), out = new Uint8Array(w * h), b = new Build();
  buildHut(b, lift);
  fittings(b);
  stage.lay(b.tris, mesh);
  const shade = new Stage(720, 720, viewFrom(mul(SUN, 40), [0, FLOOR, 0], 3600, 360, 360));
  // the hanging straw throws no shade: its rags would lie over the signs as blots
  shade.lay(b.tris.filter((t) => t.made !== MADE.rope), (made, u, v) => made === MADE.thatch && v > 1.08 + 0.16 * noise2(u / 5, 3, 166));
  const shaded = (p: V3, n: V3): boolean => {
    if (dot(n, SUN) <= 0) return true;
    const s = seen(shade.view, add(p, mul(n, 0.03))), x = Math.floor(s[0]), y = Math.floor(s[1]);
    return x >= 0 && y >= 0 && x < 720 && y < 720 && shade.far[y * 720 + x]! < s[2] - 0.06;
  };
  outside(out, phase);
  const floor = floorPainter(), onFloor = (x: number, y: number): V3 | undefined => {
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
    out[i] = made === MADE.pole ? timber(u, v, sideOf(view, at, n), shaded(at, n), stage.part[i]!) : made === MADE.rope ? netTone(u, v) : straw(made, u, v);
  }
  edges(stage, own, out);
  grain(out, w, [{ run: F.sea, dash: 3 }], { seed: 7, strength: 0.3 });
  grain(out, w, [WOODS], { seed: 8, strength: 0.12 });
  grain(out, w, [STRAW, ROCK, MOSS], { seed: 9, strength: 0.09 });
  return { width: w, height: h, pixels: out };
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

