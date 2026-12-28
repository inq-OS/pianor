import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { Build, dot, norm, Stage, type V3 } from '../paint/stage.ts';
import { idx, set, type Block } from './carving.ts';
import { fromHer, type Sight } from './pierSculpt.ts';
import { ringAt, RINGS } from './hutRunes.ts';
import { growth, HEART, LEAF, PETAL, SLOT, type Growth } from './pierVine.ts';
import { lathe, type Flat } from './plazaBuild.ts';

/** The pan on a stem, as a chalice: where it stands, the outline of foot and stem from below (how thick, how high), the lines cut round it, the pan: how high its lowest place and its edge are, how wide it is; and what grows out of its ribs (`pierVine.ts`). */
export interface Chalice { at: V3; stem: readonly Flat[]; cuts: readonly number[]; bowl: number; rim: number; wide: number; grows: Growth }
/** The chalice's outline from the middle of its foot up to its edge. */
export function outlined({ stem, bowl, rim, wide }: Chalice): Flat[] {
  const prof: Flat[] = [[0, stem[0]![1]], stem[0]!], neck = stem.at(-1)![0];
  for (let i = 1; i < stem.length; i++) for (let k = 1; k <= 5; k++) { const [r0, y0] = stem[i - 1]!, [r1, y1] = stem[i]!, t = k / 5; prof.push([r0 + (r1 - r0) * t * t * (3 - 2 * t), y0 + (y1 - y0) * t]); }
  for (let u = 0.06; u < 1; u += 0.05) prof.push([neck + (wide - 0.12 - neck) * u, bowl + (rim - 0.35 - bowl) * u * u]);
  return [...prof, [wide - 0.1, rim - 0.35], [wide - 0.02, rim - 0.3], [wide, rim - 0.16], [wide - 0.04, rim - 0.02], [wide - 0.2, rim]];
}
/** The chalice from below: the pan's own hammered iron, the stem and the foot turned and worn smooth by the hands. While its fire burns (`lit`) the rings under its foot glow very faintly, here and there, as if the heat came down through the stem. */
export function chalice(b: Block, look: Sight, cup: Chalice, lit = false): number {
  const { w: W, h: H } = look, build = new Build(), stage = new Stage(W, H, look.view), part = ++b.parts, mid = fromHer([cup.at[0], 0, cup.at[2]]), [rx, , rz] = stage.view.right, sun = norm([-0.8 * rx, -0.1, -0.8 * rz]);
  const outline = outlined(cup), raised: number[] = [];
  lathe(build, mid, outline, () => 1, 0, 96);
  growth(build, mid, outline.slice(2, outline.findIndex(([r]) => r > cup.wide - 0.05)), { end: FIRST, under: cup.bowl, ...cup.grows });
  stage.lay(build.tris, () => false);
  for (let i = 0; i < stage.made.length; i++) {
    if (!stage.made[i]) continue;
    const x = i % W, y = Math.floor(i / W), dx = stage.at[i * 3]! - mid[0], up = stage.at[i * 3 + 1]!, dz = stage.at[i * 3 + 2]! - mid[2], r = Math.hypot(dx, dz), a = Math.atan2(dz, dx) / (2 * Math.PI) + 0.5, l = dot([stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], sun);
    if (stage.part[i]) {
      set(b, x, y, part, grownTone(stage, i, sun, noise2(x / 3, y / 3, 323) - 0.5), 1);
      raised.push(i);
      continue;
    }
    if (up < cup.stem[0]![1] + 0.02) { const { t, ring } = sole(stage, i, mid, cup.stem[0]![0]), ember = lit ? glowing(x, y, ring) : undefined; set(b, x, y, part, ember ?? t, ember === undefined ? 1 : GLOWS); continue; }
    if (up < cup.bowl) { set(b, x, y, part, turned(cup, up, l, a), 1); continue; }
    if (r > cup.wide - 0.11) { set(b, x, y, part, clamp01(0.46 + 0.42 * l + 0.22 * (fbm(a * 46, r * 9, 2, 311) - 0.5)), 1); continue; }
    const { t, rust } = iron((r * 2.93) / (cup.wide - 0.11), a, l, dx * 1.2, dz * 1.2, true);
    set(b, x, y, part, t, 1);
    if (rust && noise2(x / 1.6, y / 2.4, 315) > 0.36) b.iron[(y - b.y0) * b.w + x - b.x0] = 2;
  }
  // what stands up from the iron throws a narrow shade on it, away from the light
  const up = new Set(raised);
  for (const i of raised) for (const d of [1, W + 1]) { const at = idx(b, (i + d) % W, Math.floor((i + d) / W)); if (at >= 0 && stage.made[i + d] && !up.has(i + d)) { b.tone[at] = Math.min(b.tone[at]!, 0.1); b.iron[at] = 1; } }
  return part;
}
/** The turn round the chalice at which its first rib ends, the same for whoever looks: one blossom stands a little beside the place nearest to the platform. */
const FIRST = (-27 * Math.PI) / 180;
/** The growth is the same iron, worn a little paler where hands and rain reach it; a dark rib down each leaf. */
function grownTone(stage: Stage, i: number, sun: V3, grain: number): number {
  const made = stage.part[i]!, l = dot([stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], sun), leaf = made === LEAF, v = Math.abs(stage.uv[i * 2 + 1]!), lit = (leaf ? 0.5 : 0.42) + (leaf ? 0.4 : 0.62) * l + 0.1 * grain;
  if (made >= PETAL) return petal(made === HEART, stage.uv[i * 2]!, stage.uv[i * 2 + 1]!, l, grain);
  if (made === SLOT) return 0.02;
  if (leaf && v < 0.13) return 0.1;
  if (leaf && v > 0.84 && lit > 0.3) return 0.8;
  return lit > 0.8 ? 0.84 : lit > 0.6 ? 0.68 : lit > 0.4 ? 0.52 : lit > 0.2 ? 0.36 : 0.22;
}
/** The iron of a blossom in a few flat tones, worn paler than the pan: `t` how far out on a petal, `v` how far to its side, `l` how it takes the light. */
function petal(heart: boolean, t: number, v: number, l: number, grain: number): number {
  const lit = 0.56 + 0.5 * l + 0.16 * grain;
  if (heart) return lit > 0.6 ? 0.8 : lit > 0.42 ? 0.5 : 0.12;
  if (t < 0.3 || (Math.abs(v) < 0.09 && t < 0.72) || Math.abs(v) > 0.93) return 0.06;
  return t > 0.88 && lit > 0.35 ? 0.92 : lit > 0.66 ? 0.8 : lit > 0.48 ? 0.64 : lit > 0.3 ? 0.48 : 0.32;
}
/** What the carver's block says of iron that glows by itself: its tone is one of the fire's own colours. */
export const GLOWS = 3;
/** How bright the glow is in the bed of a ring and in the hole in the middle: the darkest of the fire's colours, hardly more than a warm shade on the iron. */
const EMBERS = { bed: 0, hole: 0.1 } as const;
/** The glow at a pixel of the foot's underside, if there is any: it runs along the rings with gaps. */
const glowing = (x: number, y: number, ring?: keyof typeof EMBERS): number | undefined => (ring && noise2(x / 6, y / 3, 324) > 0.4 ? EMBERS[ring] : undefined);
/**
 * The underside of the foot, `wide` metres to its edge: flat, and cut with the rings of the hut's floor and of the stone under the water (`hutRunes.ts`), at the same
 * distances of one another, by the same hand. In their middle is a small round hole. What they mean is not decided.
 */
