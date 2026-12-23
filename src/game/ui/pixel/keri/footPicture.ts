import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { blit, type Bitmap } from '../bitmap.ts';
import { clamp01, smoothstep } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, rayOf, seen, Stage, type V3, type View } from '../paint/stage.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { doorTone, dressedTone } from './footDoors.ts';
import { F, of, R, SHARED } from './footInks.ts';
import { buildFoot, DOOR, DOORWAY, FOOT_H, FOOT_W, footView, LINTEL, MADE, reach, SMALL, SUN } from './footSet.ts';
import { rimTone, underTone, wallTone } from './footWall.ts';

/**
 * At the lighthouse's iron doors (`docs/keri.md`, section 5): the student stands at the tower's foot, where its wall covers
 * the screen from side to side, and looks up it. One picture three screens tall; the game shows the lowest screen first.
 */

export const footPalette = (phase: SkyPhase): readonly number[] => SHARED.at(phase);
export const footRuns = (): typeof F => F;

/** The row at the viewer's eye height, where the sea would lie if the wall did not hide it. */
export const FOOT_HORIZON = 877;

/** The clouds behind the tower, each its own (art-direction rule 13), their heads to the left: the wind's way. */
const CLOUDS: readonly { at: readonly [number, number]; spec: CurlSpec }[] = [
  { at: [22, 74], spec: { length: 170, girth: 40, belly: 0.72, neck: 0.8, taper: 1.4, bend: 9, wave: 1.1, phase: 0.2, rise: 14, head: { size: 32, turns: 1.4 } } },
  { at: [452, 146], spec: { length: 120, girth: 26, belly: 0.7, neck: 0.8, taper: 1.5, bend: 6, wave: 1.2, phase: 0.9, rise: 8, head: { size: 19, turns: 1.3 } } },
  { at: [404, 44], spec: { length: 150, girth: 9, belly: 0.6, neck: 0.5, taper: 1.2, bend: 4, wave: 1, phase: 0.4 } },
  { at: [-30, 330], spec: { length: 120, girth: 10, belly: 0.55, neck: 0.5, taper: 1.2, bend: 3, wave: 1, phase: 1.1 } },
];
const cloudsOf = (): { x: number; y: number; bitmap: Bitmap }[] => CLOUDS.map(({ at, spec }) => ({ x: at[0], y: at[1], bitmap: tintedCloud(spec, true, R.cloud) }));

/** Whether something stands between a place on the wall and the sun: the doorway's stones, or the rim high above. */
function castOn(turn: number, y: number): boolean {
  const r = reach(y), p: V3 = [r * Math.cos(turn), y, r * Math.sin(turn)];
  if (y > 12) {
    const t = (15.9 - y) / SUN[1];
    if (Math.hypot(p[0] + SUN[0] * t, p[2] + SUN[2] * t) < 8.68 + 0.1 * noise2(turn * 30, 1, 671)) return true;
  }
  if (Math.abs(turn - DOOR) > 0.35 || y > 3) return false;
  for (let t = 0.02; t < 0.9; t += 0.02) {
    const x = p[0] + SUN[0] * t, up = y + SUN[1] * t, z = p[2] + SUN[2] * t, out = Math.hypot(x, z) - reach(0) - 0.08, u = (Math.atan2(z, x) - DOOR) / DOORWAY.half, v = up / SMALL;
    if (out < 0.46 * SMALL && ((Math.abs(u) < 1.36 && v < 4.42) || (Math.abs(u) < 1.52 && v >= 4.42 && v < 5.45) || (Math.abs(u) < 0.44 && v >= 5.45 && v < 5.78))) return true;
  }
  return false;
}

