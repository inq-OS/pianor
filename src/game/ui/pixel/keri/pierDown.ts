import type { Bitmap } from '../bitmap.ts';
import { clamp01, smoothstep } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { dot, Stage, viewFrom, type V3 } from '../paint/stage.ts';
import { F, of, SHARED } from './pierInks.ts';
import { buildPier, MADE, oldFlight, ON_STAIR, openArch, SUN } from './pierShape.ts';
import { seaUnder } from './pierStage.ts';

/**
 * Down from the lowest dry rock of the way under the water (`pierStones.ts`): what a player sees who hops on to the rocks
 * without the diving gear. Under the water the rocks turn into a real stair, old and worn: a few feet of it show, each step
 * dimmer than the last, and then there is only the dark, with a breath of bubbles coming up out of it. Nothing over the water tells of that stair.
 */

export const DOWN_W = 640, DOWN_H = 360;
const W = DOWN_W, H = DOWN_H;
/** Over the water before the heap, looking steeply down and in toward the platform. */
export const downView = (): ReturnType<typeof viewFrom> => viewFrom([46.05, 5.6, -109.6], [46.05, 0, -104], 700, 316, 138);
/** How many metres down the last of a step can be made out: about five feet. */
export const SIGHT = 1.7;

const light = (c: number): number => 0.3 * ((c >> 16) & 255) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255), day = SHARED.at('day');
/** The water from the black of the deep to foam. */
const WATER = [...new Set([F.iron[0]!, ...F.deep, ...F.sea])].sort((a, b) => light(day[a]!) - light(day[b]!));

export function paintPierDown(): Bitmap {
  const view = downView(), stage = new Stage(W, H, view), pic = new Uint8Array(W * H);
  const stone = buildPier();
  oldFlight(stone);
  stage.lay(stone.tris, openArch);
  const sea = seaUnder(stage, -1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // worn stone has no straight edge, and the swell bends what lies under it row by row
    const dry = look(stage, x, y, 5, 7, 5), wet = !(stage.made[dry]! && height(stage, dry) > 0.02 * noise2(x / 9, 1, 860));
    pic[y * W + x] = wet ? waterAt(stage, sea, x, y) : stoneAt(stage, dry, x, y);
  }
  edges(stage, pic);
  bubbles((x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) pic[Math.round(y) * W + Math.round(x)] = of(WATER, t); });
  return { width: W, height: H, pixels: pic };
}
const height = (stage: Stage, i: number): number => stage.at[i * 3 + 1]!;
/** The pixel of the stage a place shows, pushed aside by up to `by` pixels. */
function look(stage: Stage, x: number, y: number, by: number, wide: number, high: number): number {
  const push = (n: number): number => Math.round(by * (0.7 * (noise2(x / wide, y / high, 861 + n) - 0.5) + 0.3 * (noise2((x * 3) / wide, (y * 3) / high, 863 + n) - 0.5)) * 1.6);
  return Math.max(0, Math.min(H - 1, y + push(0))) * stage.w + Math.max(0, Math.min(W - 1, x + push(1)));
}

/** How light the stone at a pixel of the stage is, before any water: planes hacked by the fall, strokes along them, cracks. */
function rockLight(stage: Stage, i: number): number {
  const made = stage.made[i]!, part = stage.part[i]!, n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], sun = dot(n, SUN), [px, py, pz] = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!];
  const top = made === MADE.hewn || made === MADE.floor, u = top ? px : px + 0.7 * pz, v = top ? pz : py, turn = 0.5 + hash2(part, 1, 865), a = u * Math.cos(turn) + v * Math.sin(turn), b = v * Math.cos(turn) - u * Math.sin(turn);
  const stroke = fbm(a * 3 + part, b * 15, 2, 866) - 0.5, bend = noise2(a * 2.6 + part, b * 2.6, 867), plane = Math.floor(2.7 * noise2(a * 1.9 + 7 * part, b * 1.9, 868) * 1.6), crack = Math.abs(bend - 0.5) < 0.012 && noise2(a * 1.3, b * 1.3 + part, 869) > 0.42;
  const base = top ? 0.72 : 0.16 + 0.42 * Math.max(0, sun);
  // a step lies in the shade of the one before it at its back and is worn pale along its front
  const along = stage.uv[i * 2]! - ON_STAIR, step = made === MADE.hewn && along >= 0 ? 0.2 * smoothstep(0.8, 0.94, along) - 0.5 * smoothstep(0.24, 0.1, along) : 0;
  return step + (crack ? base - 0.4 : base + 0.13 * (hash2(plane, part, 870) - 0.5) * 2 * (top ? 1 : 0.7)) + 0.3 * stroke;
}
function stoneAt(stage: Stage, i: number, x: number, y: number): number {
  const up = height(stage, i), made = stage.made[i]!, t = rockLight(stage, i), reach = 0.16 + 0.12 * noise2(x / 14, y / 14, 871);
  // the sea keeps the foot of the stone dark, with weed on it
  if (up < reach + 0.1 && noise2(x / 5, y / 3, 872) + 0.3 * noise2(x / 1.7, y / 2, 873) > 0.72) return of(F.bush, clamp01(0.15 + 0.6 * t));
  return of(F.crag, Math.round(clamp01(t - 0.3 * smoothstep(reach + 0.06, reach - 0.06, up) - (made === MADE.lip ? 0.1 : 0)) * 12) / 12);
}

