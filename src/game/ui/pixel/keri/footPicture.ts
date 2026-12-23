import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { blit, type Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, rayOf, seen, Stage, type V3, type View } from '../paint/stage.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { anchorTone, layArch } from './footArch.ts';
import { doorTone, dressedTone } from './footDoors.ts';
import { brushed, F, of, R, SHARED } from './footInks.ts';
import { buildFoot, DOOR, DOORWAY, FOOT_H, FOOT_W, footView, jambWide, LINTEL, MADE, reach, saltOf, type Side, SMALL, SUN } from './footSet.ts';
import { layTower, paneTone, towerTone } from './footTower.ts';
import { rimTone, sheetTurn, underTone, wallTone } from './footWall.ts';

/**
 * At the lighthouse's iron doors (`docs/keri.md`, section 5): the student stands at the tower's foot, where its wall covers
 * the screen from side to side, and looks up it. One picture more than three and a half screens tall; the game shows the lowest screen first.
 */

export const footPalette = (phase: SkyPhase): readonly number[] => SHARED.at(phase);
export const footRuns = (): typeof F => F;

/** The row at the viewer's eye height, where the sea would lie if the wall did not hide it. */
export const FOOT_HORIZON = 1129;

/** The clouds behind the tower, each its own (art-direction rule 13), their heads to the left: the wind's way. */
const CLOUDS: Readonly<Record<Side, readonly { at: readonly [number, number]; spec: CurlSpec }[]>> = { doors: [
  { at: [-26, 206], spec: { length: 170, girth: 40, belly: 0.72, neck: 0.8, taper: 1.4, bend: 9, wave: 1.1, phase: 0.2, rise: 14, head: { size: 30, turns: 0.55 } } },
  { at: [452, 300], spec: { length: 170, girth: 19, belly: 0.42, neck: 0.4, taper: 1.2, bend: 9, wave: 0.8, phase: 2.1 } },
  { at: [430, 96], spec: { length: 150, girth: 9, belly: 0.6, neck: 0.5, taper: 1.2, bend: 4, wave: 1, phase: 0.4 } },
  { at: [-30, 572], spec: { length: 120, girth: 10, belly: 0.55, neck: 0.5, taper: 1.2, bend: 3, wave: 1, phase: 1.1 } },
], arch: [
  { at: [470, 322], spec: { length: 260, girth: 32, belly: 0.5, neck: 0.4, taper: 1.2, bend: 9, wave: 1, phase: 1.3 } },
  { at: [18, 236], spec: { length: 150, girth: 15, belly: 0.5, neck: 0.4, taper: 1.2, bend: 6, wave: 0.9, phase: 0.7 } },
  { at: [70, 70], spec: { length: 128, girth: 8, belly: 0.6, neck: 0.5, taper: 1.2, bend: 3, wave: 1, phase: 2.6 } },
  { at: [-34, 470], spec: { length: 104, girth: 13, belly: 0.45, neck: 0.5, taper: 1.2, bend: 4, wave: 1, phase: 3.2 } },
] };
const cloudsOf = (side: Side): { x: number; y: number; bitmap: Bitmap }[] => CLOUDS[side].map(({ at, spec }) => ({ x: at[0], y: at[1], bitmap: tintedCloud(spec, true, R.cloud) }));

/** Whether something stands between a place on the wall and the sun: the doorway's stones. */
function castOn(turn: number, y: number): boolean {
  const r = reach(y), p: V3 = [r * Math.cos(turn), y, r * Math.sin(turn)];
  if (Math.abs(turn - DOOR) > 0.35 || y > 3) return false;
  for (let t = 0.02; t < 0.9; t += 0.02) {
    const x = p[0] + SUN[0] * t, up = y + SUN[1] * t, z = p[2] + SUN[2] * t, out = Math.hypot(x, z) - reach(0) - 0.08, u = (Math.atan2(z, x) - DOOR) / DOORWAY.half, v = up / SMALL;
    if (out < 0.46 * SMALL && ((Math.abs(u) < 1.36 && v < 4.42) || (Math.abs(u) < 1.52 && v >= 4.42 && v < 5.45) || (Math.abs(u) < 0.44 && v >= 5.45 && v < 5.78))) return true;
  }
  return false;
}

