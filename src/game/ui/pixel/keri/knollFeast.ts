import { KNOLL_FIRE } from '../../../../core/layout/knoll.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { createBitmap } from '../bitmap.ts';
import type { Mote } from '../motes.ts';
import type { Overlay } from '../pack.ts';
import { hash2 } from '../paint/noise.ts';
import { lampsOf, type Lamp } from './fireLight.ts';
import { breeze, fireGrid, FIREPAN_LOOK, laySparks, windFireAt, type FireLook } from './windFire.ts';

/**
 * The knoll's bonfire with somebody around it (ft_1_19.AC16): it burns high in its ring of stones and lights the grass and the people. On a jolly
 * evening (ft_1_82 rule 22) herrings smoked over it hang on a rack of driftwood on the grass. The rack is painted with the picture, in its hour's light; the fire is
 * the house's own (`windFire.ts`), drawn as the game runs. Pure.
 */

/** The painted part of it, as the picture carries it: the rack; the high fire's wood, coals and light (`knollHearth.ts`); where something stands before the flames (1); and the places of the fire's run in the palette. */
export interface KnollFeast { readonly rack: Overlay; readonly ground: Overlay; readonly front: Overlay; readonly ember: readonly number[] }

/** The runs the rack is painted in. */
interface RackRuns { readonly earth: readonly number[]; readonly shingle: readonly number[]; readonly ember: readonly number[]; readonly ink: number }

/** Where the rack stands (fine pixels of the picture): left of the left log, behind nobody's place round the fire. Its feet, how wide and how tall it is. */
export const RACK = { x: 160, y: 187, wide: 44, tall: 47 } as const;

/** A herring hung by its tail, its back away from the fire: a digit is a tone of the fish, dark to light. */
const FISH = ['2...2', '.121.', '..1..', '.122.', '01223', '01233', '01233', '01233', '01233', '01223', '01223', '.122.', '.102.', '..1..'];

/** The rack: two pairs of crossed poles, a pole across them with a sag, and five smoked herrings hung from it, no two at the same height. */
export function paintRack({ earth, shingle, ember, ink }: RackRuns): Overlay {
  const w = RACK.wide + 20, h = RACK.tall + 8, out = createBitmap(w, h), foot = h - 4, left = 10, right = left + RACK.wide;
  const put = (x: number, y: number, c: number): void => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < w && py < h) out.pixels[py * w + px] = c; };
  const pole = (x0: number, y0: number, x1: number, y1: number, thick: number, seed: number, bow = 0): void => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5), flat = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    for (let i = 0; i <= n; i++) {
      const u = i / n, sway = bow * Math.sin(u * Math.PI) + (hash2(Math.floor(u * 5), seed, 1301) - 0.5) * 0.9;
      const x = x0 + (x1 - x0) * u + (flat ? 0 : sway), y = y0 + (y1 - y0) * u + (flat ? sway : 0);
      for (let k = 0; k < thick; k++) {
        // the light side is the one toward the fire, or the top
        const lit = flat ? k === 0 : k === thick - 1, c = lit ? (hash2(i >> 2, seed, 1302) > 0.35 ? shingle[2]! : earth[3]!) : k === 0 && !flat ? earth[0]! : earth[1]!;
        put(flat ? x : x + k, flat ? y + k : y, c);
      }
    }
  };
  // its shade on the grass, away from the fire
  for (const x of [left, right]) for (let dx = -7; dx <= 4; dx++) if (hash2(x + dx, 1, 1303) > 0.2) { put(x + dx, foot + 1, earth[0]!); if (dx < 1) put(x + dx - 1, foot + 2, earth[0]!); }
  const top = foot - RACK.tall + 5;
  for (const [i, x] of [left, right].entries()) {
    pole(x + 6, foot - 3, x - 2, top - 4, 2, 11 + i);
    pole(x - 5, foot, x + 3, top - 5 - i, 3, 21 + i);
  }
  pole(left - 6, top, right + 6, top - 1, 2, 31, 2.4);
  // the hour's own tones; only the side toward the fire is warm
  const tones = [earth[0]!, earth[1]!, earth[3]!, ember[2]!];
  for (let k = 0; k < 5; k++) {
    const x = left + 5 + k * 7.6 + (hash2(k, 2, 1304) - 0.5) * 2, line = 2 + Math.floor(hash2(k, 3, 1304) * 4), y = top + 2 + 2.4 * Math.sin(((x - left) / RACK.wide) * Math.PI);
    for (let i = 0; i < line; i++) put(x + 2, y + i, ink);
    FISH.forEach((row, dy) => [...row].forEach((c, dx) => { if (c !== '.') put(x + dx, y + line + dy, tones[Number(c)]!); }));
  }
  return { x: RACK.x - Math.floor(w / 2), y: RACK.y - foot, frames: [out] };
}

