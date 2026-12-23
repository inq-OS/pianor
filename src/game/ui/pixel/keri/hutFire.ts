import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { bayer, noise2 } from '../paint/noise.ts';
import { glowAt, lampsOf, lightAt, type Lamp, type LitPlaces } from './fireLight.ts';
import { HANDS, PAN } from './hutFairy.ts';
import { SHARED } from './hutScene.ts';
import { breeze, fireGrid, FIREPAN_LOOK, laySparks, windFireAt, type Breeze } from './windFire.ts';

/**
 * The living fire of the docks hut: the firepan on its chains, the fire in it (`windFire.ts`) and the light it throws
 * (`fireLight.ts`) on the fairy, the rock, the straw's ends, the path and the water, for any moment. The picture is
 * painted once without any of it (`paintHut`), and tells which places can take the fire's light; this lays a moment of
 * the fire over it. The fire burns in the dark only: by day the pan hangs cold with its dead coals (`burns`). Pure, from the time.
 */

const F = SHARED.fine, R = SHARED.run, E = F.ember;
type Put = (x: number, y: number, colour: number) => void;

/** The places of a picture that can take the fire's light: which pixel each is and how light it is in its own run (0 to 255). */
export interface FirePlaces extends LitPlaces { at: Uint32Array; own: Uint8Array }
/** The picture without its fire, what can take the fire's light, and the water it glitters on (its pixels and how light each is, 0 to 255). */
export interface HutStill { width: number; height: number; pixels: Uint8Array; places: FirePlaces; water: { at: Uint32Array; own: Uint8Array } }

/** One place before it is packed: from the middle of the pan's rim in pixels (right, down, toward the viewer), the way it faces, the light it swallows (0 to 1), its own tone (0 to 1). */
export interface LitPlace { from: readonly [number, number, number]; faces: readonly [number, number, number]; dim: number; own: number }

/** Whether the fire burns at the hour, how strong its light is beside the hour's own, how much of it is lost in that, and how dense the glow in the air is. */
const HOUR: Readonly<Record<SkyPhase, { burns: boolean; gain: number; floor: number; glow: number }>> = {
  dawn: { burns: false, gain: 0, floor: 0, glow: 0 },
  day: { burns: false, gain: 0, floor: 0, glow: 0 },
  dusk: { burns: true, gain: 0.9, floor: 0.05, glow: 0.5 },
  night: { burns: true, gain: 0.95, floor: 0.02, glow: 0.62 },
};
/** The glow's own colour: it lies over the picture as a see-through layer, so it is no place of the palette. */
export const GLOW = [0xe8, 0x6a, 0x1c] as const;
/** The wind the docks' fire usually burns in: from the right, never quite steady. */
export const HUT_WIND = breeze(-0.95, 0.3, 5);
const GRID = fireGrid(PAN.half), GLOW_REACH = 80;
/** Below this a place shows no light at all. */
const LEAST = 0.08;

/** Packs the places the fire can ever light, trying it leaned both ways and upright; the rest are left out, so a frame asks only for these. */
export function litPlaces(found: ReadonlyMap<number, LitPlace>): FirePlaces {
  const pack = (all: readonly (readonly [number, LitPlace])[]): FirePlaces => {
    const whole = (k: number): Int16Array => Int16Array.from(all, ([, p]) => Math.max(-32000, Math.min(32000, p.from[k]!))), way = (k: number): Int8Array => Int8Array.from(all, ([, p]) => p.faces[k]! * 127);
    return { at: Uint32Array.from(all, ([i]) => i), own: Uint8Array.from(all, ([, p]) => p.own * 255), dim: Uint8Array.from(all, ([, p]) => Math.min(1, p.dim) * 255), px: whole(0), py: whole(1), pz: whole(2), nx: way(0), ny: way(1), nz: way(2) };
  };
  // a crack stays dark whatever burns before it
  const all = [...found].filter(([, p]) => p.own >= 0.2), places = pack(all);
  const tries = [-14, 0, 14].map((x): Lamp[] => [{ x, y: -4, power: 0.5 }, { x: x * 1.2, y: -11, power: 0.8 }, { x: x * 0.6, y: -22, power: 0.6 }]);
  return pack(all.filter((_, k) => tries.some((lamps) => lightAt(places, k, lamps, PAN.half) > LEAST)));
}

/** The fire's light on the places, in flat steps up the fire's own run, a place's own tone moving it a step. */
function shine(out: Uint8Array, { places }: HutStill, lamps: readonly Lamp[], gain: number, floor: number): void {
  for (let k = 0; k < places.at.length; k++) {
    const light = lightAt(places, k, lamps, PAN.half) * gain - floor, own = places.own[k]! / 255;
    if (light <= LEAST) continue;
    const step = Math.min(9, 1 + Math.floor(light * 9.5) + (own > 0.66 ? 1 : own < 0.4 ? -1 : 0));
    if (step > 0) out[places.at[k]!] = E[step]!;
  }
}

/** The fire glitters on the water under it: the swell's own bright strokes catch it, below where the flame stands. */
function glitter(out: Uint8Array, { width, water }: HutStill, lamps: readonly Lamp[], t: number): void {
  for (let k = 0; k < water.at.length; k++) {
    const i = water.at[k]!, x = i % width, y = (i - x) / width, own = water.own[k]!, row = noise2(x / 5 + t / 900, y * 0.9 - t / 520, 91);
    if (row <= 0.6 || (own <= 80 && row <= 0.72)) continue;
    let sum = 0;
    for (const l of lamps) sum += l.power * Math.max(0, 1 - Math.abs(x - PAN.x - l.x * 1.4 + 5 * (noise2(y / 3, t / 400, 92) - 0.5)) / (13 + (y - PAN.y - 83) * 0.12));
    const light = sum * (0.35 + (0.65 * own) / 255);
    if (light > 0.16) out[i] = E[light > 0.75 ? 7 : light > 0.45 ? 5 : light > 0.28 ? 4 : 2]!;
  }
}

