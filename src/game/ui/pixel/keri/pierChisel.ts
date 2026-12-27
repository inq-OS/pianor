import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import type { FacePlane } from './pierBelowHer.ts';
import { along, idx, type Block, type Point } from './carving.ts';

/**
 * What tells carved stone from a grey person, seen from close by: flat facets the mason left, the strokes of the tooth
 * chisel, the rock's own veins that run through skin, hair and cloth alike, and a few chips. The
 * shapes stay as they were cut; only their surface is the tool's.
 */

/** One flat cut of the chisel: which one a place lies in, a number of its own from 0 to 1, and how near its edge is, in pixels. */
interface Cut { key: number; own: number; edge: number }
/** The cuts lie over her like scales of unlike size, `wide` by `high` pixels, a little aslant. */
function cutAt(x: number, y: number, wide: number, high: number, seed: number): Cut {
  const u = (x + 0.3 * y) / wide, v = (y - 0.2 * x) / high, cu = Math.floor(u), cv = Math.floor(v);
  let best = 9, next = 9, own = 0, key = 0;
  for (let j = cv - 1; j <= cv + 1; j++) for (let i = cu - 1; i <= cu + 1; i++) {
    const a = Math.abs(u - i - 0.5 - 0.75 * (hash2(i, j, seed) - 0.5)), c = Math.abs(v - j - 0.5 - 0.75 * (hash2(i, j, seed + 1) - 0.5)), d = 0.5 * Math.max(a, c) + 0.5 * Math.hypot(a, c);
    if (d < best) { next = best; best = d; own = hash2(i, j, seed + 2); key = (j + 200) * 1000 + i + 200; } else if (d < next) next = d;
  }
  return { key, own, edge: (next - best) * wide };
}
/** The chisel's strokes inside one cut run side by side, each cut its own way: dark in the bed, pale on the ridge between two. Some cuts have none. */
function stroke(x: number, y: number, { own }: Cut, often: number, seed: number): number {
  if (hash2(Math.floor(own * 997), 1, seed) > often) return 0;
  const lean = -1.45 + 1.5 * hash2(Math.floor(own * 997), 3, seed), apart = 3.2 + 1.8 * own, v = y * Math.cos(lean) - x * Math.sin(lean), u = x * Math.cos(lean) + y * Math.sin(lean), row = Math.floor(v / apart), f = v / apart - row;
  if (hash2(row, Math.floor(u / 8 + 5 * hash2(row, 2, seed)), seed + 1) < 0.22) return 0;
  return f < 0.3 ? -1 : f < 0.58 ? 0.7 : 0;
}

/** Finer strokes for the small cuts: two pixels apart, in short runs, each cut its own way. */
function fine(x: number, y: number, key: number): number {
  const lean = -1.25 + 0.9 * hash2(key, 2, 443), v = y * Math.cos(lean) - x * Math.sin(lean), u = x * Math.cos(lean) + y * Math.sin(lean), row = Math.floor(v / 2.6);
  return hash2(row, Math.floor(u / 5 + 5 * hash2(row, 3, 443)), 444) < 0.3 ? 0 : v / 2.6 - row < 0.42 ? -1 : 0.5;
}

/** What is told place by place for one view of her: veins, chips, the row above which her skin is her hands (strokes across them read as the lines of a palm), and the box in which the deep shade under her chin lies. */
export interface Marks { veins: readonly (readonly Point[])[]; chips: readonly (readonly [number, number, number, number])[]; hands: number; chin: readonly [number, number, number, number] }
/** The veins of the rock: places a line runs through, whatever lies there. None crosses her face, throat or hands: there it reads as a scar or a necklace. */
const VEINS: readonly (readonly Point[])[] = [
  [[212, 372], [250, 394], [284, 414], [304, 440], [340, 456], [376, 452], [404, 466]],
  [[262, 556], [300, 572], [338, 570], [372, 590], [418, 600]],
  [[228, 300], [246, 290], [262, 294], [276, 284]],
];
/** Chips: a middle, half as wide, half as high. */
const CHIPS: readonly (readonly [number, number, number, number])[] = [[236, 318, 4, 2.6], [421, 356, 3.4, 2.6], [297, 418, 3.4, 4], [377, 470, 3.6, 3.4], [318, 506, 3.6, 2.8], [289, 560, 2.4, 4.6], [356, 548, 2.4, 3.4], [277, 474, 2.6, 5]];

