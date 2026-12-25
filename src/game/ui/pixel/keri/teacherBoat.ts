import type { SkyPhase } from '../../../../core/sky/skyPhase';
import type { RgbaArt } from '../PixelObjects';
import { KERI_HOURS, lit } from './keriPalette';

/**
 * The teacher's boat as the map of Keri shows it (ft_1_27.AC2): a small two-masted ship under sail, bow to the right, about as
 * long as a house on the map, so it is found at a glance and hides nothing. A dark hull with a high stern and a lit rail, full
 * cream sails and a red pennant, the red of her scarf. Drawn on single fine pixels, as the map's own things are.
 */
const WIDE = 36, HIGH = 36;
/** The waterline's row: the picture's `y` on the map stands on it. */
export const BOAT_WATERLINE = 32;
const INK = 0x1a1420;
const HULL = [0x3a2430, 0x5a3438, 0x7a4a3c] as const;
const RAIL = 0xc8963c, MAST = 0x5a3c28, PENNANT = 0xc83c34, LANTERN = 0xffd860;
const SAIL = [0xb8a488, 0xe0d0ac, 0xf4ecd4] as const;
const FOAM = 0xd8ecf4;

/** The foam along the waterline: uneven runs on it (`-`) and a pixel under it (`_`). */
const WASH = '-----..___.---------..__..---.____.';

type Put = (x: number, y: number, colour: number) => void;

/** A square sail filled by the wind from the left: its right edge bellies out, its foot and lee side lie in shade. */
function sail(put: Put, x: number, y: number, w: number, h: number, belly: number): void {
  for (let j = 0; j < h; j++) {
    const right = x + w + Math.round(belly * Math.sin((Math.PI * (j + 0.5)) / h));
    for (let i = x; i <= right; i++) put(i, y + j, i === x || i === right || j === 0 || j === h - 1 ? INK : i >= right - 2 || j === h - 2 ? SAIL[0] : i <= x + 2 ? SAIL[2] : SAIL[1]);
  }
}

/** The sails: the lower and the upper of each mast. */
const SAILS = [[7, 14, 8, 8, 2], [9, 7, 5, 6, 2], [17, 12, 9, 11, 3], [19, 4, 6, 7, 2]] as const;

/** The rail's row at column `x` of the hull: high at the stern, low amidships, rising to the bow. */
const rail = (x: number): number => BOAT_WATERLINE - (x < 10 ? 10 : x < 13 ? 8 : 6 + Math.max(0, Math.round((x - 23) * 0.35)));

/** A sail let down at the quay: a roll of cloth tied under its yard. */
function furled(put: Put, x: number, y: number, w: number): void {
  for (let i = x; i <= x + w; i++) for (let j = 0; j < 4; j++) put(i, y + j, j === 0 || j === 3 || i === x || i === x + w ? INK : (i - x) % 3 === 0 ? SAIL[0] : SAIL[3 - j]!);
}

function boat(foam: number, moored: boolean): Map<number, number> {
  const pixels = new Map<number, number>();
  const put: Put = (x, y, colour) => { if (x >= 0 && x < WIDE && y >= 0 && y < HIGH) pixels.set(y * WIDE + x, colour); };
  for (const [x, top] of [[13, 5], [23, 2]] as const) for (let y = top; y < BOAT_WATERLINE - 5; y++) put(x, y, MAST);
  // the bowsprit, and a jib's line to the foremast
  for (let i = 0; i < 6; i++) put(30 + i, BOAT_WATERLINE - 9 - Math.floor(i / 2), INK);
  for (const [x, y, w, h, belly] of SAILS) if (moored) furled(put, x, y, w); else sail(put, x, y, w, h, belly);
  for (const [x, y] of [[24, 0], [25, 0], [26, 1], [27, 1], [24, 1], [25, 1]] as const) put(x, y, PENNANT);
  for (let x = 3; x < 33; x++) {
    const top = rail(x), foot = BOAT_WATERLINE - (x < 5 ? 3 - (x - 3) : x > 28 ? Math.round((x - 28) * 1.3) : 0);
    for (let y = top; y <= foot; y++) {
      const edge = y === top || y === foot || x === 3 || x === 32;
      put(x, y, edge ? INK : y === top + 1 ? RAIL : HULL[y - top < 4 ? 2 : y - top < 6 ? 1 : 0]);
    }
  }
  // the stern's window, lit at night
  for (const x of [6, 8]) put(x, BOAT_WATERLINE - 7, LANTERN);
  for (let x = 1; x < 34; x++) if (WASH[(x + foam * 4) % WASH.length] !== '.') put(x, BOAT_WATERLINE + 1 + (WASH[(x + foam * 4) % WASH.length] === '_' ? 1 : 0), FOAM);
  return pixels;
}

/** The boat's two looks under the hour's light: the foam at its waterline runs along it. `moored`: at the quay, its sails let down. */
export function teacherBoatArt(hour: SkyPhase, moored = false): readonly RgbaArt[] {
  return [0, 1].map((foam) => {
    const rgba = new Uint8Array(WIDE * HIGH * 4);
    for (const [at, colour] of boat(foam, moored)) {
      const shown = colour === LANTERN ? colour : lit(colour, KERI_HOURS[hour]);
      rgba.set([(shown >> 16) & 255, (shown >> 8) & 255, shown & 255, 255], at * 4);
    }
    return { width: WIDE, height: HIGH, rgba };
  });
}
