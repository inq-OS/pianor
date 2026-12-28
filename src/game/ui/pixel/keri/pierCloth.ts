import { clamp01 } from '../paint/ease.ts';
import { fbm, noise2 } from '../paint/noise.ts';
import { along, inside, off, plane, set, type Block, type Point } from './carving.ts';

/** A line of folds as the cloth's cutter needs it: walked in short steps, `deep` in its middle. */
export interface Fold { at: readonly Point[]; deep?: number }
/** How wide a hung robe's fold lies open, from its top (0) to its foot (1): a trough opens on the way down, a shallow one stays shut. */
const opens = (deep: number, where: number): number => (deep > 1.4 ? 0.35 + 1.5 * where : 0.4);
/**
 * Wet cloth hanging in folds: light from the left, so the ridge left of a groove turns away into the shade and the one right of
 * it catches the light. `shade` are the hollows and bulges under the cloth: a middle, how far each way, how much lighter. `hung`: a long robe, whose
 * troughs are narrow at the belt and open toward the hem, and whose shallow folds are no lines at all.
 */
export function cloth(b: Block, edge: readonly Point[], folds: readonly Fold[], light: number, part: number, { hem = 0, hung = false, shade = [] }: { hem?: number; hung?: boolean; shade?: readonly (readonly [number, number, number, number, number])[] } = {}): void {
  const run = folds.map(({ at, deep = 1 }) => ({ deep, line: Array.from({ length: 25 }, (_, k) => along(at, k / 24) as unknown as Point) })), xs = edge.map((p) => p[0]), ys = edge.map((p) => p[1]), [l, r] = [Math.min(...xs), Math.max(...xs)];
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(l); x <= r; x++) {
    const px = x + 0.5, py = y + 0.5;
    if (!inside(edge, px + 1.6 * (noise2(y / 7, 1, 321) - 0.5), py)) continue;
    const lip = hem ? Math.min(...edge.slice(0, hem - 1).map((q, k) => off(px, py, q, edge[k + 1]!))) : 99;
    let t = light + 0.34 * (0.5 - (px - l) / (r - l)) + 0.16 * (fbm(px / 8, py / 26, 2, 322) - 0.5) + 0.2 * (noise2(px / 1.7, py / 6, 324) - 0.5), groove = 0;
    for (const [sx, sy, rx, ry, by] of shade) t += by * clamp01(1.25 - Math.hypot((px - sx) / rx, (py - sy) / ry));
    for (const { line, deep } of run) {
      let near = 99, side = 0, where = 0;
      for (let k = 1; k < line.length; k++) { const p = line[k - 1]!, q = line[k]!, d = off(px, py, p, q); if (d < near) { near = d; side = (px - p[0]) * (q[1] - p[1]) - (py - p[1]) * (q[0] - p[0]); where = k / 24; } }
      // a shallow fold is only a turn of the light, and comes and goes; a deep one is a trough: its near wall in shade, its far wall facing the sun
      const open = deep > 1.4 ? 1 : clamp01(2.6 * noise2(line[0]![0], 6 * where, 325) - 0.5), full = deep * Math.min(1, (deep > 1.4 ? 2.4 : 6) * where, 5 * (1.04 - where)) * (deep > 1.4 ? 0.75 + 0.5 * noise2(line[0]![0], 5 * where, 326) : open), wide = hung ? opens(deep, where) : 1, reach = 4 + 3 * deep * wide;
      if (near < 1.1 * full * wide && full * wide > 0.5) groove = side < 0 && near > 0.2 * full * wide && full > 1 ? 0.31 : 0.12;
      else if (side < 0 && near < reach) t += 0.2 * Math.min(1.2, full) * (1 - near / (reach + 2)); else if (side > 0 && near < reach + 1) t -= 0.3 * Math.min(1.2, full) * (1 - near / (reach + 2));
    }
    if (lip < 4) t = light + 0.2; else if (lip < 5.4) t = light - 0.36;
    set(b, x, y, part, groove && lip > 5.4 ? groove : plane(t * 1.5 - 0.42));
  }
}
