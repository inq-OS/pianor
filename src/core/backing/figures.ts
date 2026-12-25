/**
 * Styles as rows of signs (ft_1_94): what the bass and the chord hand do in each small step of one, two or four bars, so a new
 * style is a few lines of text and no new code. Pure.
 */
import { isCompound, type Meter } from '../chart/time.ts';

/**
 * One turn of a style. `steps` is how many signs one beat has; bars are parted by `|`.
 *
 * Chords: `X` struck hard and stopped, `x` struck and stopped, `u` a light stroke up, `l` struck lightly and held on to the
 * next stroke, `o` spread slowly and left to ring, `.` nothing. Bass: `r` the root, `t` the third, `f` the fifth, `s` the
 * sixth, `-` held on, `.` nothing.
 */
export interface Figure {
  readonly meter: Meter;
  /** Quarter notes a minute it is at home in, and what plays its chords. `AX-3 provisional:` */
  readonly bpm: number;
  readonly sound: 'nylon' | 'jazz' | 'piano';
  readonly steps: number;
  readonly chords: string;
  readonly bass: string;
  /** What hands beat beside the band: `X` hard, `x` soft, `.` nothing; none where the style has none, or no free recording of it was found. */
  readonly taps?: Readonly<Partial<Record<TapSound, string>>>;
}

/** Hand percussion: clapping hands, an egg shaker, a wooden box drum struck low (also a foot on a wooden floor), two sticks. */
export const TAP_SOUNDS = ['clap', 'shaker', 'box', 'sticks'] as const;
export type TapSound = (typeof TAP_SOUNDS)[number];

export const FIGURES = {
  /** Flamenco rumba: the hand never stops, its hard strokes in three, three and two. */
  rumba: { meter: { num: 4, den: 4 }, bpm: 200, sound: 'nylon', steps: 2, chords: 'XuuXuuXu', bass: 'r--r--f-', taps: { clap: 'X.xX.xX.', box: 'X.....x.' } },
  /** The twelve beats of the solea in four bars of three, hard on 3, 6, 8, 10 and 12. */
  solea: { meter: { num: 3, den: 4 }, bpm: 132, sound: 'nylon', steps: 2, chords: 'x.x.Xu|x.x.Xu|x.X.xu|X.x.Xu', bass: 'r---r-|----r-|..r---|r---r-', taps: { clap: 'x.x.X.|x.x.X.|x.X.x.|X.x.X.' } },
  /** Bossa nova: an even bass, and over it chords that fall on the beat in one bar and beside it in the next. */
  bossa: { meter: { num: 4, den: 4 }, bpm: 136, sound: 'nylon', steps: 2, chords: 'x..x..x.|..x..x..', bass: 'r--rf--f|r--rf--f', taps: { shaker: 'xxXxxxXx', sticks: 'x..x..x.|..x..x..' } },
  /** Tango: four beats walked hard, and the fourth bar in three, three and two. */
  tango: { meter: { num: 4, den: 4 }, bpm: 126, sound: 'piano', steps: 2, chords: 'X.x.X.x.|X.x.X.x.|X.x.X.x.|X..X..X.', bass: 'r.f.r.f.|r.f.r.f.|r.f.r.f.|r--r--f-' },
  /** Klezmer's freylekhs: bass on the beat, chord right after it, and every fourth bar in three, three and two. */
  klezmer: { meter: { num: 4, den: 4 }, bpm: 184, sound: 'piano', steps: 2, chords: '.x.x.x.X|.x.x.x.X|.x.x.x.X|X..X..X.', bass: 'r.f.r.f.|r.f.r.f.|r.f.r.f.|r--r--f-', taps: { box: 'X..x..x.' } },
  /** Valse musette: one long step and two light ones, root and fifth from bar to bar. */
  musette: { meter: { num: 3, den: 4 }, bpm: 176, sound: 'jazz', steps: 2, chords: '..l.l.|..l.l.', bass: 'r-----|f-----' },
  /** A slow French waltz song: as the musette, and every fourth bar one chord spread and left to ring. */
  chanson: { meter: { num: 3, den: 4 }, bpm: 116, sound: 'nylon', steps: 2, chords: '..l.l.|..l.l.|..l.l.|..o...', bass: 'r-----|f-----' },
  /** The Estonian flat-footed waltz. `AX-3 provisional:` weight on one and again on three, as the Nordic pols has it; no source read says it of the Estonian one. */
  labajalg: { meter: { num: 3, den: 4 }, bpm: 138, sound: 'nylon', steps: 2, chords: '..x.X.', bass: 'r---f-', taps: { box: 'X...x.' } },
  /** Choro, as the Brazilian tangos for piano have it: the chords slip in between two even basses. */
  choro: { meter: { num: 2, den: 4 }, bpm: 82, sound: 'nylon', steps: 4, chords: '.x.x..x.', bass: 'r---f---', taps: { shaker: 'XxxXXxxX' } },
  /** Blues shuffle: the bass goes up root, third, fifth and sixth, long and short; the chord answers on two and four. */
  blues: { meter: { num: 12, den: 8 }, bpm: 108, sound: 'jazz', steps: 3, chords: '...X.u...X.u', bass: 'r-rt-tf-fs-s', taps: { shaker: 'x.xX.xx.xX.x' } },
  /** Ragtime's left hand: bass, chord, bass, chord, as even as a march. */
  ragtime: { meter: { num: 2, den: 4 }, bpm: 88, sound: 'piano', steps: 2, chords: '.x.x', bass: 'r.f.' },
  /** Noir jazz: a bass note left alone, and the chord let ring after it. */
  noir: { meter: { num: 4, den: 4 }, bpm: 52, sound: 'piano', steps: 2, chords: '..o.....', bass: 'r-------' },
} as const satisfies Record<string, Figure>;

