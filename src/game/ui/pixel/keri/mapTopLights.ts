import { windWay } from '../../../../core/sky/wind.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { bayer, noise2 } from '../paint/noise.ts';
import { add, dot, norm, seen, sub, type Stage, type V3 } from '../paint/stage.ts';
import { MAP_ROOM, MAP_VIEW, onLand, SPOT } from './mapTopGround.ts';
import { F, R } from './mapTopInks.ts';
import { MADE, PAN_FIRE } from './mapTopThings.ts';
import { breeze, fireGrid, FIREPAN_LOOK, laySparks, windFireAt, type FireGrid, type FireLook } from './windFire.ts';

/**
 * What burns on the island map (`mapTopPicture.ts`) in the dark: the knoll's fire and the one in the statue's pan, in the
 * house's own open fire (`windFire.ts`), and the light they throw on the ground and the things round them, painted once in
 * flat steps of the fire's run. Open fires burn at dusk and at night only; by day the ring and the pan lie cold.
 */

export const mapFiresBurn = (phase: SkyPhase): boolean => phase === 'dusk' || phase === 'night';
/** Whether somebody has a lamp lit behind the windows. */
export const mapWindowsLit = mapFiresBurn;

interface MapFire { at: V3; /** How far its light reaches, in metres. */ reach: number; half: number; /** Its light goes up only: the pan is dark below. */ pan: boolean }
const FIRES: readonly MapFire[] = [
  { at: add(onLand(SPOT.fire), [0, 1.6, 0]), reach: 35, half: 6, pan: false },
  { at: PAN_FIRE, reach: 0, half: 4.7, pan: true },
];

/** The four flat steps of the light, as places of the fire's run. */
const LIT_STEPS = [0, 2, 5, 7] as const;
const TURF: ReadonlySet<number> = new Set(F.turf);
/** The light of the fires on what stands round them. */
export function fireShine(pic: Uint8Array, stage: Stage): void {
  const own = new Map<number, number>();
  for (const run of Object.values(F)) run.forEach((c, i) => own.set(c, i / Math.max(1, run.length - 1)));
  for (const fire of FIRES) if (!fire.pan) for (let i = 0; i < pic.length; i++) {
    if (!stage.made[i]) continue;
    const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], to = sub(add(fire.at, [0, 7, 0]), p), far = Math.hypot(...to);
    if (far > fire.reach) continue;
    const x = (i % stage.w) - MAP_ROOM.side, y = Math.floor(i / stage.w) - MAP_ROOM.up, faces = dot(norm(to), [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!]), tone = own.get(pic[i]!) ?? 0.5;
    const light = (1 - far / fire.reach) ** 0.8 * (stage.made[i] === MADE.land ? 0.55 + 0.45 * faces : Math.max(0, 0.25 + 0.75 * faces)) + 0.34 * (tone - 0.42) + 0.12 * (noise2(x / 5, y / 3, 790) - 0.5);
    // four flat steps, their edges broken as a brush leaves them
    const step = Math.floor((light + 0.07 * bayer(x, y)) * 5.4) - 1;
    if (step >= (TURF.has(pic[i]!) ? 0 : 1) && tone > 0.1) pic[i] = F.firelit[LIT_STEPS[Math.min(3, step)]!]!;
  }
}

const GRIDS: readonly { grid: FireGrid; x: number; y: number }[] = FIRES.map(({ at, half }) => {
  const grid = fireGrid(half), [x, y] = seen(MAP_VIEW, at);
  return { grid, x: Math.round(x) - grid.cx, y: Math.round(y) - grid.rim };
});
const ROOM = 10;
/** Each fire's box in the picture, with room above for its sparks. */
export const MAP_FIRE_BOXES = GRIDS.map(({ grid, x, y }) => ({ x, y: y - ROOM, w: grid.w, h: grid.h + ROOM }));
/** The house's fire, so small: few whole tongues, taller, that stand more than they wrap. */
const LOOK: FireLook = { ...FIREPAN_LOOK, tall: 2.7, fat: 0.8, tongues: 4, wrap: 0.3, torn: 0.15, heat: 0.3, sparks: 7 };
const WIND = breeze(0.6 * Math.sign(windWay(0) || 1), 0.4, 7);

/** Lays fire `n` at `t` milliseconds into `out`, a picture of its box. */
export function layMapFire(n: number, t: number, out: Uint8Array): void {
  const { grid } = GRIDS[n]!, { tones, sparks } = windFireAt(t, grid, LOOK, WIND, 31 + n), w = grid.w;
  out.fill(0);
  const tone = (k: number): number => R.ember[Math.min(5, k)]!;
  tones.forEach((k, i) => { if (k) out[i + ROOM * w] = tone(k); });
  laySparks(sparks, grid.rim, (x, y, k) => { const Y = y + ROOM; if (x >= 0 && x < w && Y >= 0 && Y < grid.h + ROOM && !out[Y * w + x]) out[Y * w + x] = tone(k); });
}