/** The way round the tower: big worn slabs in rings, grass and earth between them, no two alike. */
const RINGS = [8.66, 9.1, 9.68, 10.2, 10.78, 11.4, 12.1] as const;
function groundTone(p: V3, x: number, y: number, view: View): number {
  const r = Math.hypot(p[0], p[2]), turn = Math.atan2(p[2], p[0]), wob = 0.1 * (noise2(turn * 9, r * 1.3, 681) - 0.5), rr = r + wob;
  let k = -1;
  while (k + 1 < RINGS.length && RINGS[k + 1]! < rr) k++;
  const cast = Math.abs(turn - DOOR) < 0.3 && castGround(p), px = seen(view, p)[2] / view.k;
  const grass = (t: number): number => of(cast ? F.bush : F.grass, clamp01((cast ? 0.2 : 0.24) + t));
  const field = 0.34 * (fbm(turn * 30, r * 5, 3, 682) - 0.5) + 0.34 * (hash2(x, y >> 1, 683) - 0.5);
  if (k < 0 || k >= RINGS.length - 1) return grass(field);
  const low = RINGS[k]!, high = RINGS[k + 1]!, wide = 0.095 + 0.03 * hash2(k, 1, 684), along = turn / wide + 9 * hash2(k, 2, 684), at = Math.floor(along + 0.1 * (noise2(r * 5, k, 685) - 0.5));
  const h = (n: number): number => hash2(at, k * 13 + n, 686), a = along - at, half = 0.5 - 0.035 - 0.06 * h(1);
  // a slab is a square with its corners worn off
  const dx = Math.max(0, Math.abs(a - 0.5) - half + 0.13), dy = Math.max(0, Math.abs((rr - low) / (high - low) - 0.5) - 0.44 + 0.03 * h(2) + 0.15);
  const edge = 0.14 - Math.hypot(dx, dy) + 0.05 * (noise2(turn * 60, r * 7, 687) - 0.5);
  if (edge < 0) return field > 0.02 || edge < -0.05 ? grass(field - 0.1) : of(F.earth, 0.25 + field);
  if (edge < 0.026 && (rr - low) / (high - low) > 0.5) return of(F.dusky, 0.16); // the far edge lies under the grass
  const stroke = fbm(turn * 26, r * 9, 3, 688) - 0.5, crack = h(4) > 0.6 && Math.abs(a - 0.35 - 0.3 * h(5) - 0.2 * ((rr - low) / (high - low) - 0.5) - 0.08 * noise2(r * 12, at, 689)) < Math.max(0.01, px / wide / 11);
  const t = (cast ? 0.4 : 0.76) + 0.16 * (h(3) - 0.5) + 0.4 * stroke - (fbm(turn * 40 + at, r * 7, 3, 697) > 0.66 ? 0.14 : 0) - (crack ? 0.4 : 0) + (edge < 0.05 && (rr - low) / (high - low) < 0.5 ? -0.2 : edge < 0.075 ? 0.08 : 0);
  return of(cast ? F.dusky : h(6) > 0.72 ? F.tan : F.crag, clamp01(t));
}
/** The shade the doorway and its steps throw on the ground. */
function castGround(p: V3): boolean {
  for (let t = 0.03; t < 0.5; t += 0.03) {
    const x = p[0] + SUN[0] * t, up = SUN[1] * t, z = p[2] + SUN[2] * t, turn = Math.atan2(z, x) - DOOR, out = Math.hypot(x, z) - reach(0);
    const step = Math.max(0, Math.ceil(3 - out / 0.2));
    if (Math.abs(turn) * 8.4 < 0.83 + 0.12 * (3 - step) && up < 0.088 + 0.09 * (step - 1)) return true;
  }
  return false;
}

/** The gradient of the sky as one looks up into it: deep overhead, pale low down. */
function sky(out: Uint8Array): void {
  for (let y = 0; y < FOOT_H; y++) for (let x = 0; x < FOOT_W; x++) out[y * FOOT_W + x] = of(F.sky, clamp01(0.04 + 0.78 * (y / 640) ** 1.15 + 0.03 * (noise2(x / 120, y / 7, 691) - 0.5)));
}

