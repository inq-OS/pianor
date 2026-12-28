import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Mote } from '../motes.ts';
import { noise2 } from '../paint/noise.ts';
import { mul, seen, type Stage, type V3, type View } from '../paint/stage.ts';
import { lampsOf, LEAST, lightAt, litPlaces, type FirePlaces, type Lamp, type LitPlace } from './fireLight.ts';
import { CUP } from './pierHold.ts';
import { F, R } from './pierInks.ts';
import { fromHer, type Sight } from './pierSculpt.ts';
import { PAN } from './pierStatue.ts';
import { breeze, fireGrid, FIREPAN_LOOK, laySparks, windFireAt, type Breeze } from './windFire.ts';

/**
 * The fire in the great pan at the end of the pier (`windFire.ts`), and its light (`fireLight.ts`) for any moment. The pan
 * stands between the fire and the woman who holds it: she, her boulder and most of the platform lie in its shadow, a round
 * that swings with the flame; past it the fire lights the pier, the stairs' outer edge and the sea. It burns at dusk and
 * at night; by day the pan is cold. Pure, from the time.
 */

const E = F.ember;
const HOUR: Readonly<Record<SkyPhase, { burns: boolean; gain: number; glow: number }>> = {
  dawn: { burns: false, gain: 0, glow: 0 }, day: { burns: false, gain: 0, glow: 0 }, dusk: { burns: true, gain: 1.5, glow: 0.4 }, night: { burns: true, gain: 2.1, glow: 0.6 },
};
/** Whether the fire burns at the hour. */
export const pierFireBurns = (phase: SkyPhase): boolean => HOUR[phase].burns;
/** The sea wind out here: mostly from the right, and it turns. */
export const PIER_WIND = breeze(-0.25, 0.5, 5);

/** The light is counted as for a pan of 13 pixels' half width, so it reaches as many pans far here as it does at the docks. */
const COUNTED = 13, GRAIN = PAN.half / COUNTED, GRID = fireGrid(PAN.half * 0.88);

/** What the fire lights: the stone, and the sea with its light worked out once for each `CELL` of it. */
export interface PierFire { stone: FirePlaces; sea: FirePlaces; water: { at: Uint32Array; own: Uint8Array; cell: Uint16Array }; w: number }
const CELL = 4;

/** How a place in metres lies from the middle of the pan's rim (`pierHold.ts`), as the light counts it: right, down, toward the viewer; and the same for a way. */
export function fromPan(view: View): { place: (p: V3) => V3; way: (n: V3) => V3 } {
  const pan = fromHer([CUP.at[0], CUP.rim, CUP.at[2]]), far = seen(view, pan)[2], flat = Math.hypot(view.ahead[0], view.ahead[2]), ahead = [view.ahead[0] / flat, view.ahead[2] / flat] as const;
  const right = seen(view, [pan[0] + ahead[1], pan[1], pan[2] - ahead[0]])[0] > seen(view, pan)[0] ? 1 : -1, k = view.k / far / GRAIN;
  const way = ([x, y, z]: V3): V3 => [right * (x * ahead[1] - z * ahead[0]), -y, -(x * ahead[0] + z * ahead[1])];
  return { way, place: (p) => mul(way([p[0] - pan[0], p[1] - pan[1], p[2] - pan[2]]), k) };
}

/** Finds what the fire can light in the painted picture. `open` tells the places that belong to neither her nor the dark skerries, `water` where the sea lies. */
export function pierFire(pic: Uint8Array, w: number, stage: Stage, water: readonly (V3 | undefined)[], open: (i: number) => boolean): PierFire {
  const { place, way } = fromPan(stage.view), own = new Map<number, number>(), waves = new Map(F.sea.map((c, k) => [c, k / (F.sea.length - 1)]));
  for (const run of [F.crag, F.tan, F.boards, F.shingle, F.bush, F.iron, F.lime]) run.forEach((c, k) => own.set(c, k / (run.length - 1)));
  const stone = new Map<number, LitPlace>(), cells = new Map<number, LitPlace>(), at: number[] = [], tones: number[] = [], of: number[] = [];
  const three = (a: Float32Array, i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!], wide = Math.ceil(w / CELL);
  for (let i = 0; i < pic.length; i++) {
    if (!open(i)) continue;
    const g = water[i], wave = waves.get(pic[i]!), tone = own.get(pic[i]!), x = i % w, y = (i - x) / w;
    if (g && wave !== undefined) {
      const cell = Math.floor(y / 2) * wide + Math.floor(x / CELL);
      if (!cells.has(cell)) cells.set(cell, { from: place(g), faces: [0, -1, 0], dim: 0, own: 1 });
      at.push(i); tones.push(wave * 255); of.push(cell);
    } else if (tone !== undefined && (g || stage.made[i])) stone.set(i, { from: place(g ? [g[0], 0.4, g[2]] : three(stage.at, i)), faces: g ? [0, -0.6, 0.8] : way(three(stage.n, i)), dim: 0, own: tone });
  }
  const sea = litPlaces(cells, COUNTED), index = new Map(Array.from(sea.at, (cell, k) => [cell, k])), lit = at.map((_, k) => k).filter((k) => index.has(of[k]!));
  return { stone: litPlaces(stone, COUNTED), sea, water: { at: Uint32Array.from(lit, (k) => at[k]!), own: Uint8Array.from(lit, (k) => tones[k]!), cell: Uint16Array.from(lit, (k) => index.get(of[k]!)!) }, w };
}

