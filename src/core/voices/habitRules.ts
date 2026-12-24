/** The numbers of the habits (`habits.ts`, ft_1_82 rule 20) and what all of them are made with. Pure. */
import { pitchClass } from '../chart/pitch.ts';
import type { Random } from '../random.ts';
import type { FigureNote } from './figure.ts';
import type { HabitNow } from './habitNames.ts';

/** `AX-3 provisional:` all of it, by the blind boards (ft_1_82); the grace notes by what fiddlers were counted to do. Seconds, half steps and shares of the tune's loudness. */
export const HABIT_RULES = {
  /** How often a habit is heard where it could be, from one of few words to one of many. */
  often: [0.4, 0.85],
  /** A tune begins plain and gathers habits: its first line, its second, and the later ones. */
  grows: [0.55, 0.9, 1.15],
  /** The tune's last note is heard this long before anything goes on from it. */
  alone: 0.9,
  /** Two notes a half step apart rub when they sound together this long. */
  rub: 0.15,
  /** A note so long is the chord's. */
  long: 1.2,
  drone: { strings: [55, 62, 69, 76], under: 3, furthest: 17, level: 0.42 },
  /** Quick notes: `least` is how long a note is that takes one, `most` how many of them there are in a phrase, `each` how likely each is. */
  turn: { least: 0.45, grace: 0.09, most: 1, each: 0.6 },
  trill: { least: 1, shake: 0.08, times: 3, most: 1, each: 0.8 },
  /** Out of the note before, the likelier the wider the way: a step, the same key again, a leap. From a step below two times in three. */
  grace: { before: 0.09, least: 0.3, most: 3, step: 0.15, again: 0.35, leap: 0.45, below: 0.67, level: 0.7 },
  /** Leans on the note a step above for a share of the tune's, no longer than so many seconds. */
  lean: { least: 0.9, share: 0.4, longest: 0.5, most: 1, each: 0.7, after: 0.82 },
  pass: { before: 0.16, least: 0.4, most: 2, each: 0.6, level: 0.75 },
  tongue: { least: 0.7, stroke: 0.14, most: 1, each: 0.7 },
  bend: { least: 0.6, by: 1, most: 1, each: 0.8 },
  thirds: { rests: 0.6, level: 0.6, apart: [3, 4, 8, 9] },
  /** A chord beneath a held note: so far apart at least, so long, so loud. */
  beats: { apart: 0.34, waits: 1.1, most: 6 },
  dance: { length: 0.2, level: 0.42 },
  vamp: { length: 0.15, level: 0.38 },
  chatter: { waits: 1.7, after: 0.6, strokes: 4, every: 0.2, length: 0.14, level: 0.36 },
  octave: { least: 0.8, level: 0.5 },
  slide: { least: 0.6, most: 2 },
  call: { high: 0.15, low: 0.3, every: 0.58, level: 0.7 },
  pipe: { every: 0.46, length: 0.22, times: [2, 4], level: 0.6 },
  run: { step: [0.16, 0.24], notes: [4, 6], ends: 0.7, level: 0.72 },
  climb: { step: [0.24, 0.34], notes: [3, 5], ends: 0.9, level: 0.6 },
  echo: { notes: 3, level: 0.5, quicker: 0.9, ends: 0.6 },
  fade: { every: 0.85, levels: [0.6, 0.36], ends: 0.5 },
  roll: { spread: 0.07, level: 0.5, most: 9, past: 12 },
  sweep: { step: [0.13, 0.2] },
  broken: { step: [0.38, 0.5] },
  /** Along all the strings into the tune's longest note. */
  stream: { step: 0.06, notes: [5, 7], level: 0.42, before: 0.8 },
  sparkle: { after: 0.8, every: [0.34, 0.48], notes: [3, 5], from: 3, to: 16, level: 0.42 },
  spread: { step: 0.1, level: 0.5 },
  toll: { every: 2.4, level: 0.45 },
  thumb: { apart: 0.5, level: 0.55, finger: 0.4 },
} as const;

/** The tune a habit is laid round, and where it stands. */
export interface Round {
  readonly habits: readonly HabitNow[];
  /** `manner.talk`: one of many words adds more. */
  readonly talk: number;
  /** Which line of its tune it is, from 0. */
  readonly line: number;
  /** The scale over the chord, the lowest note first; those of it that can be held; and of these the root, the third and the fifth, of which chords and runs are made. */
  readonly scale: readonly number[];
  readonly held: readonly number[];
  readonly plain: readonly number[];
  /** The chord's bass, in any octave. */
  readonly bass: number;
  readonly seconds: number;
  /** When each beat of the phrase falls, the first at 0, on to the end of the time there is. */
  readonly beats: readonly number[];
  /** The tune is somebody else's and played as it is: nothing is put into it, only under and after it. */
  readonly borrowed: boolean;
  /** Thirds go along from the beginning, not only toward the end. */
  readonly whole?: boolean;
}

/** A phrase with the habits put to it, and which those were. */
export interface Dressed {
  readonly notes: FigureNote[];
  readonly did: readonly string[];
}

export const between = ([a, b]: readonly [number, number], share: number): number => a + (b - a) * share;
export const endOf = (n: FigureNote): number => n.at + n.length;
/** Whether two notes lie a half step apart, in any octave. */
const besides = (a: number, b: number) => [1, 11].includes(pitchClass(a - b));

/** How often a habit this likely is heard in this phrase. */
export const chanceOf = ({ likely }: HabitNow, { talk, line }: Pick<Round, 'talk' | 'line'>): number =>
  Math.min(1, between(HABIT_RULES.often, talk) * likely * HABIT_RULES.grows[Math.min(line, HABIT_RULES.grows.length - 1)]!);

/** At most one of `habits`, the likelier sooner, and another where that one has no room; `make` gives null then. */
export function oneOf<T>(habits: readonly HabitNow[], round: Pick<Round, 'talk' | 'line'>, make: (habit: HabitNow['is']) => T | null, random: Random): { readonly is: HabitNow['is']; readonly made: T } | null {
  if (habits.length === 0 || !random.chance(Math.max(...habits.map((h) => chanceOf(h, round))))) return null;
  for (let left = [...habits]; left.length > 0;) {
    const { is } = random.weighted(left.map((h) => [h, h.likely] as const));
    const made = make(is);
    if (made !== null) return { is, made };
    left = left.filter((h) => h.is !== is);
  }
  return null;
}

/** `added` without what would rub against the tune: a note is let go when one of the tune's a half step from it comes, and not begun under one. */
export function clearOf(tune: readonly FigureNote[], added: readonly FigureNote[]): FigureNote[] {
  let before = true;
  return added.flatMap((n) => {
    const slur = n.slur && before;
    const against = tune.filter((t) => besides(t.midi, n.midi) && t.at < endOf(n) && endOf(t) > n.at);
    const until = Math.min(endOf(n), ...against.map((t) => t.at + HABIT_RULES.rub));
    before = !against.some((t) => t.at <= n.at && endOf(t) - n.at > HABIT_RULES.rub) && until - n.at >= 0.1;
    return before ? [{ ...n, length: until - n.at, slur }] : [];
  });
}
