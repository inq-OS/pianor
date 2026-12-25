import type { SkyPhase } from '../../../../core/sky/skyPhase';
import { KERI_HOURS, lit } from '../keri/keriPalette';
import type { RgbaArt } from '../PixelObjects';
import { lookFromFeatures } from './features';
import { FIGURE_GRID } from './figure';
import type { Look } from './figureModel';

/**
 * The tiny walker for the map: a handful of blocks on MI2's grid, as the first game's map has its hero (about two pixels
 * by four on a 320-wide screen), so a person is a moving speck beside the houses and never hides one. One row is the hat
 * or the hair, one the face, one the coat and one the legs: the hat and the coat tell who it is.
 */
export type WalkerView = 'side' | 'toward' | 'away';

/** Blocks: the body is the two middle columns, a brim reaches one to each side. */
const WIDE = 4;
const HIGH = 4;
/** The steps of one walk: the legs apart, the legs together. */
export const WALKER_FRAMES = 2;

export interface WalkerFrame {
  readonly w: number;
  readonly h: number;
  /** RGBA, one pixel a block. */
  readonly rgba: Uint8Array;
}

type Tone = readonly [keyof Look['ramps'], number];
const COLOUR: Readonly<Record<string, Tone>> = {
  H: ['accent', 2], C: ['top', 2], l: ['top', 3], R: ['hair', 2], W: ['hair', 3], S: ['skin', 3], T: ['bottom', 1], t: ['trim', 3],
};

const FACE: Readonly<Record<WalkerView, string>> = { side: '.RS.', toward: '.SS.', away: '.RR.' };
const LEGS: Readonly<Record<WalkerView, readonly [string, string]>> = {
  side: ['.TT.', '..T.'],
  toward: ['.T..', '..T.'],
  away: ['..T.', '.T..'],
};

function hatRow(k: Look): string {
  if (k.headwear === 'brimhat') return 'HHHH';
  if (k.headwear === 'cap' || k.headwear === 'papercap') return '.CC.';
  return k.headwear === 'none' ? (k.hair === 'none' || k.hair === 'bald' ? '.SS.' : '.RR.') : '.HH.';
}

/** The two steps of a person walking on the map, one pixel a block, the feet on the last row; facing right from the side. */
export function walkerFrames(k: Look, view: WalkerView): WalkerFrame[] {
  return LEGS[view].map((legs) => {
    const face = view === 'away' && k.neckwear === 'scarf' ? '.tt.' : k.beard === 'full' && view !== 'away' ? (view === 'side' ? '.WS.' : '.WW.') : FACE[view];
    // a child is a row shorter: the face goes under the hat's edge
    const rows = k.child ? [hatRow(k), '.Cl.', legs] : [hatRow(k), face, '.Cl.', legs];
    const rgba = new Uint8Array(WIDE * HIGH * 4);
    rows.forEach((row, y) => [...row].forEach((letter, x) => {
      if (letter === '.') return;
      const [material, tone] = COLOUR[letter]!;
      const colour = k.ramps[material][tone]!;
      rgba.set([(colour >> 16) & 255, (colour >> 8) & 255, colour & 255, 255], ((HIGH - rows.length + y) * WIDE + x) * 4);
    }));
    return { w: WIDE, h: HIGH, rgba };
  });
}

/** A person's two steps on the map in a view (ft_1_24.AC5), on the fine grid and under the hour's light. */
export function mapWalkerFrames(features: Readonly<Record<string, string>>, hour: SkyPhase, view: WalkerView = 'side'): readonly RgbaArt[] {
  return walkerFrames(lookFromFeatures(features), view).map((f) => {
    const g = FIGURE_GRID, width = f.w * g, height = f.h * g, rgba = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const from = (Math.floor(y / g) * f.w + Math.floor(x / g)) * 4;
        if (!f.rgba[from + 3]) continue;
        const shown = lit((f.rgba[from]! << 16) | (f.rgba[from + 1]! << 8) | f.rgba[from + 2]!, KERI_HOURS[hour]);
        rgba.set([(shown >> 16) & 255, (shown >> 8) & 255, shown & 255, 255], (y * width + x) * 4);
      }
    return { width, height, rgba };
  });
}