/** Lays the fire as it burns at `t` ms, and its light, over a copy of the picture. By day it leaves it alone. Tells the lamps the fire is made of, for its glow. */
export function layPierFire(pic: Uint8Array, fire: PierFire, phase: SkyPhase, t: number, wind: Breeze = PIER_WIND): readonly Lamp[] {
  const { burns, gain } = HOUR[phase], { w } = fire;
  if (!burns) return [];
  const { tones, sparks } = windFireAt(t, GRID, FIREPAN_LOOK, wind, 3), lamps = lampsOf(tones, GRID), counted = lamps.map((l) => ({ ...l, x: l.x / GRAIN, y: l.y / GRAIN }));
  const { stone, sea, water } = fire;
  for (let k = 0; k < stone.at.length; k++) {
    const light = lightAt(stone, k, counted, COUNTED) * gain, own = stone.own[k]! / 255, i = stone.at[k]!, x = i % w;
    // the light dies out stone by stone, not along a line
    const v = light * (0.1 + 1.25 * own ** 1.6) + 0.05 * (noise2(x / 6, (i - x) / w / 2.4, 96) - 0.5);
    if (v > LEAST) pic[i] = E[Math.min(10, Math.floor(v * 12.5))]!;
  }
  const cells = Float32Array.from(sea.at, (_, k) => lightAt(sea, k, counted, COUNTED) * gain);
  for (let k = 0; k < water.at.length; k++) {
    const light = cells[water.cell[k]!]!;
    if (light <= LEAST * 0.6) continue;
    // the swell's strokes catch it, longer and thicker toward the viewer, more of them where it is brighter
    const i = water.at[k]!, x = i % w, y = (i - x) / w, near = Math.max(0, y - 130) / 230, crest = water.own[k]! / 255, v = light * (0.35 + 0.6 * crest), stroke = noise2(x / (7 + 9 * near) + t / 1700, y / 1.05 - t / 900, 91);
    if (stroke > 0.95 - 0.8 * Math.min(0.62, v)) pic[i] = E[Math.max(2, Math.min(9, Math.round(1.5 + v * 10 + (stroke > 0.72 ? 1 : 0))))]!;
  }
  const put = (x: number, y: number, c: number): void => { if (x >= 0 && y >= 0 && x < w && y * w < pic.length) pic[Math.round(y) * w + Math.round(x)] = c; };
  tones.forEach((v, i) => { if (v) put(PAN.x - GRID.cx + (i % GRID.w), PAN.y - GRID.rim + Math.floor(i / GRID.w), R.ember[v - 1]!); });
  // the rim glows where the fire stands over it
  for (let x = 3 - PAN.half; x <= PAN.half - 3; x++) {
    let hot = 0;
    for (const l of lamps) hot += l.power * Math.max(0, 1 - Math.abs(x - l.x) / (PAN.half * 1.4));
    // the edge nearest the viewer stands highest in the middle: she holds the pan over the viewer's eyes
    put(PAN.x + x, PAN.y + 1 + Math.round(PAN.lie * (1 - Math.sqrt(1 - (x / PAN.half) ** 2))), E[Math.max(1, Math.min(8, Math.round(hot * 7)))]!);
  }
  laySparks(sparks, GRID.rim, (x, y, tone) => put(PAN.x - GRID.cx + x, PAN.y - GRID.rim + y, R.ember[tone - 1]!));
  return lamps;
}

/** The fire at `t` ms as the close views of her see it, from under the pan: only what stands over the pan's edge is seen, so the pan is painted after it. */
export function layFireOver(put: (x: number, y: number, colour: number) => void, held: Sight, t: number, wind: Breeze = PIER_WIND): void {
  const [mx, my, k] = held.spot([CUP.at[0], CUP.rim, CUP.at[2]]), grid = fireGrid(Math.round(CUP.wide * k * 0.88)), { tones, sparks } = windFireAt(t, grid, FIREPAN_LOOK, wind, 3), x0 = Math.round(mx) - grid.cx, y0 = Math.round(my) - grid.rim;
  tones.forEach((v, i) => { if (v) put(x0 + (i % grid.w), y0 + Math.floor(i / grid.w), R.ember[v - 1]!); });
  laySparks(sparks, grid.rim, (x, y, tone) => put(x0 + x, y0 + y, R.ember[tone - 1]!));
}

/** The fire's glow in the air: a soft see-through light round each of its lamps, laid over the picture. */
export function pierGlow(lamps: readonly Lamp[], phase: SkyPhase): Mote[] {
  return lamps.map((l) => ({ x: PAN.x + l.x, y: PAN.y + l.y, glow: Math.min(0.25, HOUR[phase].glow * 0.4 * l.power), colour: 0xe86a1c, size: 220 }));
}
