import { DOCKS_HUT_FINE, DOCKS_HUT_WAY } from '../../../../core/layout/docksHut.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { noise2 } from '../paint/noise.ts';
import type { Mote } from '../motes.ts';
import { lampsOf, lightAt, type Lamp, type LitPlaces } from './fireLight.ts';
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
/** Lays a colour on a pixel of the picture, by its index. */
type Lay = (i: number, colour: number) => void;
const W = DOCKS_HUT_FINE.w, H = DOCKS_HUT_FINE.h;

/** The places of a picture that can take the fire's light: which pixel each is and how light it is in its own run (0 to 255). */
export interface FirePlaces extends LitPlaces { at: Uint32Array; own: Uint8Array }
/** What the fire lights: the places that take its light, and the water it glitters on (its pixels in the picture and how light each is, 0 to 255). */
export interface HutFire { places: FirePlaces; water: { at: Uint32Array; own: Uint8Array } }

/** One place before it is packed: from the middle of the pan's rim in pixels (right, down, toward the viewer), the way it faces, the light it swallows (0 to 1), its own tone (0 to 1). */
export interface LitPlace { from: readonly [number, number, number]; faces: readonly [number, number, number]; dim: number; own: number }

/** Whether the fire burns at the hour, how strong its light is beside the hour's own, how much of it is lost in that, and how dense the glow in the air is. */
const HOUR: Readonly<Record<SkyPhase, { burns: boolean; gain: number; floor: number; glow: number }>> = {
  dawn: { burns: false, gain: 0, floor: 0, glow: 0 },
  day: { burns: false, gain: 0, floor: 0, glow: 0 },
  dusk: { burns: true, gain: 0.9, floor: 0.05, glow: 0.5 },
  night: { burns: true, gain: 0.95, floor: 0.02, glow: 0.62 },
};
/** The wind the docks' fire usually burns in: the island's, never quite steady. */
export const HUT_WIND = breeze(0.95 * DOCKS_HUT_WAY, 0.3, 5);
const GRID = fireGrid(PAN.half);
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
function shine(lay: Lay, { places }: HutFire, lamps: readonly Lamp[], gain: number, floor: number): void {
  for (let k = 0; k < places.at.length; k++) {
    const light = lightAt(places, k, lamps, PAN.half) * gain - floor, own = places.own[k]! / 255;
    if (light <= LEAST) continue;
    const step = Math.min(9, 1 + Math.floor(light * 9.5) + (own > 0.66 ? 1 : own < 0.4 ? -1 : 0));
    if (step > 0) lay(places.at[k]!, E[step]!);
  }
}

/** The fire glitters on the water under it: the swell's own bright strokes catch it, below where the flame stands. */
function glitter(lay: Lay, { water }: HutFire, lamps: readonly Lamp[], t: number): void {
  for (let k = 0; k < water.at.length; k++) {
    const i = water.at[k]!, x = i % W, y = (i - x) / W, own = water.own[k]!, row = noise2(x / 5 + t / 900, y * 0.9 - t / 520, 91);
    if (row <= 0.6 || (own <= 80 && row <= 0.72)) continue;
    let sum = 0;
    for (const l of lamps) sum += l.power * Math.max(0, 1 - Math.abs(x - PAN.x - l.x * 1.4 + 5 * (noise2(y / 3, t / 400, 92) - 0.5)) / (13 + (y - PAN.y - 83) * 0.12));
    const light = sum * (0.35 + (0.65 * own) / 255);
    if (light > 0.16) lay(i, E[light > 0.75 ? 7 : light > 0.45 ? 5 : light > 0.28 ? 4 : 2]!);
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

/** A box of the picture, in fine pixels. */
export interface FireBox { x: number; y: number; w: number; h: number }
/** How far from the pan the flames and their sparks may reach: aside, and up. */
const REACH = { aside: 60, up: 110 } as const;

/** Whether the fire burns at the hour. */
export const hutFireBurns = (phase: SkyPhase): boolean => HOUR[phase].burns;

/** The box that holds the fire and all it lights, so that the game draws no more than that afresh. */
export function hutFireBox({ places, water }: HutFire): FireBox {
  let left = PAN.x - REACH.aside, right = PAN.x + REACH.aside, top = PAN.y - REACH.up, bottom = PAN.y + 12;
  for (const at of [places.at, water.at]) for (const i of at) {
    const x = i % W, y = (i - x) / W;
    left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  left = Math.max(0, left); top = Math.max(0, top);
  return { x: left, y: top, w: Math.min(W, right) - left, h: Math.min(H, bottom) - top };
}

/** Lays the pan, its chains and the fire as it burns at `t` ms into `out`, the picture's `box`: only what they cover or light, the rest of `out` is left. By day the pan hangs cold. Tells the lamps the fire is made of, for its glow. */
export function layHutFire(out: Uint8Array, box: FireBox, fire: HutFire, phase: SkyPhase, t: number, wind: Breeze = HUT_WIND): readonly Lamp[] {
  const { burns, gain, floor } = HOUR[phase];
  const put: Put = (x, y, c) => { const px = Math.round(x) - box.x, py = Math.round(y) - box.y; if (px >= 0 && py >= 0 && px < box.w && py < box.h) out[py * box.w + px] = c; };
  const lay: Lay = (i, c) => { const x = i % W; out[((i - x) / W - box.y) * box.w + x - box.x] = c; };
  const { tones, sparks } = burns ? windFireAt(t, GRID, FIREPAN_LOOK, wind, 3) : { tones: new Uint8Array(0), sparks: [] }, lamps = burns ? lampsOf(tones, GRID) : [];
  if (burns) { shine(lay, fire, lamps, gain, floor); glitter(lay, fire, lamps, t); }
  chain(put, HANDS[1], PAN.x + 2, true, lamps);
  tones.forEach((v, i) => { if (v) put(PAN.x - GRID.cx + (i % GRID.w), PAN.y - GRID.rim + Math.floor(i / GRID.w), R.ember[v - 1]!); });
  if (!burns) coals(put);
  chain(put, HANDS[0], PAN.x - PAN.half + 1, false, lamps);
  chain(put, HANDS[1], PAN.x + PAN.half - 2, false, lamps);
  pan(put, lamps);
  laySparks(sparks, GRID.rim, (x, y, tone) => put(PAN.x - GRID.cx + x, PAN.y - GRID.rim + y, R.ember[tone - 1]!));
  return lamps;
}

/** The fire's glow in the air: a soft see-through light round each of its lamps, laid over the picture, so its colour is no place of the palette. */
export function hutGlow(lamps: readonly Lamp[], phase: SkyPhase): Mote[] {
  return lamps.map((l) => ({ x: PAN.x + l.x, y: PAN.y + l.y, glow: Math.min(FAINT, HOUR[phase].glow * 0.4 * l.power), colour: 0xe86a1c, size: 130 }));
}
/** The strongest such a light may be: above it a mote shows a bright heart (`PixelScene.motes`). */
const FAINT = 0.25;