/** The fire: a campfire's tongues stand up and lick, where the firepan's run round their bowl. AX-3 provisional: every number. */
const BLAZE: FireLook = { ...FIREPAN_LOOK, tall: 2.9, fat: 0.42, tongues: 7, wrap: 0.25, wind: 0.45, curl: 1.1, torn: 0.3, sparks: 18 };
const GRID = fireGrid(18);
/** How far up its outermost flames stand: they rise from the sides of a round bed, further into the picture than its middle. */
const ROUND = 5;
/** Where the middle of its foot is: in the ring's middle, behind the near wood and the coals. */
const AT = { x: KNOLL_FIRE.x, y: KNOLL_FIRE.y } as const;
/** How strong its glow in the air is at the hours it burns. */
const GLOW: Readonly<Record<SkyPhase, number>> = { dawn: 0.5, day: 0, dusk: 0.5, night: 0.65 };

/** Its light on whoever is near (`FigureStage.fire`): where from, how far, and how strong by the hour. AX-3 provisional. */
export const blazeLight = (phase: SkyPhase, high = 1): { x: number; y: number; reach: number; strength: number } => ({ x: AT.x, y: AT.y, reach: 170, strength: high * (phase === 'night' ? 1 : phase === 'day' ? 0 : 0.5) });

/** Room for its sparks past the flames' own grid. */
const ROOM = { aside: 10, up: 14 } as const;
/** The box of the picture the fire plays in (fine pixels). */
export const BLAZE_BOX = { x: AT.x - GRID.cx - ROOM.aside, y: AT.y - GRID.rim - ROOM.up, w: GRID.w + 2 * ROOM.aside, h: GRID.h + ROOM.up } as const;

/** A fire's tones let down to `tall` (0 to 1) of their height over its foot, and in toward its middle a little less. */
function sunk(tones: Uint8Array, tall: number): Uint8Array {
  const { w, h, rim, cx } = GRID, out = new Uint8Array(tones.length), wide = 0.4 + 0.6 * tall;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fy = y > rim ? y : Math.round(rim - (rim - y) / tall), fx = Math.round(cx + (x - cx) / wide);
    if (fy >= 0 && fx >= 0 && fx < w) out[y * w + x] = tones[fy * w + fx]!;
  }
  return out;
}

/** Lays the fire as it burns at `t` ms into `out` (its box's pixels), `high` (0 to 1) of its full height, leaning a little the wind's `way`; tells the lamps it is made of, for its glow. What stands before it (`front`) is left clear. */
export function layBlaze(out: Uint8Array, { ember, front }: Pick<KnollFeast, 'ember' | 'front'>, way: number, t: number, high = 1): readonly Lamp[] {
  if (high < 0.05) return [];
  const { tones: full, sparks } = windFireAt(t, GRID, BLAZE, way < 0 ? WIND.left : WIND.right, 7), { w, h } = GRID, { w: wide, h: tall } = BLAZE_BOX;
  const tones = high >= 1 ? full : sunk(full, 0.15 + 0.85 * high);
  for (let x = 0; x < w; x++) {
    const up = ROUND * Math.min(1, Math.abs(x - GRID.cx) / GRID.half) ** 2;
    // the foot goes up the whole way, the tips hardly at all
    for (let y = 0; y < h; y++) { const from = Math.round((y * h) / (h - up)), v = from < h ? tones[from * w + x]! : 0; if (v) out[(y + ROOM.up) * wide + x + ROOM.aside] = ember[v - 1]!; }
  }
  // the near wood, the coals and the near stones stand before it
  const { x: left, y: top, frames: [mask] } = front;
  mask!.pixels.forEach((on, i) => {
    const x = left - BLAZE_BOX.x + (i % mask!.width), y = top - BLAZE_BOX.y + Math.floor(i / mask!.width);
    if (on && x >= 0 && y >= 0 && x < wide && y < tall) out[y * wide + x] = 0;
  });
  if (high > 0.6) laySparks(sparks, GRID.rim, (x, y, tone) => { const px = x + ROOM.aside, py = y + ROOM.up; if (px >= 0 && py >= 0 && px < wide && py < tall) out[py * wide + px] = ember[tone - 1]!; });
  return lampsOf(tones, GRID);
}
const WIND = { left: breeze(-0.3, 0.5, 9), right: breeze(0.3, 0.5, 9) } as const;

/** The strongest a soft light with no bright heart may be (`PixelScene.motes`). */
const FAINT = 0.25;
/** The fire's glow in the air: a soft light round each of its lamps. */
export const blazeGlow = (lamps: readonly Lamp[], phase: SkyPhase): Mote[] =>
  lamps.map((l) => ({ x: AT.x + l.x, y: AT.y + l.y, glow: Math.min(FAINT, GLOW[phase] * 0.4 * l.power), colour: 0xe86a1c, size: 170 }));
