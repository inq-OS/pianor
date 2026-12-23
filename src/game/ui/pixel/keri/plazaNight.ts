import { clamp01 } from '../paint/ease.ts';
import { noise2 } from '../paint/noise.ts';
import { add, dot, mul, seen, Stage, sub, viewFrom, type Tri, type V3 } from '../paint/stage.ts';
import { starField } from '../paint/stars.ts';
import { F, of, R } from './plazaInks.ts';

/**
 * The plaza's night (`plazaPicture.ts`): the finished picture is dimmed, and then every light that burns is laid on it,
 * each with the shade the houses and the ball posts cast from it. A light only recolours what it falls on (artist's notes, "Light
 * and heat"): a stone keeps its place in its own run and takes that place in the lamplight's run, in flat steps.
 * What the player adds to the plaza later is one more light in the list.
 */

/** A light: where it burns, which way it looks (none: all round), how strong and how far (metres to where it is half as strong). */
export interface Lamp { at: V3; to?: V3; strong: number; reach: number }
/** What a pixel shows, or undefined for sky and sea: its place in metres, the way it faces, and whether it keeps clear of lamplight. */
export type Spot = (i: number) => { p: V3; n: V3; unlit?: boolean } | undefined;

const SIZE = 560;
/** What a lamp sees, from which its shade is told. A lamp that looks nowhere looks straight down. */
function sight(lamp: Lamp, tris: readonly Tri[]): Stage {
  const to = lamp.to ?? [0.02, -1, 0], stage = new Stage(SIZE, SIZE, viewFrom(lamp.at, add(lamp.at, to), SIZE / 2 / 2.3, SIZE / 2, SIZE / 2));
  stage.lay(tris);
  return stage;
}
/** How much of a lamp reaches a place that faces `n`: 0 in its shade. */
function reaches(lamp: Lamp, eyes: Stage, p: V3, n: V3): number {
  const d = sub(lamp.at, p), far = Math.hypot(...d), l = mul(d, 1 / far), face = dot(l, n);
  if (far > lamp.reach * 5 || face < 0.02) return 0;
  const ahead = lamp.to ? -dot(l, lamp.to) : 1;
  // the eaves over a window keep its light down
  if (ahead < 0.05 || (lamp.to && d[1] < -0.05 * far)) return 0;
  const s = seen(eyes.view, add(p, mul(n, 0.1))), x = Math.floor(s[0]), y = Math.floor(s[1]);
  if (s[2] <= 0 || x < 0 || y < 0 || x >= SIZE || y >= SIZE || eyes.far[y * SIZE + x]! < s[2] - 0.12) return 0;
  return (lamp.strong * Math.sqrt(face) * ahead ** 0.35) / (1 + (far / lamp.reach) ** 2);
}

/** Where each colour sits in its own run, 0 dark to 1 light, for everything a light can fall on. */
const PLACES = ((): Map<number, readonly [readonly number[], number]> => {
  const out = new Map<number, readonly [readonly number[], number]>();
  for (const [name, run] of Object.entries(F)) if (!['sky', 'cloud', 'sea', 'ember', 'lamp'].includes(name)) run.forEach((c, k) => out.set(c, [run, k / Math.max(1, run.length - 1)]));
  return out;
})();

/** The steps a lamp's light falls off in: from this much light on, how far up the lamplight's run the palest stone stands, and how pale a thing must be to turn warm at all. */
const STEPS = [[0.74, 1, 0.14], [0.5, 0.88, 0.16], [0.34, 0.74, 0.2], [0.22, 0.6, 0.34], [0.14, 0.48, 0.6]] as const;
/** How far down its run a thing sinks where no light falls. */
const DARK = 0.56;
const GREEN = new Set([...F.bush, ...F.far]);

/** Lays the night over a finished picture. `great` is the lighthouse's own light, cool and wide; `lamps` are the warm ones. */
export function nightfall(pic: Uint8Array, w: number, spot: Spot, tris: readonly Tri[], great: Lamp, lamps: readonly Lamp[]): void {
  const high = sight(great, tris), eyes = lamps.map((q) => sight(q, tris));
  for (let i = 0; i < pic.length; i++) {
    const own = PLACES.get(pic[i]!), at = own && spot(i);
    if (!own || !at) continue;
    const [run, t] = own, x = i % w, y = Math.floor(i / w), rag = 1 + 0.5 * (noise2(x / 4, y / 1.8, 601) - 0.5);
    let warm = 0;
    if (!at.unlit) lamps.forEach((q, k) => { warm += reaches(q, eyes[k]!, at.p, at.n); });
    // grass drinks the light: it turns warm only close by
    if (GREEN.has(pic[i]!)) warm *= 0.7;
    const step = STEPS.find(([from]) => warm * rag > from);
    // what was near black stays so, right beside the warmest light
    if (step && t > step[2]) { pic[i] = of(F.lamp, step[1] * clamp01(1.3 * t - 0.2)); continue; }
    const cool = reaches(great, high, at.p, at.n) * rag;
    pic[i] = of(run, t * (warm > 0.09 ? 0.92 : cool > 0.5 ? 0.86 : cool > 0.34 ? 0.76 : cool > 0.2 ? 0.66 : DARK));
  }
}

/** What no light reaches, in the night's own tone: the flags on their ropes. */
export function unlit(c: number): number {
  const own = PLACES.get(c);
  return own ? of(own[0], own[1] * DARK) : c;
}

/** The night sky: stars in its dark part, and the lighthouse's beam that stands across it, two flat steps of paler blue from the tower to the picture's edge. */
export function nightSky(pic: Uint8Array, w: number, horizon: number): void {
  const bare = new Set(F.sky), place = new Map(F.sky.map((c, k) => [c, k]));
  starField({ x0: 0, x1: w, top: 0, bottom: Math.round(horizon * 0.62), seed: 17 }, R.star, (x, y, c) => { if (bare.has(pic[y * w + x]!)) pic[y * w + x] = c; });
  for (let y = 0; y <= horizon; y++) for (let x = 0; x < w; x++) {
    const far = (570 - x) / 570, mid = -4 + 26 * far, half = 1.5 + 8 * far, off = Math.abs(y - mid) / half;
    if (far < 0 || off > 1) continue;
    const own = place.get(pic[y * w + x]!);
    if (own !== undefined) pic[y * w + x] = off < 0.42 ? of(F.cloud, 0.12) : F.sky[Math.min(F.sky.length - 1, own + (off < 0.74 ? 9 : 4))]!;
  }
}
/** The lamplight in a pane, yellow above and orange below. */
export const paneLight = (high: number): number => of(F.ember, high > 0.2 ? 0.9 : high > -0.4 ? 0.78 : 0.64);
