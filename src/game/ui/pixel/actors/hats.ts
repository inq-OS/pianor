import type { Look, Mat, P, Shape } from './figureModel';

/**
 * The student's hats (d154): one red hat in several shapes, for the student to choose. Each is told from the outline alone,
 * from the side, from the front and from behind, and sits down on the hair with the brow under it. Points are shares of the
 * head: x of its half width from its middle (forward is right from the side), y of its half height, up.
 */
export type StudentHat = 'stocking' | 'bobble' | 'beret' | 'peaked' | 'souwester' | 'sunhat' | 'kerchief' | 'tricorn';
export const STUDENT_HATS: readonly StudentHat[] = ['stocking', 'bobble', 'beret', 'peaked', 'souwester', 'sunhat', 'kerchief', 'tricorn'];

/** The head a hat is put on: its middle and half sizes, in fine pixels. */
export interface HatHead { readonly c: P; readonly w: number; readonly h: number }
export type HatView = 'side' | 'toward' | 'away';
type Pt = readonly [number, number];

/** What draws on one head, in shares of it. */
function pen({ c, w, h }: HatHead, add: (s: Shape) => void) {
  const at = ([x, y]: Pt): P => [c[0] + w * x, c[1] + h * y];
  return {
    ball: (z: number, mat: Mat, mid: Pt, rx: number, ry: number, more: { band?: number; over?: (x: number) => number } = {}): void => add({
      kind: 'ell', z, mat, c: at(mid), rx: w * rx, ry: h * ry, ...(more.band === undefined ? {} : { band: more.band }),
      ...(more.over ? { clip: (x: number, y: number) => y > c[1] + h * more.over!((x - c[0]) / w) } : {}),
    }),
    roll: (z: number, mat: Mat, a: Pt, b: Pt, r1: number, r2 = r1, band?: number): void => add({ kind: 'cap', z, mat, a: at(a), b: at(b), r1: h * r1, r2: h * r2, ...(band === undefined ? {} : { band }) }),
    cut: (z: number, mat: Mat, pts: readonly Pt[], band?: number): void => add({ kind: 'poly', z, mat, pts: pts.map(at), ...(band === undefined ? {} : { band }) }),
  };
}
type Pen = ReturnType<typeof pen>;