/**
 * The ground: grass at the wall's foot, then the worn way round the tower, a pale calm band of trodden earth with a few flat
 * stones sunk in it (`projects/painter/artists-notes/paths.md`), then grass again. It is the lightest, quietest plane, for people walk on it.
 */
const WAY = { from: 8.95, to: 11.1 } as const;
function groundTone(p: V3, x: number, y: number, side: Side): number {
  const r = Math.hypot(p[0], p[2]), real = Math.atan2(p[2], p[0]), turn = real + saltOf(side), cast = side === 'doors' && Math.abs(real - DOOR) < 0.3 && castGround(p), left = 0.4 * (noise2(turn * 9, r * 2, 681) - 0.5) + (DOOR - real) * 2.6 - 0.42;
  const shade = cast || (left > 0 && r < 10.2 + 0.5 * left);
  // blades lean in over the way's edge, unevenly
  const rag = 0.5 * (noise2(turn * 13, 3, 682) - 0.5) + 0.22 * (noise2(x / 3.2, y / 9, 683) - 0.5);
  // before the arch's sill the way comes up to the wall
  const near = side === 'arch' && Math.abs(real - DOOR) < 0.13 ? 0.6 : 0, inside = Math.min(r - WAY.from + near, WAY.to - r) + rag;
  if (inside < 0) {
    const field = 0.4 * (fbm(turn * 26, r * 4, 3, 684) - 0.5) + 0.34 * (hash2(x, y >> 1, 685) - 0.5) + (inside > -0.07 ? -0.16 : 0);
    return of(shade ? F.bush : F.grass, clamp01((shade ? 0.18 : 0.34) + field));
  }
  // a sunk stone here and there: a flat worn face, its far edge light, its near one in a thin shade
  const u = (turn * 9.6) / 0.62, v = (r - WAY.from) / 0.44, k = Math.floor(u + 0.5 * (Math.floor(v) & 1)), m = Math.floor(v), h = (n: number): number => hash2(k, m * 7 + n, 686);
  const dx = (u + 0.5 * (m & 1) - k - 0.5 - 0.2 * (h(1) - 0.5)) / (0.34 + 0.12 * h(2)), dy = (v - m - 0.5) / (0.36 + 0.08 * h(3)), far = Math.abs(dx) ** 3.4 + Math.abs(dy) ** 3.4 + 0.9 * (noise2(turn * 60, r * 9, 687) - 0.5);
  const run = shade ? F.dusky : F.crag, dab = brushed(shade ? 0.36 : 0.78, turn * 26, r * 5, 688, 9, 1.7);
  if (h(4) > 0.3 && far < 1) return of(shade ? run : h(5) > 0.7 ? F.slate : F.crag, clamp01((shade ? 0.44 : h(5) > 0.7 ? 0.68 : 0.87) + 0.08 * (h(6) - 0.5) + 0.05 * (noise2(turn * 30, r * 7, 689) - 0.5)));
  if (h(4) > 0.3 && far < 1.5 && dy > 0) return of(run, shade ? 0.24 : 0.6);
  return of(!shade && noise2(turn * 12, r * 3, 690) > (side === 'doors' ? 0.6 : 0.74) ? F.moor : run, dab - (inside < 0.08 ? 0.14 : 0));
}
/** The shade the doorway and its steps throw on the ground. */
function castGround(p: V3): boolean {
  for (let t = 0.03; t < 0.5; t += 0.03) {
    const x = p[0] + SUN[0] * t, up = SUN[1] * t, z = p[2] + SUN[2] * t, turn = Math.atan2(z, x) - DOOR, out = Math.hypot(x, z) - reach(0);
    const step = Math.max(0, Math.ceil(3 - out / 0.2));
    if (Math.abs(turn) * 8.4 < 0.8 + 0.12 * (3 - step) && up < 0.088 + 0.09 * (step - 1)) return true;
  }
  return false;
}

/** The sky as one looks up into it: very deep overhead, pale low down, laid in long level strokes. */
function sky(out: Uint8Array): void {
  const run = [...F.zenith, ...F.sky.slice(1)];
  for (let y = 0; y < FOOT_H; y++) for (let x = 0; x < FOOT_W; x++) {
    const stroke = 0.75 * noise2(x / 260 + y / 70, y / 26, 691) + 0.25 * noise2(x / 90, y / 7, 690) - 0.5;
    out[y * FOOT_W + x] = of(run, clamp01(0.9 * (y / 860) ** 0.95 + 0.17 * stroke));
  }
}

