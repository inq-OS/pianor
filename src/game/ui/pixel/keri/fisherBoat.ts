import type { SkyPhase } from '../../../../core/sky/skyPhase';
import type { RgbaArt } from '../PixelObjects';
import { KERI_HOURS, lit } from './keriPalette';

/**
 * The fisherman's rowing boat as the map of Keri shows it: tarred, high at both ends, seen a little from above with its thwarts
 * and its oars laid in it, as `rowBoat.ts` paints it at the docks. Drawn on single fine pixels, bow to the right.
 */
const HULL = [
  '..................K.',
  '.KK..............KRK',
  '.KRKK.........KKKRK.',
  '..KRRKKKKKKKKKRRRK..',
  '..KRITTIIIITTIIRRK..',
  '..KHROOOOOOOOOORHK..',
  '...KHHRRRRRRRRHHK...',
  '....KhHHhHHhHHhK....',
  '.....KKKKKKKKKK.....',
];
/** Afloat: broken foam along the waterline, in two looks. */
const WASH = ['...FF.FFFF.FF.FFF...', '....F..FF..FFFF.FF..'] as const;
/** Drawn up: its shade on the stones. */
const SHADE = '..SSSSSSSSSSSSSS....';
const COLOURS: Readonly<Record<string, number>> = {
  K: 0x1a1420, R: 0xb08860, I: 0x2c2024, T: 0x8c6a48, O: 0xe0cca0, H: 0x5c4238, h: 0x443030, F: 0xd8ecf4, S: 0x4c4256,
};
/** The waterline's row: the picture's `y` on the map stands on it. */
export const FISHER_WATERLINE = HULL.length - 1;

/** The boat's looks under the hour's light: two afloat, its foam changing, or the one drawn up on the shore. */
export function fisherBoatArt(hour: SkyPhase, ashore: boolean): readonly RgbaArt[] {
  return (ashore ? [SHADE] : WASH).map((foot) => {
    const rows = [...HULL, foot], width = foot.length, rgba = new Uint8Array(width * rows.length * 4);
    rows.forEach((row, y) => [...row].forEach((mark, x) => {
      if (mark === '.') return;
      const c = lit(COLOURS[mark]!, KERI_HOURS[hour]);
      rgba.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (y * width + x) * 4);
    }));
    return { width, height: rows.length, rgba };
  });
}
