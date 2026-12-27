import { clamp01 } from '../paint/ease.ts';
import { along, plane, set, type Block, type Bone } from './carving.ts';

/**
 * Her belt: a flat band with a thin rope along each edge, and a round buckle in the middle that is there to be read: a ring of
 * seven keys with the five dark ones between them, as on a keyboard bent into a circle, and in its boss the sign carved into
 * the stone under water, an arch over a dot. Holes bored into some of the keys are the place for a puzzle's hint.
 * AX-3 provisional: which keys are bored (`BORED`) is a stand-in until the puzzle is told.
 */

/** Lays the band along a line; `scale` is its size against the close-up's, `far` the column from which it turns away from the light. */
export function band(b: Block, line: readonly Bone[], far: number, scale = 1): void {
  const part = ++b.parts, rope = 0.5; let gone = 0, [ox, oy] = along(line, 0) as [number, number, number];
  for (let t = 0; t <= 1; t += 0.0012) {
    const [x, y, r] = along(line, t) as [number, number, number], [qx, qy] = along(line, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, nx = -(qy - y) / len, ny = (qx - x) / len, away = x > far ? 0.2 : 0;
    gone += Math.hypot(x - ox, y - oy); [ox, oy] = [x, y];
    for (let v = -1; v <= 1; v += 0.4 / r) {
      const out = Math.abs(v), round = (out - (1 + rope) / 2) / ((1 - rope) / 2) * Math.sign(v), twist = (((gone + round * 2 * scale) / (5.4 * scale)) % 1 + 1) % 1;
      // the band between the ropes lies a little deeper: shade under the upper one, light on the lower edge
      const tone = out > rope ? (twist < 0.26 ? 0.16 : plane(0.8 - 0.34 * round - away)) : v < -rope + 1.6 * scale / r ? 0.2 : v > rope - 1.4 * scale / r ? 0.9 - away : 0.6 - away;
      set(b, Math.floor(x + nx * v * r), Math.floor(y + ny * v * r), part, clamp01(tone));
    }
  }
}

/** The dark keys lie between the pale ones where a keyboard has them: none after the third and the seventh. */
const DARK_AFTER: ReadonlySet<number> = new Set([0, 1, 3, 4, 5]);
/** The keys with a hole in them, counted from the top the way a clock runs. */
const BORED: ReadonlySet<number> = new Set([0, 2, 4]);
/** How light the buckle is at a place, `dx` and `dy` pixels from its middle, for a buckle `r` pixels round; nothing outside it. */
function buckleAt(dx: number, dy: number, r: number): number | undefined {
  const d = Math.hypot(dx, dy), u = d / r, sun = d ? (-0.6 * dx - 0.75 * dy) / d : 0, px = 1 / r;
  if (u > 1) return undefined;
  // from afar: a rim, a ring of notches, a dot
  if (r < 12) return d > r - 1.4 ? clamp01(0.66 + 0.34 * sun) : d > r - 2.3 ? 0.14 : d > r - 4 ? (Math.floor((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) * 14) % 2 ? 0.4 : 0.8) : d < 1.2 ? 0.1 : 0.9;
  if (u > 0.85) return clamp01(0.64 + (u > 0.925 ? 0.34 : -0.26) * sun);
  if (u > 0.85 - px) return 0.2;
  const boss = 0.4;
  if (u < boss) {
    // the arch over a dot, cut deep, each with a lit lip under it
    const arch = (y: number): boolean => y < 0.05 * r && Math.abs(Math.hypot(dx, y - 0.05 * r) - 0.25 * r) < 0.7, dot = (y: number): boolean => Math.hypot(dx, y - 0.1 * r) < 0.075 * r;
    if ((arch(dy) || dot(dy))) return 0.12;
    if ((arch(dy - 1) || dot(dy - 1))) return 0.98;
    return clamp01(0.74 + (u > boss - 2 * px ? 0.24 * sun : 0));
  }
  if (u < boss + 1.2 * px) return 0.12;
  const turn = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * 7, key = Math.floor(turn), from = turn - Math.round(turn), side = Math.round(turn) - 1, across = Math.abs(from) * ((2 * Math.PI * d) / 7);
  if (u > 0.6 && DARK_AFTER.has(side) && across < 0.1 * r) return from < 0 && across > 0.1 * r - 1 ? 0.34 : 0.06;
  if (across < 0.6) return 0.3;
  const [hx, hy] = [Math.sin(((key + 0.5) / 7) * 2 * Math.PI) * 0.59 * r, -Math.cos(((key + 0.5) / 7) * 2 * Math.PI) * 0.59 * r], hole = Math.hypot(dx - hx, dy - hy);
  if (BORED.has(key)) { if (hole < 1.7) return 0.06; if (hole < 2.7 && dy > hy) return 0.98; }
  return clamp01(0.8 + 0.1 * sun);
}
/** The buckle seen from its side: too narrow for the holes and the sign, so only its rim, the seven keys and the boss. */
function buckleAside(dx: number, dy: number, r: number): number | undefined {
  const u = Math.hypot(dx, dy) / r, sun = u ? (-0.6 * dx - 0.75 * dy) / (u * r) : 0;
  if (u > 1) return undefined;
  if (u > 0.82) return clamp01(0.7 + 0.3 * sun);
  if (u > 0.72) return 0.14;
  if (u < 0.3) return clamp01(0.78 + 0.2 * sun);
  if (u < 0.42) return 0.12;
  const turn = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * 7;
  return Math.abs(turn - Math.round(turn)) < 0.13 ? 0.18 : clamp01(0.82 + 0.12 * sun);
}
/** Sets the buckle on the belt, `turned` as much narrower as it is seen from its side; done after the chisel, whose strokes would blur what is to be read. */
export function buckle(b: Block, cx: number, cy: number, r: number, turned = 1): void {
  const part = ++b.parts;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r * turned); x <= cx + r * turned; x++) { const tone = (turned < 0.8 ? buckleAside : buckleAt)((x + 0.5 - cx) / turned, y + 0.5 - cy, r); if (tone !== undefined) set(b, x, y, part, tone); }
}