/** The tone of what the stage holds at a pixel. */
function toneAt(stage: Stage, i: number, x: number, side: Side): number {
  const made = stage.made[i]!, part = stage.part[i]!, u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], sun = dot(n, SUN);
  const step = (j: number, k: number): number => (stage.made[j] === made ? Math.abs(stage.uv[j * 2 + k]! - stage.uv[i * 2 + k]!) : 0);
  switch (made) {
    case MADE.wall: return wallTone({ turn: u, y: v, wide: Math.min(0.2, Math.abs(sheetTurn(u + step(x > 320 ? i - 1 : i + 1, 0)) - sheetTurn(u)) * 8.2), tall: Math.min(0.2, step(i - FOOT_W, 1)), cast: side === 'doors' && castOn(u, v), side });
    case MADE.under: return underTone(u, v);
    case MADE.rim: return rimTone(u, v);
    case MADE.rail: return of(F.iron, sun > 0.2 ? 0.5 : 0.14);
    case MADE.iron: return towerTone(part, u, v, sun, side);
    case MADE.glass: return paneTone(u, v);
    case MADE.lamp: return of(F.iron, sun > 0.28 ? 0.62 : 0.2);
    case MADE.anchor: return anchorTone(part, u, v, sun);
    case MADE.door: return doorTone(u, v);
    case MADE.jamb: case MADE.lintel: case MADE.side: case MADE.sill: return surround(made, part, u, v, sun);
    case MADE.step: return stepTone(part, u, v, n);
    default: return R.ink;
  }
}
function surround(made: number, part: number, u: number, v: number, sun: number): number {
  if (made === MADE.sill) return of(F.crag, 0.92);
  if (made === MADE.side) return dressedTone(part, u * 3, v, 1, 0, sun < 0.3);
  const a = made === MADE.jamb ? Math.min(Math.abs(Math.abs(u) - 1), Math.abs(Math.abs(u) - jambWide((part - 110) >> 1, u < 0 ? -1 : 1))) * 1.64 : Math.min(...LINTEL.map((e) => Math.abs(u - e))) * 1.64;
  const row = (v - 0.12) / 0.86, b = made === MADE.jamb ? Math.min(row - Math.floor(row), 1 - row + Math.floor(row)) * 0.86 : Math.min(Math.abs(v - 4.42), Math.abs(v - (part === 131 ? 5.78 : 5.42 + 0.06 * (part - 130))));
  return dressedTone(part, u, v, Math.min(a, b), sun, false);
}
/** A step in two flat planes: a pale tread, trodden paler in the middle, and one dark front whose upper edge wavers. */
function stepTone(part: number, u: number, v: number, n: V3): number {
  const at = u / 0.7 + part * 0.41 + 0.06 * Math.sin(v * 3 + part), over = at - Math.floor(at), h = hash2(Math.floor(at), part, 694), rag = noise2(u * 11, part * 5, 698);
  if (n[1] > 0.6) return over < 0.018 && v > 1.1 ? of(F.crag, 0.62) : of(F.crag, brushed((Math.abs(u) < 0.4 + 0.2 * rag ? 0.95 : 0.82) + 0.06 * (h - 0.5), u * 9, v * 5, 693, 9, 1.2));
  if (dot(n, SUN) < 0.1) return of(F.dusky, 0.26);
  if (v < 0.13 + 0.1 * rag) return of(F.dusky, 0.02);
  if (v > 0.84 + 0.16 * rag) return of(F.crag, 0.9);
  return over < 0.016 ? of(F.dusky, 0.2) : of(F.crag, brushed(0.42 + 0.14 * (h - 0.5), u * 7, v * 2, 699, 9, 1.4));
}

/** A dark line where one thing stands before another, in the nearer thing's darkest tone; broken toward the sun. */
function outline(stage: Stage, out: Uint8Array): void {
  for (let y = 1; y < FOOT_H - 1; y++) for (let x = 1; x < FOOT_W - 1; x++) {
    const i = y * FOOT_W + x, made = stage.made[i]!;
    if (!made || made === MADE.rail) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const j = i + dy * FOOT_W + dx;
      if (stage.part[j] === stage.part[i] || (made === MADE.step && stage.made[j] === MADE.step) || stage.made[j] === MADE.rail || stage.far[j]! < stage.far[i]!) continue;
      // a dressed stone has its line on its shady side only
      if (made >= MADE.jamb && made <= MADE.sill && made !== MADE.step && (dy < 0 || dx > 0)) continue;
      if ((dy < 0 || dx > 0) && noise2(x / 14, y / 14, 695) < 0.46) continue;
      out[i] = made === MADE.iron ? F.paint[0]! : made === MADE.door || made === MADE.anchor ? F.iron[0]! : made >= MADE.jamb && made <= MADE.sill && made !== MADE.step ? of(F.dusky, 0.42) : F.crag[1]!;
      break;
    }
  }
}

