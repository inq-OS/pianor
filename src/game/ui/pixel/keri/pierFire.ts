import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Mote } from '../motes.ts';
import { noise2 } from '../paint/noise.ts';
import { lampsOf, LEAST, lightAt, type FirePlaces, type Lamp } from './fireLight.ts';
import { F, R } from './pierInks.ts';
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

/** The pan's rim as the view from the sea has it: its middle, half its width, and how far its near edge stands over the ends (`pierStatue.ts` paints it there). */
export const PAN = { x: 350, y: 99, half: 37, lie: 3 } as const;

/** The light is counted as for a pan of 13 pixels' half width, so it reaches as many pans far here as it does at the docks. */
export const COUNTED = 13, GRAIN = PAN.half / COUNTED, GRID = fireGrid(PAN.half * 0.88);

/** What the fire lights: the stone, and the sea with its light worked out once for each `CELL` of it. */
export interface PierFire { stone: FirePlaces; sea: FirePlaces; water: { at: Uint32Array; own: Uint8Array; cell: Uint16Array }; w: number }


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

/** Where the look up her has the fire: the middle of the pan's rim and half the bed's width, and in the box round it what stands before the fire (1), which hides it. */
export interface FireOver { x: number; y: number; half: number; box: { x: number; y: number; w: number; h: number }; before: Uint8Array }
/** The box the fire of a bed `half` wide needs round the middle of the rim, in a picture `w` wide. */
export function fireRoom(x: number, y: number, half: number, w: number): FireOver['box'] {
  const grid = fireGrid(half), left = Math.max(0, x - grid.cx - 40), top = Math.max(0, y - grid.rim - 40);
  return { x: left, y: top, w: Math.min(w, x + grid.w - grid.cx + 40) - left, h: y + 40 - top };
}
/** Lays the fire at `t` ms as the look up her sees it, into `out`, the size of its box: only what stands over the pan's edge is seen. Tells the lamps it is made of, for its glow. */
export function layFireOver(out: Uint8Array, { x, y, half, box, before }: FireOver, t: number, wind: Breeze = PIER_WIND): readonly Lamp[] {
  const grid = fireGrid(half), { tones, sparks } = windFireAt(t, grid, FIREPAN_LOOK, wind, 3), x0 = x - grid.cx - box.x, y0 = y - grid.rim - box.y;
  const put = (px: number, py: number, c: number): void => { const i = py * box.w + px; if (px >= 0 && py >= 0 && px < box.w && py < box.h && !before[i]) out[i] = c; };
  tones.forEach((v, i) => { if (v) put(x0 + (i % grid.w), y0 + Math.floor(i / grid.w), R.ember[v - 1]!); });
  laySparks(sparks, grid.rim, (px, py, tone) => put(Math.round(x0 + px), Math.round(y0 + py), R.ember[tone - 1]!));
  return lampsOf(tones, grid);
}

/** The fire's glow in the air: a soft see-through light round each of its lamps, laid over the picture. */
export function pierGlow(lamps: readonly Lamp[], phase: SkyPhase, at: { x: number; y: number } = PAN, size = 220): Mote[] {
  return lamps.map((l) => ({ x: at.x + l.x, y: at.y + l.y, glow: Math.min(0.25, HOUR[phase].glow * 0.4 * l.power), colour: 0xe86a1c, size }));
}