/** Her face is no place for chance: its planes lie where a sculptor cuts them, each given by its middle. */
interface Face { part: number; planes: readonly FacePlane[] }
function planeOf(x: number, y: number, planes: readonly FacePlane[]): Cut {
  let best = 99, next = 99, key = 0;
  for (const [k, { at }] of planes.entries()) { const d = Math.hypot(x + 0.5 - at[0], y + 0.5 - at[1]); if (d < best) { next = best; best = d; key = k; } else if (d < next) next = d; }
  return { key, own: hash2(key, 1, 441), edge: next - best };
}

/** The marks of the view from the platform. */
const FROM_BELOW: Marks = { veins: VEINS, chips: CHIPS, hands: 262, chin: [284, 316, 372, 396] };
/** Which parts are skin and which are cloth; everything else of hers is small (hair, flowers, rope) and only takes the tool's strokes. `polished`: a part that keeps the shapes it was laid in. */
interface Parts { skin: ReadonlySet<number>; cloth: ReadonlySet<number>; face: Face; polished?: number }

/** A polished face keeps its shapes; only the fine comb of the last tool is left on it, one way in each cut, clear of the shades that draw eye, nose and mouth. */
function combed(b: Block, was: Float32Array, polished: number): void {
  for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) { const i = y * b.w + x; if (b.part[i] === polished && [i, i - 1, i + 1, i - b.w, i + b.w].every((j) => b.part[j] === polished && Math.abs(was[j]! - was[i]!) < 0.08) && was[i]! > 0.45) { const cut = cutAt(x, y, 13, 16, 431); b.tone[i] = clamp01(was[i]! + 0.05 * (cut.own - 0.5) + (cut.own > 0.35 ? 0.045 * fine(x, y, cut.key) : 0)); } }
}