/** Grass at the wall's foot: blades that lean together, rooted in a dark line. The wall itself is clean. */
function tufts(out: Uint8Array, view: View, side: Side): void {
  const put = (x: number, y: number, c: number): void => { if (x >= 0 && y >= 0 && x < FOOT_W && y < FOOT_H) out[y * FOOT_W + x] = c; };
  const blade = (x: number, y: number, tall: number, lean: number, tone: number, run: readonly number[]): void => {
    for (let k = 0; k <= tall; k++) put(Math.round(x + lean * (k / tall) ** 2), Math.round(y - k), of(run, clamp01(tone + 0.3 * (k / tall))));
  };
  for (let k = 0; k < 1100; k++) {
    const turn = DOOR + (hash2(k, 1, 701) - 0.5) * 1.3, off = Math.abs(turn - DOOR) * 8.6, thick = noise2((turn + saltOf(side)) * 13, 2, 702);
    // nobody has gone in by the arch for long: the grass stands before it too, but on its sill
    if (off < (side === 'doors' ? 1.22 : 1.04) || thick < 0.36) continue;
    const r = reach(0) + 0.04 + 0.28 * hash2(k, 3, 701) ** 2, [x, y] = seen(view, [r * Math.cos(turn), 0, r * Math.sin(turn)]);
    const shade = (side === 'doors' && castOn(turn, 0.1)) || Math.cos(turn) * SUN[0] + Math.sin(turn) * SUN[2] < 0.1;
    blade(x, y + 1, (4 + 17 * hash2(k, 4, 701) ** 2) * (0.5 + thick), 7 * (hash2(k, 5, 701) - 0.62), shade ? 0.12 : 0.08 + 0.36 * hash2(k, 6, 701), shade ? F.bush : F.grass);
  }
}

/**
 * What stands right before the viewer, cut by the picture's lower corners (`docs/keri.md`: the dog rose and the yellow
 * flowers grow thick round the lighthouse): dark flat shapes that push the tower back. The middle stays free to walk.
 */