/** The water at a place: the stone under it for as long as the light comes back from there, then only the dark, and over all the sky's light on the swell. */
function waterAt(stage: Stage, sea: readonly (V3 | undefined)[], x: number, y: number): number {
  const at = look(stage, x, y, 7, 26, 4.5), g = sea[y * W + x], under = stage.made[at] ? -height(stage, at) : 9, wide = noise2(x / 60, y / 26, 874) - 0.5, drag = noise2(x / 17, y / 2.2, 875) - 0.5;
  // open water: blue where it is seen flat, black where one looks straight down into it
  let t = 0.42 - 0.38 * smoothstep(30, 350, y + 90 * wide + 40 - 0.1 * Math.abs(x - 370)) + 0.14 * drag;
  const clear = clamp01(1 - Math.max(0, under) / SIGHT + 0.16 * drag);
  if (clear > 0) {
    const top = stage.made[at] === MADE.hewn, stone = clamp01(rockLight(stage, at) + (top ? 0.1 + 0.24 * net(x, y) + 0.3 * nosed(stage, at) : -0.16));
    t += (0.1 + 0.78 * stone - t) * clear ** 0.86;
  }
  // the sky lies on the swell in broken strokes, fewer the steeper one looks down
  if (g) { const f = net(x * 0.8, y * 1.5) * noise2(x / 50 + 9, y / 24, 876); if (f > 0.42 + 0.0006 * y) t += 0.2 - 0.0002 * y; }
  return of(WATER, Math.round(clamp01(t) * 17) / 17);
}
/** Whether a place lies on the front edge of a step or a rock's top, rounded by the sea and pale. */
const nosed = (stage: Stage, i: number): number => (i + 3 * W < W * H && stage.made[i + 3 * W] === MADE.hewnSide ? 1 : 0);
/** The bright net the swell draws: 1 on its lines, 0 between them. */
function net(x: number, y: number): number {
  const bend = 14 * noise2(x / 46, y / 21, 877), a = Math.abs(noise2((x + bend) / 30, y / 12, 878) - 0.5), b = Math.abs(noise2((x - bend) / 41, y / 15, 879) - 0.5);
  return Math.max(smoothstep(0.06, 0.012, a), 0.7 * smoothstep(0.045, 0.01, b));
}

/** Ink where a dry rock stands before something, a light lip on its near edge, and the pale broken line where the water laps. */
function edges(stage: Stage, pic: Uint8Array): void {
  const was = pic.slice(), stone = new Set<number>([...F.crag, ...F.bush]), dry = (i: number): boolean => stone.has(was[i]!);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, here = look(stage, x, y, 5, 7, 5), over = look(stage, x, y - 1, 5, 7, 5), side = look(stage, x - 1, y, 5, 7, 5);
    if (!dry(i)) {
      if ((dry(i - W) || dry(i - 1) || dry(i + 1) || dry(i - 2 * W + (y < 2 ? W : 0))) && noise2(x / 8, y / 5, 880) > 0.36) pic[i] = of(F.sea, hash2(x >> 2, y, 881) > 0.4 ? 0.96 : 0.76);
      continue;
    }
    if (stage.part[here] === stage.part[over] && stage.part[here] === stage.part[side]) continue;
    const far = Math.abs(stage.far[here]! - stage.far[over]!) > 0.12 || Math.abs(stage.far[here]! - stage.far[side]!) > 0.12;
    if (far) { pic[i] = F.crag[0]!; if (dry(i - W) && hash2(x, y, 882) > 0.5) pic[i - W] = F.crag[1]!; }
    else if (stage.made[here] === MADE.hewnSide && stage.made[over] === MADE.hewn) { pic[i - W] = of(F.crag, 0.95); pic[i] = of(F.crag, 0.12); }
  }
}

/** A breath that comes up out of the dark, wider apart and larger the nearer it is to the air. */
function bubbles(put: (x: number, y: number, t: number) => void): void {
  for (let k = 0; k < 9; k++) {
    const y = 338 - 15 * k - 6 * hash2(k, 1, 883), x = 592 + 7 * Math.sin(k * 1.4) + 5 * hash2(k, 2, 883), r = 1.1 + 0.34 * k * (0.6 + 0.6 * hash2(k, 3, 883));
    for (let a = 0; a < 6.3; a += 0.15) put(x + r * Math.cos(a), y + r * Math.sin(a), a > 3.3 && a < 5.3 ? 0.95 : 0.4 + 0.03 * k);
    if (r > 2) put(x - r * 0.4, y - r * 0.4, 1);
  }
}