const HATS: Readonly<Record<Exclude<StudentHat, 'stocking'>, Readonly<Record<HatView, (p: Pen) => void>>>> = {
  // a knitted hat with a thick cuff and a bobble of white wool
  bobble: {
    side: ({ ball, roll }) => { ball(7, 'accent', [-0.1, 0.5], 1.08, 0.76, { over: () => 0.2 }); roll(7.1, 'accent', [-1.02, 0.32], [0.8, 0.36], 0.17, 0.16, 1); ball(7.2, 'pale', [-0.16, 1.44], 0.34, 0.28, { band: 4 }); },
    toward: ({ ball, roll }) => { ball(7, 'accent', [0, 0.5], 1.1, 0.76, { over: () => 0.3 }); roll(7.1, 'accent', [-0.96, 0.46], [0.96, 0.46], 0.16, 0.16, 1); ball(7.2, 'pale', [0, 1.46], 0.34, 0.28, { band: 4 }); },
    away: ({ ball, roll }) => { ball(7, 'accent', [0, 0.46], 1.1, 0.80, { over: () => 0.06 }); roll(7.1, 'accent', [-0.98, 0.14], [0.98, 0.14], 0.17, 0.17, 1); ball(7.2, 'pale', [0, 1.46], 0.34, 0.28, { band: 4 }); },
  },
  // a beret pulled over to the back, its stalk on top
  beret: {
    side: ({ ball, roll }) => { roll(6.95, 'accent', [-0.95, 0.34], [0.8, 0.46], 0.12, 0.12, 1); ball(7, 'accent', [-0.24, 0.82], 1.28, 0.44); ball(7.02, 'accent', [-0.98, 0.52], 0.6, 0.36); roll(7.1, 'accent', [-0.3, 1.22], [-0.22, 1.4], 0.09, 0.08, 1); },
    toward: ({ ball, roll }) => { roll(6.95, 'accent', [-0.9, 0.46], [0.9, 0.46], 0.12, 0.12, 1); ball(7, 'accent', [0.18, 0.84], 1.26, 0.42); ball(7.02, 'accent', [0.92, 0.58], 0.56, 0.34); roll(7.1, 'accent', [0.2, 1.22], [0.26, 1.4], 0.09, 0.08, 1); },
    away: ({ ball, roll }) => { ball(7, 'accent', [-0.18, 0.74], 1.28, 0.54); ball(7.02, 'accent', [-0.8, 0.44], 0.62, 0.42); roll(7.1, 'accent', [-0.1, 1.22], [-0.16, 1.4], 0.09, 0.08, 1); },
  },
  // a cap with a stiff peak
  peaked: {
    side: ({ ball, cut, roll }) => { ball(7, 'accent', [-0.08, 0.5], 1.08, 0.76, { over: () => 0.24 }); cut(7.1, 'accent', [[0.5, 0.46], [1.2, 0.42], [1.86, 0.2], [1.8, 0.1], [1.1, 0.2], [0.5, 0.24]], 1); roll(7.1, 'accent', [-0.1, 1.28], [0, 1.28], 0.08, 0.08, 1); },
    toward: ({ ball, cut, roll }) => { ball(7, 'accent', [0, 0.52], 1.1, 0.74, { over: () => 0.34 }); cut(7.1, 'accent', [[-0.84, 0.5], [0.84, 0.5], [1, 0.26], [0.6, 0.16], [-0.6, 0.16], [-1, 0.26]], 1); roll(7.1, 'accent', [-0.05, 1.28], [0.05, 1.28], 0.08, 0.08, 1); },
    away: ({ ball, cut, roll }) => { ball(7, 'accent', [0, 0.46], 1.1, 0.80, { over: () => 0.04 }); cut(7.1, 'hair', [[-0.34, 0.04], [0.34, 0.04], [0.24, 0.3], [-0.24, 0.3]]); roll(7.1, 'accent', [-0.05, 1.28], [0.05, 1.28], 0.08, 0.08, 1); },
  },
  // a fisher's rain hat: a short brim in front, a long one down the neck
  souwester: {
    side: ({ ball, cut }) => { ball(7, 'accent', [-0.06, 0.52], 1.06, 0.74, { over: () => 0.24 }); cut(7.1, 'accent', [[1.5, 0.36], [1.46, 0.24], [0.4, 0.24], [-0.7, 0.04], [-1.5, -0.62], [-1.86, -0.5], [-1.36, 0.16], [-0.8, 0.46], [0.6, 0.46]], 1); },
    toward: ({ ball, cut }) => { ball(7, 'accent', [0, 0.54], 1.06, 0.72, { over: () => 0.3 }); cut(7.1, 'accent', [[-1.5, 0.12], [-0.9, 0.5], [0.9, 0.5], [1.5, 0.12], [1.36, 0.02], [0.8, 0.3], [-0.8, 0.3], [-1.36, 0.02]], 1); },
    away: ({ ball, cut }) => { ball(7, 'accent', [0, 0.54], 1.06, 0.72, { over: () => 0.2 }); cut(7.1, 'accent', [[-0.96, 0.42], [0.96, 0.42], [1.5, 0], [1.1, -0.62], [0.4, -0.78], [-0.4, -0.78], [-1.1, -0.62], [-1.5, 0]], 1); },
  },
  // a summer hat: a round crown, a ribbon of the stripes' colour, a wide soft brim
  sunhat: {
    side: ({ ball, roll }) => { ball(7, 'accent', [-0.08, 0.6], 1.06, 0.66, { over: () => 0.36 }); roll(7.05, 'trim', [-0.86, 0.52], [0.72, 0.56], 0.09); roll(7.1, 'accent', [-1.66, 0.2], [0, 0.42], 0.09, 0.12, 1); roll(7.1, 'accent', [0, 0.42], [1.6, 0.3], 0.12, 0.09, 1); },
    toward: ({ ball, roll }) => { ball(7, 'accent', [0, 0.64], 1.06, 0.62, { over: () => 0.4 }); roll(7.05, 'trim', [-0.82, 0.6], [0.82, 0.6], 0.09); roll(7.1, 'accent', [-1.66, 0.28], [0, 0.44], 0.09, 0.13, 1); roll(7.1, 'accent', [0, 0.44], [1.66, 0.28], 0.13, 0.09, 1); },
    away: ({ ball, roll }) => { ball(7, 'accent', [0, 0.6], 1.06, 0.66, { over: () => 0.2 }); roll(7.05, 'trim', [-0.86, 0.42], [0.86, 0.42], 0.09); roll(7.1, 'accent', [-1.66, 0.12], [0, 0.22], 0.1, 0.16, 1); roll(7.1, 'accent', [0, 0.22], [1.66, 0.12], 0.16, 0.1, 1); },
  },
  // a kerchief tied behind, its two ends hanging
  kerchief: {
    side: ({ ball, cut, roll }) => { ball(7, 'accent', [-0.1, 0.42], 1.1, 0.84, { over: (x) => 0.3 + 0.2 * x }); roll(7.1, 'accent', [-1.04, 0.1], [0.84, 0.48], 0.08, 0.08, 1); cut(6.9, 'accent', [[-1, 0.2], [-1.2, 0.02], [-1.94, -0.28], [-1.7, -0.5]], 1); cut(6.92, 'accent', [[-1, 0.16], [-1.24, 0.06], [-1.6, -0.78], [-1.24, -0.72]], 2); ball(7.12, 'accent', [-1.12, 0.08], 0.2, 0.18); },
    toward: ({ ball, cut, roll }) => { ball(7, 'accent', [0, 0.46], 1.1, 0.8, { over: (x) => 0.42 - 0.14 * Math.abs(x) }); roll(7.1, 'accent', [-1, 0.3], [0, 0.48], 0.08, 0.08, 1); roll(7.1, 'accent', [0, 0.48], [1, 0.3], 0.08, 0.08, 1); cut(5.85, 'accent', [[-0.9, 0.1], [-1.2, 0.1], [-1.66, -0.6], [-1.24, -0.56]], 1); },
    away: ({ ball, cut }) => { ball(7, 'accent', [0, 0.44], 1.1, 0.82, { over: (x) => -0.02 + 0.2 * Math.abs(x) }); cut(7.1, 'accent', [[-0.06, 0.06], [0.1, 0], [-0.3, -0.86], [-0.64, -0.7]], 1); cut(7.12, 'accent', [[-0.1, 0], [0.06, 0.06], [0.62, -0.62], [0.26, -0.8]], 2); ball(7.2, 'accent', [0, 0.06], 0.2, 0.17); },
  },
  // a hat with its brim turned up on three sides, edged in white
  tricorn: {
    side: ({ ball, cut, roll }) => { ball(6.9, 'accent', [-0.05, 0.84], 0.86, 0.5); cut(7.1, 'accent', [[1.9, 0.3], [1.5, 0.66], [0.5, 1.02], [-0.7, 1.08], [-1.5, 0.92], [-1.8, 0.62], [-0.9, 0.26], [0.8, 0.26]], 2); roll(7.15, 'pale', [1.74, 0.42], [0.5, 1], 0.09, 0.09, 4); roll(7.15, 'pale', [0.5, 1], [-0.7, 1.06], 0.09, 0.09, 4); roll(7.15, 'pale', [-0.7, 1.06], [-1.7, 0.72], 0.09, 0.09, 4); },
    toward: ({ ball, cut, roll }) => { ball(6.9, 'accent', [0, 0.9], 0.9, 0.46); cut(7.1, 'accent', [[-1.8, 0.92], [-0.9, 1], [0, 0.66], [0.9, 1], [1.8, 0.92], [1.04, 0.38], [0, 0.18], [-1.04, 0.38]], 2); roll(7.15, 'pale', [-1.7, 0.92], [-0.9, 0.98], 0.09, 0.09, 4); roll(7.15, 'pale', [-0.9, 0.98], [0, 0.64], 0.09, 0.09, 4); roll(7.15, 'pale', [0, 0.64], [0.9, 0.98], 0.09, 0.09, 4); roll(7.15, 'pale', [0.9, 0.98], [1.7, 0.92], 0.09, 0.09, 4); },
    away: ({ ball, cut, roll }) => { ball(6.9, 'accent', [0, 0.84], 0.86, 0.5); cut(7.1, 'accent', [[-1.8, 0.8], [-0.9, 1.1], [0.9, 1.1], [1.8, 0.8], [1.06, 0.1], [-1.06, 0.1]], 2); roll(7.15, 'pale', [-1.7, 0.82], [-0.9, 1.08], 0.09, 0.09, 4); roll(7.15, 'pale', [-0.9, 1.08], [0.9, 1.08], 0.09, 0.09, 4); roll(7.15, 'pale', [0.9, 1.08], [1.7, 0.82], 0.09, 0.09, 4); },
  },
};

/** Puts the hat of `k` on `head`, if it wears one of these. */
export function hatOn(k: Pick<Look, 'headwear'>, head: HatHead, view: HatView, add: (s: Shape) => void): void {
  if (k.headwear in HATS) HATS[k.headwear as keyof typeof HATS][view](pen(head, add));
}

/** Whether a hat lies on the hair at the height `y` (a share of the head's half height): curls there are pressed flat under it. */
export const underHat = (k: Pick<Look, 'headwear'>, y: number): boolean => k.headwear !== 'none' && y > 0.6;
