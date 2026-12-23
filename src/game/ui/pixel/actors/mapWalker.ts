import type { SkyPhase } from '../../../../core/sky/skyPhase';
import { KERI_HOURS, lit } from '../keri/keriPalette';
import type { RgbaArt } from '../PixelObjects';
import { lookFromFeatures } from './features';
import type { Look, Ramp } from './figureModel';

/**
 * A person as small as the map of Keri shows one (ft_1_24.AC5), walking to the right: two looks, a stride and the feet
 * together, on the fine grid, in the colours of its own figure, under the hour's light. The feet stand on the middle of the bottom
 * row. TODO(painter, R3): the painter's own small walker, in a look for each figure.
 */
const STRIDE = `
...hhh...
..hhhhH..
..kSSs...
..kSss...
...Ss....
..tTTtt..
.tTTTttt.
.tTTTtts.
.sTTTtt..
..TTttt..
..bbBB...
.bbb.BB..
.bb...BB.
ff....ff.`;
const PASS = `
...hhh...
..hhhhH..
..kSSs...
..kSss...
...Ss....
..tTTtt..
..tTTttt.
..tTTttt.
..tTTsst.
..TTttt..
..bbBB...
..bbBB...
...bBB...
...fff...`;

/** The ramp and the tone each letter stands for. */
function colours({ ramps, headwear }: Look): Record<string, number> {
  const tone = (r: Ramp, k: 1 | 2 | 3) => r[k], hat = headwear === 'none' ? ramps.hair : headwear === 'brimhat' ? ramps.trim : ramps.accent;
  return {
    h: tone(hat, 2), H: tone(hat, 1), k: tone(ramps.hair, 1), S: tone(ramps.skin, 3), s: tone(ramps.skin, 2), T: tone(ramps.top, 3), t: tone(ramps.top, 2),
    b: tone(ramps.bottom, 2), B: tone(ramps.bottom, 1), f: tone(ramps.feet, 1),
  };
}

function picture(rows: readonly string[], ink: Readonly<Record<string, number>>, hour: SkyPhase): RgbaArt {
  const width = rows[0]!.length, rgba = new Uint8Array(width * rows.length * 4);
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    const colour = ink[letter];
    if (colour === undefined) return;
    const shown = lit(colour, KERI_HOURS[hour]);
    rgba.set([(shown >> 16) & 255, (shown >> 8) & 255, shown & 255, 255], (y * width + x) * 4);
  }));
  return { width, height: rows.length, rgba };
}

export function mapWalkerFrames(features: Readonly<Record<string, string>>, hour: SkyPhase): readonly [RgbaArt, RgbaArt] {
  const ink = colours(lookFromFeatures(features));
  const frame = (art: string) => picture(art.trim().split('\n'), ink, hour);
  return [frame(STRIDE), frame(PASS)];
}