function sole(stage: Stage, i: number, mid: V3, wide: number): { t: number; ring?: keyof typeof EMBERS } {
  const size = RINGS.at(-1)! / (0.88 * wide), away = (j: number): V3 => { const x = (stage.at[j * 3]! - mid[0]) * size, z = (stage.at[j * 3 + 2]! - mid[2]) * size; return [Math.hypot(x, z), Math.atan2(z, x), 0]; }, [r, turn] = away(i);
  if (r < 0.085) return { t: 0.02, ring: 'hole' };
  // a cut is a line one pixel thin: it runs where the ring lies between this pixel and the next
  const cut = (j: number): boolean => { const near = [j + 1, j + stage.w].filter((k) => stage.made[k]).map((k) => away(k)[0]), [own] = away(j); return RINGS.some((_, k) => { const ring = ringAt(k, turn); return near.some((o) => (own - ring) * (o - ring) <= 0); }); };
  if (cut(i)) return { t: 0.04, ring: 'bed' };
  if (cut(i - stage.w)) return { t: 0.6 };
  return { t: 0.36 + 0.12 * (fbm(r * 5 * Math.cos(turn), r * 5 * Math.sin(turn), 2, 321) - 0.5) };
}
/** The iron of foot and stem in a few flat tones round the bar, the cut lines, and the dark right under the pan. */
function turned({ cuts, bowl }: Chalice, up: number, l: number, a: number): number {
  if (cuts.some((y) => Math.abs(up - y) < 0.022)) return 0.05;
  const t = 0.4 + 0.52 * l + 0.14 * (fbm(a * 9, up * 3, 2, 322) - 0.5) - 0.28 * clamp01((up - bowl + 0.4) / 0.4);
  return t > 0.72 ? 0.86 : t > 0.54 ? 0.62 : t > 0.36 ? 0.46 : t > 0.16 ? 0.3 : 0.16;
}
/** The pan's iron at a place on its underside: `r` from its middle, `a` the part of a turn, `l` how it takes the light; `whole`: cast in one piece, with no plates, so no seams. */
function iron(r: number, a: number, l: number, dx: number, dz: number, whole = false): { t: number; rust: boolean } {
  const PLATES = 14, row = r < 0.42 ? 0 : r < 1.62 ? 1 : 2, many = row === 1 ? PLATES / 2 : PLATES, turn = a * many + (row === 1 ? 0.3 : 0), plate = Math.floor(turn), f = turn - plate, arc = whole ? 9 : Math.min(f, 1 - f) * ((2 * Math.PI * r) / many);
  const dent = 0.62 * (fbm(a * 34 + 0.7 * r, r * 2.3, 2, 312) - 0.5) + 0.5 * (fbm(dx * 6, dz * 6, 2, 319) - 0.5), ring = whole ? 9 : Math.min(Math.abs(r - 1.62), Math.abs(r - 0.42));
  let t = 0.36 + 0.34 * l + 0.2 * (hash2(plate, row, 313) - 0.5) + 0.42 * dent;
  t = [0.62, 0.48, 0.34, 0.2].reduce((flat, from, k) => (t > from && flat === 0.16 ? [0.7, 0.54, 0.4, 0.27][k]! : flat), 0.16);
  if (row && arc < 0.022) t = 0.04; else if (row && arc < 0.05) t += 0.12;
  if (ring < 0.03) t = 0.04; else if (!whole && r > 1.62 && r < 1.7) t += 0.14;
  // rivets on both sides of the rings and round the rim
  for (const [at, count] of whole ? ([[2.76, 42]] as const) : ([[1.78, 28], [2.76, 42], [0.56, 9]] as const)) {
    const q = a * count, k = Math.round(q), u = ((q - k) * 2 * Math.PI * r) / count, v = r - at, d = Math.hypot(u, v);
    // one here and there is lost, its hole black
    if (hash2(k, count, 320) > 0.88) { if (d < 0.05) t = 0.02; continue; }
    if (d < 0.058) return { t: v * 0.6 + u < 0 ? 0.92 : 0.5, rust: false };
    if (d < 0.095) t = 0.06;
  }
  // rust weeps from the rivets down toward the middle and dries out, and sits along the seams where the rain stands
  const weeps = ([at, count, reach]: readonly [number, number, number]): boolean => { const q = a * count, k = Math.round(q), wide = Math.abs(((q - k) * 2 * Math.PI * r) / count), long = reach * (0.3 + 0.7 * hash2(k, count, 314)); return r < at && r > at - long && hash2(k, count, 316) > 0.45 && wide < 0.07 * (1 - (at - r) / long) + 0.015; };
  const seam = Math.min(row ? arc : 9, ring) < 0.05 + 0.13 * noise2(dx * 4, dz * 4, 317) && noise2(dx * 1.7, dz * 1.7, 318) > 0.6;
  return { t: clamp01(t), rust: seam || (!whole && weeps([1.76, 28, 0.9])) || weeps([2.7, 42, 0.8]) };
}
