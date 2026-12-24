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

/** The stars: only in the dark part of the sky. */
export function stars(out: Uint8Array, skyRows: number): void {
  starField({ x0: 0, x1: FOOT_W, top: 0, bottom: Math.round(skyRows * STAR_SKY), seed: 33 }, R.star, (x, y, c) => { out[y * FOOT_W + x] = c; });
}

/** A colour some places lighter along its own run, or the colour itself when it has none. */
function lifted(colour: number, by: number): number {
  for (const run of [F.sky, F.zenith]) {
    const k = run.indexOf(colour);
    if (k >= 0) return run === F.zenith ? F.sky[Math.min(F.sky.length - 1, by)]! : run[Math.min(run.length - 1, k + by)]!;
  }
  return colour;
}

/** How much the beam lights the air at a place, from 1 at its root to 0; its edges are straight, its core twice as strong as its rim. */
function beamAt(dx: number, dy: number): number {
  const d = -dx / LAMP.x, off = Math.abs(dy + d * 96) / (7 + d * 30);
  return d <= 0 || off >= 1 ? 0 : (off < 0.5 ? 1 : 0.6) * (1 - 0.62 * d);
}

/**
 * The lamp's light on what is round it: a halo of two flat steps on the bare sky, warm close to the glass, warmth on the eaves'
 * underside and on the rails that face it, and at night the beam, one flat wedge of lit air out over the student's left
 * shoulder (as on the main menu's lantern), warm at its root and cooling outward.
 */
export function lampLight(out: Uint8Array, stage: Stage, phase: SkyPhase): void {
  const night = phase === 'night', reach = night ? 92 : 74;
  for (let y = 0; y < LAMP.y + reach; y++) for (let x = 0; x < LAMP.x + reach; x++) {
    const i = y * FOOT_W + x, dx = x - LAMP.x, dy = y - LAMP.y, rag = 4 * (noise2(Math.atan2(dy, dx) * 7, 3, 733) - 0.5) + 9 * Math.max(0, hash2(x, y, 735) - 0.72), far = Math.hypot(dx, dy * 1.08) + rag, made = stage.made[i]!, part = stage.part[i]!;
    if (made === MADE.none) {
      // the beam's warmth gives out in long streaks along it, never at a line
      const streak = 0.16 * (noise2(dx / 16, (dy - (dx * 96) / LAMP.x) / 2.2, 736) - 0.5), beam = night ? beamAt(dx, dy) : 0, near = far < reach * 0.64;
      if (beam + streak > 0.9) out[i] = R.glow[2]!;
      else if (beam + streak > 0.72 || (night && far < 46)) out[i] = R.glow[1]!;
      else if (night && near) out[i] = R.glow[0]!;
      else if (near || far < reach || beam > 0) out[i] = lifted(out[i]!, Math.max(near ? 5 : far < reach ? 2 : 0, Math.round(9 * beam + 4 * streak)));
    } else if ((part === PART.soffit || part === PART.eave) && stage.n[i * 3 + 1]! < -0.5) out[i] = of(R.ember.slice(1, 4), clamp01(1.1 - far / 46));
    // the upper rail's far bars and the gallery's inner edge look the lamp in the face; on the lower rail only crumbs of it would show, which read as rust
    else if (made === MADE.rail && dy < 36 && far < 72 && Math.abs(dx) > 40 && stage.n[i * 3]! * dx + stage.n[i * 3 + 1]! * dy < 0) out[i] = R.ember[far < 54 ? 2 : 1]!;
    else if (part === PART.floor && stage.n[i * 3 + 1]! > 0.5 && far < 110) out[i] = R.ember[1]!;
  }
}
