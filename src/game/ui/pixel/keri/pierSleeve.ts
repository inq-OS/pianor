import { clamp01 } from '../paint/ease.ts';
import { noise2 } from '../paint/noise.ts';
import type { V3 } from '../paint/stage.ts';
import { along, blockAt, idx, type Block } from './carving.ts';
import { limb, type Arm } from './pierHold.ts';
import { bar, carried, melt, sculpt, type Look, type Sight } from './pierSculpt.ts';

/**
 * Her sleeves: wide and long, of the same wet cloth as her robe, gathered at each wrist under the bracelet (`pierCuff.ts`), which holds
 * them there. Between bracelet and shoulder the cloth hangs down from the arm in a deep bag, its folds running from the one to the
 * other and meeting at both ends. Both arms have the same sleeve, told in her own metres, so every view shows the same one.
 */

/** Places along the sleeve from the bracelet (0) over the elbow (`BENT`) to the shoulder (1): how far the cloth hangs under the arm there, and how thick it lies round it, in metres. */
const BENT = 0.52, HANG: readonly (readonly [at: number, hang: number, thick: number])[] = [[0, 0, 0.27], [0.08, 0.14, 0.34], [0.22, 0.5, 0.35], [0.38, 0.88, 0.36], [0.55, 1.24, 0.38], [0.72, 1.5, 0.41], [0.86, 1.42, 0.46], [1, 1, 0.5]];
/** A fold of the hanging cloth: how far down it runs (0 along the arm, 1 along the hem), from where to where along the sleeve, and how deep its trough is, in metres. */
interface Swag { v: number; from: number; to: number; deep: number }
const FOLDS: readonly Swag[] = [{ v: 0.12, from: 0.42, to: 0.86, deep: 0.03 }, { v: 0.36, from: 0.03, to: 0.92, deep: 0.075 }, { v: 0.55, from: 0.3, to: 1, deep: 0.04 }, { v: 0.72, from: 0.05, to: 0.84, deep: 0.065 }, { v: 0.9, from: 0.24, to: 0.7, deep: 0.03 }];
const N = 11, LAYERS = [0, 0.25, 0.5, 0.75, 1] as const;

/** Cuts one fold into the cloth: a dark trough that opens in its middle and runs out at both ends; the cloth over it turns under into shade, the cloth below it rises into the light. */
function crease(b: Block, line: readonly (readonly number[])[], { from, to, deep }: Swag): void {
  const was = b.tone.slice(), near = new Float32Array(was.length).fill(99);
  for (let t = from; t <= to; t += 0.002) {
    const [x, y, metre] = along(line, t) as [number, number, number], [qx, qy] = along(line, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, flip = qx < x ? -1 : 1, nx = (-(qy - y) / len) * flip, ny = ((qx - x) / len) * flip, s = (t - from) / (to - from);
    const full = deep * metre * Math.min(1, 3.2 * s, 2.4 * (1 - s)) * (0.7 + 0.6 * noise2(t * 9, deep * 90, 913)), reach = 2 + 3.2 * full;
    for (let d = -reach; d <= full + reach; d += 0.5) {
      const i = idx(b, Math.floor(x + nx * d), Math.floor(y + ny * d)), off = d < 0 ? -d : Math.max(0, d - full);
      if (i < 0 || !b.part[i] || off >= near[i]!) continue;
      near[i] = off;
      const fall = 1 - off / reach;
      b.tone[i] = off === 0 && full > 0.45 ? (d > 0.62 * full && full > 1.6 ? 0.3 : 0.13) : clamp01(was[i]! + (d < 0 ? -0.24 : 0.17) * fall * Math.min(1, 0.4 + 0.4 * full));
    }
  }
}

const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Lays the sleeve of an arm over whatever the block holds there, but not over the parts in `before`; gives back the part it is, and the places it covers. */
export function sleeve(b: Block, look: Look, held: Sight, arm: Arm, before: readonly number[], lift = 0): { part: number; over: Set<number> } {
  const wrist = carried(look, held, arm.wrist), from = mix(wrist, arm.elbow, 0.2), line = (t: number): V3 => (t < BENT ? mix(from, arm.elbow, t / BENT) : mix(arm.elbow, arm.shoulder, (t - BENT) / (1 - BENT)));
  const soft = (t: number): V3 => { const w = Math.min(0.2, t, 1 - t), at = [-1, -0.5, 0, 0.5, 1].map((d) => line(t + d * w)); return [0, 1, 2].map((k) => at.reduce((sum, p) => sum + p[k]!, 0) / 5) as unknown as V3; };
  const spots = Array.from({ length: N + 1 }, (_, k) => { const t = k / N, i = Math.max(1, HANG.findIndex(([at]) => at >= t)), [t0, h0, r0] = HANG[i - 1]!, [t1, h1, r1] = HANG[i]!, q = (t - t0) / (t1 - t0); return { t, p: soft(t), hang: (h0 + (h1 - h0) * q) * arm.full, thick: (r0 + (r1 - r0) * q) * arm.full }; });
  const under = ({ p, hang }: { p: V3; hang: number }, v: number): V3 => [p[0], p[1] - hang * v, p[2]];
  const bag = melt(0.22, limb(wrist, arm), ...LAYERS.flatMap((v) => spots.slice(1).map((s, i) => bar(under(spots[i]!, v), under(s, v), spots[i]!.thick * (1 - 0.72 * v), s.thick * (1 - 0.72 * v)))));
  const own = blockAt(b.x0, b.y0, b.w, b.h), part = ++b.parts, over = new Set<number>(), at = [...spots.map((s) => look.spot(s.p)), ...spots.map((s) => look.spot(under(s, 1)))], xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), wide = 0.62 * at[0]![2];
  sculpt(own, look, bag, [Math.floor(Math.min(...xs) - wide), Math.floor(Math.min(...ys) - wide), Math.ceil(Math.max(...xs) + wide), Math.ceil(Math.max(...ys) + wide)], 1, lift, 0.012);
  for (const fold of FOLDS) crease(own, spots.map((s, k) => { const v = fold.v + 0.1 * (noise2(k * 0.7, fold.v * 31, 912) - 0.5), [x, y, metre] = look.spot(under(s, v)); return [x, y + (v - 0.35) * 0.5 * s.thick * metre, metre]; }), fold);
  own.part.forEach((hit, i) => { if (hit && !before.includes(b.part[i]!)) { b.part[i] = part; b.tone[i] = own.tone[i]!; b.iron[i] = 0; over.add(i); } });
  return { part, over };
}
