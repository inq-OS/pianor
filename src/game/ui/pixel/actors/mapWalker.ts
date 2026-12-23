import type { Look, Ramp } from './figureModel';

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
  H: ['accent', 2], C: ['top', 2], l: ['top', 3], R: ['hair', 2], W: ['hair', 3], S: ['skin', 3], T: ['bottom', 1],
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
    const face = k.beard === 'full' && view !== 'away' ? (view === 'side' ? '.WS.' : '.WW.') : FACE[view];
    // a child is a row shorter: the face goes under the hat's edge
    const rows = k.child ? [hatRow(k), '.Cl.', legs] : [hatRow(k), face, '.Cl.', legs];
    const rgba = new Uint8Array(WIDE * HIGH * 4);
    rows.forEach((row, y) => [...row].forEach((letter, x) => {
      if (letter === '.') return;
      const [material, tone] = COLOUR[letter]!;
      const colour = (k.ramps[material] as Ramp)[tone]!;
      rgba.set([(colour >> 16) & 255, (colour >> 8) & 255, colour & 255, 255], ((HIGH - rows.length + y) * WIDE + x) * 4);
    }));
    return { w: WIDE, h: HIGH, rgba };
  });
}
