import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { blit, type Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, rayOf, seen, Stage, type V3, type View } from '../paint/stage.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { doorTone, dressedTone } from './footDoors.ts';
import { brushed, F, of, R, SHARED } from './footInks.ts';
import { buildFoot, DOOR, DOORWAY, FOOT_H, FOOT_W, footView, IRON_FROM, jambWide, LINTEL, LIP, MADE, reach, SMALL, SUN } from './footSet.ts';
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
    const t = (15.85 - y) / SUN[1];
    if (Math.hypot(p[0] + SUN[0] * t, p[2] + SUN[2] * t) < LIP) return true;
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
  const h = (n: number): number => hash2(at, k * 13 + n, 686), a = along - at, half = 0.5 - 0.012 - 0.05 * h(1) ** 2;
  // a slab is a square with its corners worn off
  const dx = Math.max(0, Math.abs(a - 0.5) - half + 0.13), dy = Math.max(0, Math.abs((rr - low) / (high - low) - 0.5) - 0.47 + 0.05 * h(2) ** 2 + 0.15);
  const edge = 0.14 - Math.hypot(dx, dy) + 0.05 * (noise2(turn * 60, r * 7, 687) - 0.5) - 0.2 * Math.max(0, noise2(turn * 8, r * 2.2, 685) - 0.62);
  const green = noise2(turn * 10, r * 2.4, 698);
  if (edge < 0) return green > 0.42 || edge < -0.06 ? grass(field - 0.1) : of(F.dusky, 0.12 + 0.4 * field);
  if (green > 0.5 && edge < 0.3 * (green - 0.46) * noise2(x / 2.6 + y / 5, y / 6, 699)) return grass(field); // blades lean in over it
  if (edge < 0.02 && green < 0.45 && (rr - low) / (high - low) > 0.5) return of(F.dusky, 0.16); // the far edge lies under the grass
  const crack = h(4) > 0.6 && Math.abs(a - 0.35 - 0.3 * h(5) - 0.2 * ((rr - low) / (high - low) - 0.5) - 0.08 * noise2(r * 12, at, 689)) < Math.max(0.01, px / wide / 11);
  if (crack) return of(F.crag, 0.12);
  const near = (rr - low) / (high - low) < 0.5, plane = noise2(turn * 22 + at, r * 3, 697), t = (cast ? 0.34 : 0.74) + 0.18 * (h(3) - 0.5) + (plane > 0.62 ? 0.12 : plane < 0.34 ? -0.16 : 0) + (edge < 0.05 && near ? -0.24 : edge < 0.05 ? 0.1 : 0);
  return of(cast ? F.dusky : h(6) > 0.6 ? F.slate : h(6) > 0.45 ? F.moor : F.crag, brushed(t, turn * 60, r * 16, 688));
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
    case MADE.rim: return rimTone(u, v);
    case MADE.rail: return of(F.iron, sun > 0.2 ? 0.5 : 0.14);
    case MADE.iron: return ironTower(part, u, v, sun);
    case MADE.glass: return glassTone(u, v);
    case MADE.lamp: return of(F.iron, sun > 0.3 ? 0.8 : sun > 0 ? 0.5 : 0.18);
    case MADE.door: return doorTone(u, v);
    case MADE.jamb: case MADE.lintel: case MADE.side: case MADE.sill: return surround(made, part, u, v, sun);
    case MADE.step: return stepTone(part, stage, i, n);
    default: return R.ink;
  }
}
/** The iron tower: red plates that overlap, a row of rivets along each lap, the brackets and the ring they carry. Even paint, for blotches would read as rust. */
function ironTower(part: number, u: number, v: number, sun: number): number {
  const y = v - IRON_FROM, base = part === 9 ? 0.1 : sun > 0.3 ? 0.7 : sun > -0.1 ? 0.46 : 0.24, wear = brushed(base, u * 7, y * 1.4, 692, 7, 0.9);
  if (part >= 40) return of(F.paint, part >= 60 ? 0.16 : 0.1);
  if (part >= 20) return of(F.paint, sun > 0.1 ? 0.78 : 0.3);
  if (part === 12) { // the dome: ribs from its foot to its cap
    const rib = u / 0.42 - Math.floor(u / 0.42);
    return of(F.paint, y < 9.36 ? 0.08 : rib < 0.09 && y < 10.2 ? 0.06 : clamp01(wear + (rib < 0.2 ? 0.14 : 0)));
  }
  if (part !== 5 && part !== 8) return of(F.paint, part === 6 ? clamp01(base + 0.12) : wear);
  const high = part === 5 ? 1.3 : 0.93, wide = 0.62, ring = Math.floor((y - 0.25) / high), at = u / wide + 0.5 * (ring & 1), over = (at - Math.floor(at)) * wide, up = y - 0.25 - ring * high;
  if (up < 0.05 || over < 0.035) return of(F.paint, clamp01(base - 0.3));
  if (up < 0.1 || (up > 0.16 && up < 0.21 && (over / 0.13) % 1 < 0.42)) return of(F.paint, clamp01(base + 0.2));
  return of(F.paint, clamp01(wear + 0.12 * (hash2(Math.floor(at), ring, 696) - 0.5)));
}
/** The lamp room's panes: the sky through them, the lens standing dark and bright inside. */
function glassTone(u: number, v: number): number {
  const y = v - IRON_FROM - 7.48, a = u - DOOR;
  if (y < 0.12 || y > 1.7) return of(F.paint, 0.08);
  if (Math.abs(a) < 0.42 && y > 0.3 && y < 1.5) return of(F.slate, (y * 7) % 1 < 0.3 ? 0.3 : a > 0.12 ? 0.95 : a > -0.2 ? 0.74 : 0.5); // the lens in its rings
  return of(F.sky, clamp01(0.62 + 0.3 * (y / 1.8) + ((u * 5 + y * 1.4) % 1 < 0.22 ? 0.3 : 0)));
}
function surround(made: number, part: number, u: number, v: number, sun: number): number {
  if (made === MADE.sill) return of(F.crag, 0.92);
  if (made === MADE.side) return dressedTone(part, u * 3, v, 1, 0, sun < 0.3);
  const a = made === MADE.jamb ? Math.min(Math.abs(Math.abs(u) - 1), Math.abs(Math.abs(u) - jambWide((part - 110) >> 1, u < 0 ? -1 : 1))) * 1.64 : Math.min(...LINTEL.map((e) => Math.abs(u - e))) * 1.64;
  const row = (v - 0.12) / 0.86, b = made === MADE.jamb ? Math.min(row - Math.floor(row), 1 - row + Math.floor(row)) * 0.86 : Math.min(Math.abs(v - 4.42), Math.abs(v - (part === 131 ? 5.78 : 5.45)));
  return dressedTone(part, u, v, Math.min(a, b), sun, false);
}
function stepTone(part: number, stage: Stage, i: number, n: V3): number {
  const x = stage.at[i * 3]!, z = stage.at[i * 3 + 2]!, turn = (Math.atan2(z, x) - DOOR) * 8.6, out = Math.hypot(x, z), up = stage.at[i * 3 + 1]! - 0.094 * (part - 140);
  // each step is laid of three or four stones, their front edges broken by feet
  const at = turn / 0.62 + part * 0.37 + 0.05 * (noise2(out * 20, part, 694) - 0.5), over = at - Math.floor(at), h = hash2(Math.floor(at), part, 694), rag = noise2(turn * 13, part * 5, 698);
  const run = noise2(turn * 6, out * 9 + up * 20, 700) > 0.7 ? F.slate : F.crag, joint = over < 0.03 + 0.03 * (rag - 0.4);
  if (n[1] > 0.6) return joint ? of(F.crag, 0.22) : of(run, brushed(0.88 - 0.1 * (1 - Math.min(1, Math.abs(turn) * 2.2)) + 0.1 * (h - 0.5), turn * 9, out * 26, 693)); // trodden in the middle
  if (dot(n, SUN) < 0.2) return of(F.dusky, brushed(0.24, turn * 9, up * 40, 693));
  if (joint || up < 0.012 + 0.012 * rag) return of(F.crag, 0.02);
  return of(run, brushed(up > 0.066 + 0.014 * rag && rag > 0.4 ? 0.74 : 0.42 + 0.16 * (h - 0.5), turn * 9, up * 40, 699));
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
      out[i] = made === MADE.iron ? F.paint[0]! : made === MADE.door ? F.iron[0]! : F.crag[1]!;
      break;
    }
  }
}