/** The tone of what the stage holds at a pixel. */
function toneAt(stage: Stage, i: number, x: number, y: number): number {
  const made = stage.made[i]!, part = stage.part[i]!, u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], sun = dot(n, SUN);
  const step = (j: number, k: number): number => (stage.made[j] === made ? Math.abs(stage.uv[j * 2 + k]! - stage.uv[i * 2 + k]!) : 0);
  switch (made) {
    case MADE.wall: return wallTone({ turn: u, y: v, wide: Math.min(0.2, step(x > 320 ? i - 1 : i + 1, 0) * 8.2), tall: Math.min(0.2, step(i - FOOT_W, 1)), cast: castOn(u, v), x, row: y });
    case MADE.under: return underTone(u, v);
    case MADE.rim: return rimTone(u, v, false);
    case MADE.rail: return of(F.iron, sun > 0.2 ? 0.5 : 0.14);
    case MADE.iron: return ironTower(part, u, v, sun);
    case MADE.door: return doorTone(u, v);
    case MADE.jamb: case MADE.lintel: case MADE.side: case MADE.sill: return surround(made, part, u, v, sun);
    case MADE.step: return stepTone(part, stage, i, n);
    default: return R.ink;
  }
}
/** The iron tower's red plates: laps between them, the gallery's ring beams, and the ribs that carry it. */
function ironTower(part: number, u: number, v: number, sun: number): number {
  const base = (sun > 0.25 ? 0.7 : sun > -0.1 ? 0.44 : 0.26) + 0.18 * (noise2(u * 24, v * 3, 692) - 0.5);
  if (part >= 20) return of(F.rust, clamp01(base + 0.22));
  if (part === 5) for (const beam of [27.55, 28.02]) if (Math.abs(v - beam) < 0.06) return of(F.rust, v > beam + 0.02 ? 0.2 : 0.62);
  const plate = u / 0.13, over = plate - Math.floor(plate);
  return of(F.rust, clamp01(over < 0.07 ? 0.1 : base + 0.12 * (hash2(Math.floor(plate), Math.floor(v * 2), 696) - 0.5)));
}
function surround(made: number, part: number, u: number, v: number, sun: number): number {
  if (made === MADE.sill) return of(F.crag, 0.92);
  if (made === MADE.side) return dressedTone(part, u * 3, v, 1, 0, sun < 0.3);
  const a = made === MADE.jamb ? Math.min(Math.abs(Math.abs(u) - 1), Math.abs(Math.abs(u) - (((part - 110) >> 1) % 2 ? 1.42 : 1.25))) * 1.64 : Math.min(...LINTEL.map((e) => Math.abs(u - e))) * 1.64;
  const row = (v - 0.12) / 0.86, b = made === MADE.jamb ? Math.min(row - Math.floor(row), 1 - row + Math.floor(row)) * 0.86 : Math.min(Math.abs(v - 4.42), Math.abs(v - (part === 131 ? 5.78 : 5.45)));
  return dressedTone(part, u, v, Math.min(a, b), sun, false);
}
function stepTone(part: number, stage: Stage, i: number, n: V3): number {
  const x = stage.at[i * 3]!, z = stage.at[i * 3 + 2]!, turn = (Math.atan2(z, x) - DOOR) * 8.6, out = Math.hypot(x, z);
  const brush = fbm(turn * 5, out * 12 + stage.at[i * 3 + 1]! * 9, 3, 693) - 0.5;
  if (n[1] > 0.6) return of(F.crag, 0.9 - 0.1 * smoothstep(0.45, 0.1, Math.abs(turn)) + 0.2 * brush); // trodden in the middle
  if (dot(n, SUN) < 0.2) return of(F.dusky, 0.26 + 0.2 * brush);
  // each step is laid of three or four stones
  const at = turn / 0.62 + part * 0.37, over = at - Math.floor(at);
  const up = stage.at[i * 3 + 1]! - 0.094 * (part - 140);
  if (over < 0.025 || up < 0.012) return of(F.crag, 0.1);
  return of(F.crag, 0.5 + 0.14 * (hash2(Math.floor(at), part, 694) - 0.5) + 0.36 * brush);
}

/** A dark line where one thing stands before another, in the nearer thing's darkest tone; broken toward the sun. */
function outline(stage: Stage, out: Uint8Array): void {
  for (let y = 1; y < FOOT_H - 1; y++) for (let x = 1; x < FOOT_W - 1; x++) {
    const i = y * FOOT_W + x, made = stage.made[i]!;
    if (!made || made === MADE.rail) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const j = i + dy * FOOT_W + dx;
      if (stage.part[j] === stage.part[i] || (made === MADE.step && stage.made[j] === MADE.step) || stage.made[j] === MADE.rail || stage.far[j]! < stage.far[i]!) continue;
      if ((dy < 0 || dx > 0) && noise2(x / 14, y / 14, 695) < 0.46) continue;
      out[i] = made === MADE.iron ? F.rust[0]! : made === MADE.door ? F.iron[0]! : F.crag[1]!;
      break;
    }
  }
}