/** A chain from a hand to the rim, hanging a little; every other link turned edge on, those near the flame shining. */
function chain(put: Put, [x0, y0]: readonly [number, number], x1: number, behind: boolean, lamps: readonly Lamp[]): void {
  const top = y0 + 2, n = Math.round(Math.hypot(x1 - x0, PAN.y - top));
  for (let k = 0; k <= n; k++) {
    const u = k / n, x = x0 + (x1 - x0) * u, y = top + (PAN.y - top) * u + 1.5 * Math.sin(Math.PI * u);
    let near = 0;
    for (const l of lamps) near += l.power * Math.max(0, 1 - Math.hypot(x - PAN.x - l.x, y - PAN.y - l.y) / 26);
    if (k % 4 < 2) { put(x, y, R.ink); put(x + 1, y, near > 0.3 ? E[near > 0.7 ? 6 : 3]! : R.crag[behind ? 1 : 2]!); } else put(x, y, behind ? R.crag[1]! : R.ink);
  }
}

/** The dead coals of last night's fire: a low black heap over the rim, dusted with ash. */
function coals(put: Put): void {
  for (let x = 2 - PAN.half; x <= PAN.half - 2; x++) {
    const high = Math.round(3.4 * Math.sqrt(1 - (x / (PAN.half - 1)) ** 2) + 1.6 * (noise2(x / 2.2, 1, 171) - 0.5));
    for (let up = 1; up <= high; up++) {
      const ash = noise2(x / 1.8, up / 1.4, 172);
      put(PAN.x + x, PAN.y - up, up === high && ash > 0.42 ? R.crag[4]! : ash > 0.7 ? R.crag[3]! : R.crag[ash > 0.4 ? 1 : 0]!);
    }
  }
}

/** The iron pan: a flat rim that glows where the fire stands over it, and a round belly. */
function pan(put: Put, lamps: readonly Lamp[]): void {
  const lip = 2, depth = 5, over = Math.min(1, lamps.reduce((sum, l) => sum + l.power, 0));
  for (let x = -PAN.half; x <= PAN.half; x++) {
    const u = x / (PAN.half + 0.5), belly = lip + depth * Math.sqrt(1 - u * u);
    let hot = 0;
    for (const l of lamps) hot += l.power * Math.max(0, 1 - Math.abs(x - l.x) / (PAN.half * 1.5));
    put(PAN.x + x, PAN.y, hot > 0.75 * over ? R.rust[3]! : hot > 0.35 ? R.rust[2]! : R.crag[2]!);
    put(PAN.x + x, PAN.y + 1, R.crag[1]!);
    if (Math.abs(x) < PAN.half) for (let y = lip; y < belly; y++) put(PAN.x + x, PAN.y + y, R.crag[y >= belly - 1 || u > 0.7 ? 0 : u < -0.2 && u > -0.75 && y - lip < depth * 0.45 ? 2 : 1]!);
  }
}

/** The picture with its fire as it burns at `t` ms, and the glow in the air round it: 0 to 1 for each pixel, to be laid over the picture in `GLOW`. */
export function hutFireAt(still: HutStill, phase: SkyPhase, t: number, wind: Breeze = HUT_WIND): { pixels: Uint8Array; glow: Float32Array } {
  const { width, height } = still, pixels = still.pixels.slice(), glow = new Float32Array(width * height), { burns, gain, floor, glow: air } = HOUR[phase];
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < width && py < height) pixels[py * width + px] = c; };
  const { tones, sparks } = burns ? windFireAt(t, GRID, FIREPAN_LOOK, wind, 3) : { tones: new Uint8Array(0), sparks: [] }, lamps = burns ? lampsOf(tones, GRID) : [];
  if (burns) { shine(pixels, still, lamps, gain, floor); glitter(pixels, still, lamps, t); }
  chain(put, HANDS[1], PAN.x + 2, true, lamps);
  tones.forEach((v, i) => { if (v) put(PAN.x - GRID.cx + (i % GRID.w), PAN.y - GRID.rim + Math.floor(i / GRID.w), R.ember[v - 1]!); });
  if (!burns) coals(put);
  chain(put, HANDS[0], PAN.x - PAN.half + 1, false, lamps);
  chain(put, HANDS[1], PAN.x + PAN.half - 2, false, lamps);
  pan(put, lamps);
  laySparks(sparks, GRID.rim, (x, y, tone) => put(PAN.x - GRID.cx + x, PAN.y - GRID.rim + y, R.ember[tone - 1]!));
  // on bare sky only, in fine steps with an even dither between them
  if (air) for (let y = PAN.y - GLOW_REACH; y < PAN.y + GLOW_REACH; y++) for (let x = PAN.x - GLOW_REACH; x < Math.min(width, PAN.x + GLOW_REACH); x++) {
    if (SKY.has(pixels[y * width + x]!)) glow[y * width + x] = (air * Math.floor(glowAt(x - PAN.x, y - PAN.y, lamps, PAN.half) * 9 + bayer(x, y))) / 9;
  }
  return { pixels, glow };
}
const SKY = new Set([...F.sky, ...F.cloud]);