/** Cuts skin and cloth into planes: all of a plane takes the light alike, a little harder than the round form did. */
function planed(b: Block, was: Float32Array, { skin, cloth, face, polished }: Parts, size: number, { hands, chin }: Marks): void {
  // seen from afar the planes are smaller and only their light is left: no room for the tool's strokes
  const near = size > 0.8 ? 1 : 0;
  const cuts = new Array<Cut | undefined>(was.length), sums = new Map<number, [number, number]>(), whose = (i: number): number => b.part[i]! * 1e6 + cuts[i]!.key;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x, part = b.part[i]!, t = was[i]!;
    // iron is not carved, and what is cut deep stays as it is
    if (!part || part === polished || b.iron[i] || t < 0.32) continue;
    cuts[i] = part === face.part ? planeOf(x + b.x0, y + b.y0, face.planes) : skin.has(part) ? cutAt(x, y, 10 * size, 12 * size, 411) : cutAt(x, y, 9 * size, 40 * size, 415);
    const sum = sums.get(whose(i)) ?? [0, 0];
    sum[0] += t; sum[1]++;
    sums.set(whose(i), sum);
  }
  for (const [i, cut] of cuts.entries()) if (cut) {
    const x = i % b.w, y = Math.floor(i / b.w), part = b.part[i]!, t = was[i]!, [sum, n] = sums.get(whose(i))!, mean = sum / n, plane = (lift: number, round = 0.12): number => { const flat = 0.68 + 1.22 * (mean - 0.68) + lift; return flat + (t - flat) * (Math.abs(t - mean) > 0.17 ? 0.8 : round); };
    let tone = t + near * 0.08 * stroke(x, y, cut, 0.6, 405);
    if (part === face.part) {
      // no cut of her face is one plain tone: it keeps some of the round form's shading, falls off toward its lower edge, and the tool shows on it, finely round nose and mouth
      const { at, lift, rough } = face.planes[cut.key]!, fall = Math.max(-1, Math.min(1, ((x + b.x0 - at[0]) * 0.5 + (y + b.y0 - at[1])) / (9 * size)));
      tone = plane(lift, 0.25) - 0.07 * fall + near * (rough ? 0.075 * stroke(x, y, cut, 1, 401) : 0.05 * fine(x, y, cut.key)) + (cut.edge < 1 && fall < 0 ? 0.06 * near : 0);
    }
    else if (skin.has(part)) tone = plane(0.09 * (cut.own - 0.5)) + (y > hands ? near * 0.09 * stroke(x, y, cut, 0.35, 401) : 0);
    else if (cloth.has(part)) {
      // where two planes of the cloth meet there is a ridge, and the sharp edge beside a deep fold catches the light
      const ridge = cut.edge < 1 ? (cut.own > 0.45 ? 0.12 : -0.1) : 0, arris = x > 0 && was[i - 1]! < 0.2 && b.part[i - 1] === part ? 0.2 : 0;
      tone = plane(0.12 * (cut.own - 0.5)) + ridge + arris + near * 0.09 * stroke(x, y, cut, 0.36, 405);
    }
    b.tone[i] = clamp01(tone);
  }
  // the deep shade under her chin and beside her cheek is cut too: no patch there is one plain tone
  if (near) for (let y = chin[1]; y < chin[3]; y++) for (let x = chin[0]; x < chin[2]; x++) { const i = y * b.w + x, t = b.tone[i]!; if (b.part[i] && [i, i - 2, i + 2, i - 2 * b.w, i + 2 * b.w].every((j) => b.part[j] === b.part[i] && b.tone[j]! > 0.16 && b.tone[j]! < 0.4)) b.tone[i] = t + 0.13 * fine(x, y, 77) + 0.02; }
}
function veined(b: Block, was: Float32Array, veins: Marks['veins']): void {
  for (const [n, line] of veins.entries()) for (let t = 0; t <= 1; t += 0.0012) {
    const [lx, ly] = along(line, t) as [number, number], x = Math.floor(lx), y = Math.floor(ly + 5 * (noise2(lx / 9, n, 421) - 0.5) + 2 * (noise2(lx / 2.5, n, 422) - 0.5)), open = noise2(lx / 12, n * 7, 423);
    if (open < 0.36) continue;
    const i = idx(b, x, y), under = idx(b, x, y + 1);
    if (i < 0 || !b.part[i] || b.iron[i]) continue;
    b.tone[i] = Math.min(b.tone[i]!, open > 0.62 ? 0.34 : was[i]! - 0.16);
    if (under >= 0 && b.part[under] && !b.iron[under] && was[under]! > 0.3) b.tone[under] = clamp01(was[under]! + 0.12);
  }
}
function chipped(b: Block, chips: Marks['chips']): void {
  for (const [n, [cx, cy, rx, ry]] of chips.entries()) for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, i = idx(b, x, y);
    if (i < 0 || !b.part[i] || b.iron[i] || Math.hypot(dx, dy) > 0.75 + 0.5 * noise2(x / 2, y / 2, 430 + n)) continue;
    // a hollow: its upper left side turns from the light, its lower right side meets it
    b.tone[i] = dx * 0.6 + dy < -0.35 ? 0.3 : dx * 0.6 + dy < 0.2 ? 0.56 : 0.95;
  }}

/** Works her over with the chisel. `size`: how large she stands in the picture against the close-up from the platform; far off only the planes are left. */
export function chiselled(b: Block, parts: Parts, size = 1, marks = FROM_BELOW): void {
  const was = b.tone.slice();
  planed(b, was, parts, size, marks);
  if (parts.polished && size > 0.8) combed(b, was, parts.polished);
  if (size < 0.8) return;
  veined(b, was, marks.veins);
  chipped(b, marks.chips);
}
