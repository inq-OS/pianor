import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { STAR_SKY, starField } from '../paint/stars.ts';
import type { Stage } from '../paint/stage.ts';
import { F, of, R } from './footInks.ts';
import { FOOT_W, MADE } from './footSet.ts';
import { PART } from './footTower.ts';

/** The lighthouse's lamp at its foot's picture (`footPicture.ts`), and the stars: what the evening and the night add to the day's drawing. */

/** Where the lamp burns in the painted picture, in fine pixels. */
export const LAMP = { x: 320, y: 185 } as const;

/** Whether the lamp burns. */
export const burns = (phase: SkyPhase): boolean => phase === 'dusk' || phase === 'night';

/** A pane with the lamp burning behind it: the flame's white heart, then flat rings of its light, the room's dark roof over them. */
export function litPane(across: number, y: number): number {
  const far = Math.hypot(across * 0.62, (y - 0.42) * 0.9) + 0.07 * (noise2(across * 5, y * 7, 731) - 0.5);
  if (far < 0.12) return R.ember[5]!;
  if (y < 0.05 || y > 0.94) return F.paint[1]!;
  return R.ember[far < 0.34 ? 4 : far < 0.72 ? 3 : 2]!;
}

/** The stars, before the clouds are laid: only in the dark part of the sky. */
export function stars(out: Uint8Array, skyRows: number): void {
  starField({ x0: 0, x1: FOOT_W, top: 0, bottom: Math.round(skyRows * STAR_SKY), seed: 33 }, R.star, (x, y, c) => { out[y * FOOT_W + x] = c; });
}

/** A colour some places lighter along its own run, or the colour itself when it has none. */
function lifted(colour: number, by: number): number {
  for (const run of [F.sky, F.zenith, F.cloud]) {
    const k = run.indexOf(colour);
    if (k >= 0) return run === F.zenith ? F.sky[Math.min(F.sky.length - 1, by)]! : run[Math.min(run.length - 1, k + by)]!;
  }
  return colour;
}

/**
 * The lamp's light on what is round it: a halo of two flat steps on the bare sky, warmth on the eaves' underside, and at
 * night the beam, one flat wedge of lit air out over the student's left shoulder (as on the main menu's lantern).
 */
export function lampLight(out: Uint8Array, stage: Stage, phase: SkyPhase): void {
  const night = phase === 'night', reach = night ? 96 : 74;
  for (let y = 0; y < LAMP.y + reach; y++) for (let x = 0; x < LAMP.x + reach; x++) {
    const i = y * FOOT_W + x, dx = x - LAMP.x, dy = y - LAMP.y, far = Math.hypot(dx, dy * 1.08);
    if (stage.made[i] === MADE.none) {
      const edge = 3 * (noise2(Math.atan2(dy, dx) * 7, 3, 733) - 0.5);
      let by = far + edge < reach * 0.68 ? 5 : far + edge < reach ? 2 : 0;
      if (night && dx < 0) {
        const d = -dx / LAMP.x, mid = LAMP.y - d * 96, half = 7 + d * 30, off = Math.abs(y - mid) / half;
        if (off < 1) by = Math.max(by, Math.round((off < 0.5 ? 9 : 6) * (1 - 0.55 * d) + 0.8 * (hash2(x >> 3, y >> 1, 734) - 0.5)));
      }
      if (by) out[i] = lifted(out[i]!, by);
    } else if ((stage.part[i] === PART.soffit || stage.part[i] === PART.eave) && stage.n[i * 3 + 1]! < -0.5) {
      out[i] = of(R.ember.slice(1, 4), clamp01(1.1 - far / 46));
    }
  }
}