function nearPlants(out: Uint8Array, side: Side): void {
  const put = (x: number, y: number, c: number): void => { const i = Math.round(x), j = Math.round(y); if (i >= 0 && j >= 0 && i < FOOT_W && j < FOOT_H) out[j * FOOT_W + i] = c; };
  /** A pointed leaf from its stalk's end, folded along its rib: one half takes a little light. */
  const leaf = (x: number, y: number, way: number, long: number, tone: number): void => {
    const c = Math.cos(way), s = Math.sin(way);
    for (let a = 0; a <= long; a += 0.5) { const half = long * 0.31 * Math.sin(Math.PI * (a / long) ** 0.8); for (let b = -half; b <= half; b += 0.5) put(x + a * c - b * s, y + a * s + b * c, of(F.bush, tone + (Math.abs(b) > half - 0.6 ? -0.2 : b * c < -0.4 ? 0.2 : 0))); }
  };
  // the dog rose, low in the left corner: arching canes with leaves in threes, darkest inside
  // on the arch's side only a few, for the anchor stands there
  for (let k = 0; k < (side === 'doors' ? 20 : 9); k++) {
    const h = (n: number): number => hash2(k, n, 711), root = -26 + (side === 'doors' ? 74 : 30) * h(1), long = (side === 'doors' ? 46 : 26) + 58 * h(2) * (side === 'doors' ? 1 : 0.5), lean = 0.15 + 0.75 * h(3), tone = 0.02 + 0.26 * (k / 20) * h(4);
    for (let t = 0; t < 1; t += 0.012) {
      const x = root + lean * long * t ** 1.5, y = FOOT_H + 6 - long * (t - 0.34 * lean * t * t);
      put(x, y, of(F.bush, tone)); put(x + 1, y, of(F.bush, 0));
      if (Math.floor(t / 0.012) % 13 === 5) for (const d of [-1, 0, 1]) leaf(x, y, -Math.PI / 2 + lean * 0.8 + d * (0.9 + 0.3 * h(5)) + 0.5 * (hash2(k, Math.floor(t * 90), 712) - 0.5), 12 + 8 * hash2(k, Math.floor(t * 90), 713), tone + 0.14 * (hash2(k, Math.floor(t * 90), 714) - 0.4));
    }
  }
  // the yellow flowers, tall in the right corner: thin stalks, small heads in loose bunches
  for (let k = 0; k < 17; k++) {
    const h = (n: number): number => hash2(k, n, 721), root = 566 + 86 * h(1), long = 44 + 72 * h(2) * (0.45 + 0.55 * clamp01((root - 560) / 60)), lean = 16 * (h(3) - 0.6);
    for (let t = 0; t < 1; t += 0.006) { const x = root + lean * t * t, y = FOOT_H - long * t; put(x, y, of(F.bush, 0.12 + 0.3 * t)); if (t < 0.6) put(x + 1, y, of(F.bush, 0.04)); }
    for (let n = 0; n < 3; n++) leaf(root + lean * 0.05 * n, FOOT_H - long * (0.12 + 0.17 * n), n % 2 ? -0.5 : Math.PI + 0.5, 13 - 2 * n, 0.08 + 0.1 * h(6));
    for (let n = 0; n < 15; n++) {
      const a = hash2(k, n, 722), t = 0.7 + 0.32 * hash2(k, n, 723), x = root + lean * t * t + (a - 0.5) * 17 * (1.25 - t), y = FOOT_H - long * t + 2 * (a - 0.5);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]] as const) if (dx + dy < 2 || a > 0.4) put(x + dx, y + dy, dx + dy > 0 ? of(F.moor, 0.62) : F.bloom[1]!);
    }
  }
}

export interface FootPicture { bitmap: Bitmap; clouds: { x: number; y: number; bitmap: Bitmap }[]; palette: readonly number[]; stage: Stage }

/** Turns a picture over, left to right. */
function turnedOver(from: Bitmap): Bitmap {
  const pixels = new Uint8Array(from.pixels.length);
  for (let y = 0; y < from.height; y++) for (let x = 0; x < from.width; x++) pixels[y * from.width + x] = from.pixels[(y + 1) * from.width - 1 - x]!;
  return { ...from, pixels };
}

/** The picture of one side of the foot. The arch's `stage` is as it was painted, before the picture was turned over. */
export function paintFoot(phase: SkyPhase, side: Side = 'doors'): FootPicture {
  const view = footView(), stage = new Stage(FOOT_W, FOOT_H, view), out = new Uint8Array(FOOT_W * FOOT_H), bitmap: Bitmap = { width: FOOT_W, height: FOOT_H, pixels: out }, over = side === 'arch';
  const set = buildFoot(side);
  if (over) layArch(set);
  layTower(set);
  stage.lay(set.tris);
  sky(out);
  const clouds = cloudsOf(side);
  // the clouds are told as they stand in the finished picture: the wind blows one way
  for (const c of clouds) if (over) blit(bitmap, turnedOver(c.bitmap), FOOT_W - c.x - c.bitmap.width, c.y); else blit(bitmap, c.bitmap, c.x, c.y);
  for (let y = 0; y < FOOT_H; y++) for (let x = 0; x < FOOT_W; x++) {
    const i = y * FOOT_W + x;
    const d = rayOf(view, x, y), t = d[1] < 0 ? -view.eye[1] / d[1] : Infinity;
    if (t < stage.far[i]! - 0.01 && t < 1e3) { stage.made[i] = MADE.none; stage.part[i] = 999; stage.far[i] = t; out[i] = groundTone(add(view.eye, mul(d, t)), x, y, side); }
    else if (stage.made[i]) out[i] = toneAt(stage, i, x, side);
  }
  outline(stage, out);
  tufts(out, view, side);
  nearPlants(out, side);
  grain(out, FOOT_W, [F.crag, F.dusky, F.grass, F.bush, F.slate, F.moor], { seed: 41, strength: 0.18 });
  return { bitmap: over ? turnedOver(bitmap) : bitmap, clouds, palette: footPalette(phase), stage };
}
