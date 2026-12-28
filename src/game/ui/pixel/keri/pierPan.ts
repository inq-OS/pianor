import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { Build, dot, norm, Stage, type V3 } from '../paint/stage.ts';
import { set, type Block } from './carving.ts';
import { BOWL, bowlAt } from './pierBelowHer.ts';
import { fromHer, type Look } from './pierSculpt.ts';
import { lathe, type Flat } from './plazaBuild.ts';

/** A pan's shape: how high its underside is at `r` metres from its middle, and how far its edge lies under that of the look up from the platform. */
export interface Dish { at: (r: number) => number; lower: number }
/** The pan from below: hammered iron in plates round a boss, two rings of rivets, rust that ran down to its lowest place. */
export function pan(b: Block, look: Look, { at, lower }: Dish = { at: bowlAt, lower: 0 }): void {
  const { w: W, h: H } = look, build = new Build(), stage = new Stage(W, H, look.view), part = ++b.parts, prof: Flat[] = [[0, at(0)]], mid = fromHer([BOWL.x, 0, BOWL.z]);
  for (let r = 0.2; r < 2.93; r += 0.13) prof.push([r, at(r)]);
  for (const [r, y] of [[2.95, 15.5], [3.06, 15.55], [3.1, 15.7], [3.06, 15.84], [2.9, 15.86]] as const) prof.push([r, y - lower]);
  lathe(build, mid, prof, () => 1, 1, 96);
  stage.lay(build.tris, () => false);
  // the light: a little from the upper left, and the sea's own light from below
  const right = stage.view.right, sun = norm([-0.8 * right[0] + 0.1 * right[2], -0.25, -0.8 * right[2] - 0.1 * right[0]]);
  for (let i = 0; i < stage.made.length; i++) {
    if (!stage.made[i]) continue;
    const x = i % W, y = Math.floor(i / W), dx = stage.at[i * 3]! - mid[0], dz = stage.at[i * 3 + 2]! - mid[2], r = Math.hypot(dx, dz), a = Math.atan2(dz, dx) / (2 * Math.PI) + 0.5;
    const n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], l = Math.max(dot(n, sun), -dot(n, sun) * 0);
    if (r > 2.93) { set(b, x, y, part, clamp01(0.42 + 0.5 * l + 0.22 * (fbm(a * 46, r * 9, 2, 311) - 0.5)), 1); continue; }
    const { t, rust } = iron(r, a, l, dx, dz);
    set(b, x, y, part, t, 1);
    if (rust && noise2(x / 1.6, y / 2.4, 315) > 0.24) b.iron[(y - b.y0) * b.w + x - b.x0] = 2;
  }
}
/** The pan's iron at a place on its underside: `r` from its middle, `a` the part of a turn, `l` how it takes the light. */
function iron(r: number, a: number, l: number, dx: number, dz: number): { t: number; rust: boolean } {
  const PLATES = 14, row = r < 0.42 ? 0 : r < 1.62 ? 1 : 2, many = row === 1 ? PLATES / 2 : PLATES, turn = a * many + (row === 1 ? 0.3 : 0), plate = Math.floor(turn), f = turn - plate, arc = Math.min(f, 1 - f) * ((2 * Math.PI * r) / many);
  const dent = 0.62 * (fbm(a * 34 + 0.7 * r, r * 2.3, 2, 312) - 0.5) + 0.5 * (fbm(dx * 6, dz * 6, 2, 319) - 0.5), ring = Math.min(Math.abs(r - 1.62), Math.abs(r - 0.42));
  let t = 0.36 + 0.34 * l + 0.2 * (hash2(plate, row, 313) - 0.5) + 0.42 * dent;
  t = [0.62, 0.48, 0.34, 0.2].reduce((flat, from, k) => (t > from && flat === 0.16 ? [0.7, 0.54, 0.4, 0.27][k]! : flat), 0.16);
  if (row && arc < 0.022) t = 0.04; else if (row && arc < 0.05) t += 0.12;
  if (ring < 0.03) t = 0.04; else if (r > 1.62 && r < 1.7) t += 0.14;
  // rivets on both sides of the rings and round the rim
  for (const [at, count] of [[1.78, 28], [2.76, 42], [0.56, 9]] as const) {
    const q = a * count, k = Math.round(q), u = ((q - k) * 2 * Math.PI * r) / count, v = r - at, d = Math.hypot(u, v);
    // one here and there is lost, its hole black
    if (hash2(k, count, 320) > 0.88) { if (d < 0.05) t = 0.02; continue; }
    if (d < 0.058) return { t: v * 0.6 + u < 0 ? 0.92 : 0.5, rust: false };
    if (d < 0.095) t = 0.06;
  }
  // rust weeps from the rivets down toward the middle and dries out, and sits along the seams where the rain stands
  const weeps = ([at, count, reach]: readonly [number, number, number]): boolean => { const q = a * count, k = Math.round(q), wide = Math.abs(((q - k) * 2 * Math.PI * r) / count), long = reach * (0.3 + 0.7 * hash2(k, count, 314)); return r < at && r > at - long && hash2(k, count, 316) > 0.45 && wide < 0.07 * (1 - (at - r) / long) + 0.015; };
  const seam = Math.min(row ? arc : 9, ring) < 0.05 + 0.13 * noise2(dx * 4, dz * 4, 317) && noise2(dx * 1.7, dz * 1.7, 318) > 0.6;
  return { t: clamp01(t), rust: seam || weeps([1.76, 28, 0.9]) || weeps([2.7, 42, 0.8]) };
}