export type FigureName = keyof typeof FIGURES;
/** In the order they are offered. */
export const FIGURE_NAMES = Object.keys(FIGURES) as [FigureName, ...FigureName[]];
export const isFigure = (feel: string): feel is FigureName => feel in FIGURES;

/** Whether a style can be played in a meter: its own only, for its rhythm is its meter. */
export const fitsFigure = (name: FigureName, meter: Meter): boolean => FIGURES[name].meter.num === meter.num && FIGURES[name].meter.den === meter.den;

export type ChordSign = 'X' | 'x' | 'u' | 'l' | 'o';
export type BassSign = 'r' | 't' | 'f' | 's';
export const STROKES = { X: 'back', x: 'short', u: 'up', l: 'light', o: 'ring' } as const satisfies Record<ChordSign, string>;

export interface FigureHit {
  /** Its step, counted from the start of the track. */
  readonly step: number;
  /** How many steps it lasts. */
  readonly length: number;
}

const rowOf = (row: string): string => row.replaceAll('|', '');
/** A stopped stroke is written this many steps long at most. */
const STOPPED_STEPS = 2;

/** The signs of a row over `total` steps, one turn after another. */
const spread = (row: string, total: number): string => {
  const signs = rowOf(row);
  return signs.repeat(Math.ceil(total / signs.length)).slice(0, total);
};

export function chordHits(figure: Figure, total: number): (FigureHit & { readonly sign: ChordSign })[] {
  const signs = spread(figure.chords, total);
  return [...signs].flatMap((sign, step) => {
    if (sign === '.') return [];
    let next = step + 1;
    while (next < total && signs[next] === '.') next++;
    const rings = sign === 'l' || sign === 'o';
    return [{ step, length: rings ? next - step : Math.min(next - step, STOPPED_STEPS), sign: sign as ChordSign }];
  });
}

export function bassHits(figure: Figure, total: number): (FigureHit & { readonly sign: BassSign })[] {
  const signs = spread(figure.bass, total);
  return [...signs].flatMap((sign, step) => {
    if (sign === '.' || sign === '-') return [];
    let next = step + 1;
    while (next < total && signs[next] === '-') next++;
    return [{ step, length: next - step, sign: sign as BassSign }];
  });
}

/** The beats of a style's hands over `total` steps. */
export function tapHits(figure: Figure, total: number): { readonly step: number; readonly sound: TapSound; readonly hard: boolean }[] {
  return TAP_SOUNDS.flatMap((sound) => [...spread(figure.taps?.[sound] ?? '.', total)].flatMap((sign, step) => (sign === '.' ? [] : [{ step, sound, hard: sign === 'X' }])));
}

/** How many steps of a figure a bar has. */
export const stepsPerBar = (figure: Figure): number => figure.steps * (isCompound(figure.meter) ? figure.meter.num / 3 : figure.meter.num);
