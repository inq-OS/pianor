import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { along, idx, type Block, type Point } from './carving.ts';

/**
 * What tells carved stone from a grey person, seen from close by: flat facets the mason left, the strokes of the tooth
 * chisel, the rock's own veins that run through skin, hair and cloth alike, and a few chips. All of it faint: the shapes
 * stay as they were cut.
 */

/** Where the tone of a place lies in its facet: each facet is one flat cut, a little off its neighbours. */
function facet(x: number, y: number, size: number, seed: number): number {
  const u = (x + 0.35 * y) / size, v = (y - 0.25 * x) / (size * 1.35), cu = Math.floor(u), cv = Math.floor(v);
  let best = 9, id = 0;
  for (let j = cv - 1; j <= cv + 1; j++) for (let i = cu - 1; i <= cu + 1; i++) {
    const d = Math.hypot(u - i - 0.5 - 0.7 * (hash2(i, j, seed) - 0.5), v - j - 0.5 - 0.7 * (hash2(i, j, seed + 1) - 0.5));
    if (d < best) { best = d; id = hash2(i, j, seed + 2); }
  }
  return id - 0.5;
}
/** A chisel's stroke: short, all a little aslant, in patches; dark in its bed and pale on the lip under it. */
function stroke(x: number, y: number, lean: number, seed: number): number {
  const u = x * Math.cos(lean) + y * Math.sin(lean), v = y * Math.cos(lean) - x * Math.sin(lean) + 1.2 * (noise2(u / 9, 3, seed) - 0.5), row = Math.floor(v / 3.4), f = v / 3.4 - row, long = u / 8 + 9 * hash2(row, 1, seed + 1), part = Math.floor(long);
  if (long - part > 0.78 || hash2(part, row, seed + 2) < 0.45 || noise2(x / 19, y / 19, seed + 3) < 0.44) return 0;
  return f < 0.3 ? -1 : f < 0.6 ? 0.7 : 0;
}

/** The veins of the rock: places a line runs through, whatever lies there. None crosses her face, throat or hands: there it reads as a scar or a necklace. */
const VEINS: readonly (readonly Point[])[] = [
  [[212, 372], [250, 394], [284, 414], [304, 440], [340, 456], [376, 452], [404, 466]],
  [[262, 556], [300, 572], [338, 570], [372, 590], [418, 600]],
  [[228, 300], [246, 290], [262, 294], [276, 284]],
];
/** Chips: a middle, half as wide, half as high. */
const CHIPS: readonly (readonly [number, number, number, number])[] = [[236, 318, 4, 2.6], [421, 356, 3.4, 2.6], [297, 418, 3.4, 4], [377, 470, 3.6, 3.4], [318, 506, 3.6, 2.8], [289, 560, 2.4, 4.6], [356, 548, 2.4, 3.4], [277, 474, 2.6, 5]];

/** Works her over with the chisel: `skin` are the parts that are polished, where its marks are finer. */
export function chiselled(b: Block, skin: ReadonlySet<number>): void {
  const was = b.tone.slice();
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x, part = b.part[i]!, t = was[i]!;
    // iron is not carved, and what is cut deep stays a clean groove
    if (!part || b.iron[i] || t < 0.3) continue;
    const bare = skin.has(part), cut = stroke(x, y, bare ? -0.5 : 0.35, bare ? 401 : 405);
    b.tone[i] = clamp01(t + (bare ? 0.17 * facet(x, y, 8.5, 411) : 0.13 * facet(x, y, 7, 415)) + cut * (bare ? 0.055 : 0.075) + 0.06 * (fbm(x / 34, y / 50, 2, 419) - 0.5));
  }
  for (const [n, line] of VEINS.entries()) for (let t = 0; t <= 1; t += 0.0012) {
    const [lx, ly] = along(line, t) as [number, number], x = Math.floor(lx), y = Math.floor(ly + 5 * (noise2(lx / 9, n, 421) - 0.5) + 2 * (noise2(lx / 2.5, n, 422) - 0.5)), open = noise2(lx / 12, n * 7, 423);
    if (open < 0.36) continue;
    const i = idx(b, x, y), under = idx(b, x, y + 1);
    if (i < 0 || !b.part[i] || b.iron[i]) continue;
    b.tone[i] = Math.min(b.tone[i]!, open > 0.62 ? 0.34 : was[i]! - 0.16);
    if (under >= 0 && b.part[under] && !b.iron[under] && was[under]! > 0.3) b.tone[under] = clamp01(was[under]! + 0.12);
  }
  for (const [n, [cx, cy, rx, ry]] of CHIPS.entries()) for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, i = idx(b, x, y);
    if (i < 0 || !b.part[i] || b.iron[i] || Math.hypot(dx, dy) > 0.75 + 0.5 * noise2(x / 2, y / 2, 430 + n)) continue;
    // a hollow: its upper left side turns from the light, its lower right side meets it
    b.tone[i] = dx * 0.6 + dy < -0.35 ? 0.3 : dx * 0.6 + dy < 0.2 ? 0.56 : 0.95;
  }
}