/** Where the moss sits: turn, height, size. */
const MOSS = [[1.46, 1.75, 1.3], [1.6, 0.52, 1.5], [1.38, 2.6, 1], [2.36, 1.02, 1.5], [2.52, 2.1, 1.1], [2.62, 0.5, 1.4], [2.44, 3.3, 0.8], [1.52, 3.7, 0.9], [1.42, 5.1, 0.8], [2.7, 4.6, 0.7], [1.75, 6.1, 0.5]] as const;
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
  // moss swells out of the deepest cracks in a few uneven cushions, light on top and near black below
  for (const [turn, y, size] of MOSS) {
    const [x, row] = seen(view, [reach(y) * Math.cos(turn), y, reach(y) * Math.sin(turn)]), dark = castOn(turn, y) || Math.cos(turn) * SUN[0] + Math.sin(turn) * SUN[2] < 0.05;
    for (let k = 0; k < 5 + 3 * size; k++) {
      const h = (n: number): number => hash2(k, Math.floor(turn * 997) + n, 704), cx = x + (h(1) - 0.5) * 21 * size, r = (1.8 + 3.8 * h(2) * (1 - Math.abs(h(1) - 0.5) * 1.6)) * size ** 0.6, cy = row + 1.5 * (h(3) - 0.5);
      for (let dy = Math.floor(-r); dy <= r * 1.1 + 3 * h(4); dy++) for (let dx = -Math.ceil(r * 1.3); dx <= r * 1.3; dx++) {
        const far = Math.hypot(dx / 1.3, dy < 0 ? dy : dy * 0.7) / r + 0.5 * (hash2(Math.floor(cx) + dx, 5, 705) - 0.5);
        if (far > 1) continue;
        const t = 0.2 - 0.36 * (dy / r) + 0.3 * (hash2(Math.floor(cx) + dx, Math.floor(cy) + dy, 706) - 0.5) - (dark ? 0.2 : 0);
        put(Math.round(cx + dx), Math.round(cy + dy), of(t > 0.56 && !dark ? F.grass : F.bush, clamp01(t > 0.56 && !dark ? t - 0.2 : t)));
      }
    }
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
  grain(out, FOOT_W, [F.crag, F.dusky, F.grass, F.bush, F.slate, F.moor], { seed: 41, strength: 0.17 });
  return { bitmap, clouds, palette: footPalette(phase), stage };
}