/** Grass at the wall's foot and out of its joints: blades that lean together, rooted in a dark line. */
function tufts(out: Uint8Array, view: View): void {
  const put = (x: number, y: number, c: number): void => { if (x >= 0 && y >= 0 && x < FOOT_W && y < FOOT_H) out[y * FOOT_W + x] = c; };
  const blade = (x: number, y: number, tall: number, lean: number, tone: number, run: readonly number[]): void => {
    for (let k = 0; k <= tall; k++) put(Math.round(x + lean * (k / tall) ** 2), Math.round(y - k), of(run, clamp01(tone + 0.3 * (k / tall))));
  };
  for (let k = 0; k < 1100; k++) {
    const turn = DOOR + (hash2(k, 1, 701) - 0.5) * 1.3, off = Math.abs(turn - DOOR) * 8.6, thick = noise2(turn * 13, 2, 702);
    if (off < 1.22 || thick < 0.36) continue;
    const r = reach(0) + 0.04 + 0.28 * hash2(k, 3, 701) ** 2, [x, y] = seen(view, [r * Math.cos(turn), 0, r * Math.sin(turn)]);
    const shade = castOn(turn, 0.1) || Math.cos(turn) * SUN[0] + Math.sin(turn) * SUN[2] < 0.1;
    blade(x, y + 1, (4 + 17 * hash2(k, 4, 701) ** 2) * (0.5 + thick), 7 * (hash2(k, 5, 701) - 0.62), shade ? 0.12 : 0.08 + 0.36 * hash2(k, 6, 701), shade ? F.bush : F.grass);
  }
  // a few plants that found a crack
  for (const [turn, y, size] of [[1.62, 2.9, 1], [2.42, 1.9, 1.1], [2.3, 5.6, 0.8], [1.83, 7.5, 0.7], [2.02, 9.35, 0.6], [1.55, 5.0, 0.8]] as const) {
    const r = reach(y) + 0.03, [x, row] = seen(view, add([0, 0, 0], [r * Math.cos(turn) + 0.02 * y, y, r * Math.sin(turn)]));
    for (let k = 0; k < 26; k++) { const a = hash2(k, Math.floor(turn * 100), 703) - 0.5; blade(x + 9 * a * size, row + 2 * hash2(k, 7, 703), (3 + 7 * hash2(k, 8, 703)) * size, 13 * a * size, 0.1 + 0.36 * hash2(k, 9, 703), k % 3 ? F.grass : F.bush); }
  }
}

export interface FootPicture { bitmap: Bitmap; clouds: { x: number; y: number; bitmap: Bitmap }[]; palette: readonly number[]; stage: Stage }

export function paintFoot(phase: SkyPhase): FootPicture {
  const view = footView(), stage = new Stage(FOOT_W, FOOT_H, view), out = new Uint8Array(FOOT_W * FOOT_H), bitmap: Bitmap = { width: FOOT_W, height: FOOT_H, pixels: out };
  stage.lay(buildFoot().tris);
  sky(out);
  const clouds = cloudsOf();
  for (const c of clouds) blit(bitmap, c.bitmap, c.x, c.y);
  for (let y = 0; y < FOOT_H; y++) for (let x = 0; x < FOOT_W; x++) {
    const i = y * FOOT_W + x;
    const d = rayOf(view, x, y), t = d[1] < 0 ? -view.eye[1] / d[1] : Infinity;
    if (t < stage.far[i]! - 0.01 && t < 1e3) { stage.made[i] = MADE.none; stage.part[i] = 999; stage.far[i] = t; out[i] = groundTone(add(view.eye, mul(d, t)), x, y, view); }
    else if (stage.made[i]) out[i] = toneAt(stage, i, x, y);
  }
  outline(stage, out);
  tufts(out, view);
  grain(out, FOOT_W, [F.crag, F.dusky, F.tan, F.grass, F.bush, F.earth], { seed: 41, strength: 0.24 });
  return { bitmap, clouds, palette: footPalette(phase), stage };
}
