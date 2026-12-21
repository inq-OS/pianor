import { z } from 'zod';
import type { DayString } from '../contracts';
import type { Medal } from '../learn/progress';

/**
 * Where a piece stands in Learn's Tempo layer (ft_1_35 rule 17): saved with its learning progress (`LearnProgress.tempo`),
 * optional (d069.3, no save bump). It holds the director's whole state, so a screen restart between runs or leaving the layer
 * loses nothing (rule 2). Imports from `learn/progress.ts` are types only: that module keeps this one's schema. A save from
 * before the climb by error rate (d372) keeps its holds and tempo; its per-bar streaks and pass counts are dropped on read.
 */

/** The director's state (rule 2): the next run is a pass, a fix lap, a walk lap or the final pass; or the session stopped. */
export type DirectorState = 'pass' | 'fix' | 'walk' | 'final' | 'plateau';

/** A fix under way (rule 6): the bar looped, clean laps in a row, laps with a wrong key since the last Wait lap, laps played. */
export interface TempoFix {
  bar: number;
  clean: number;
  wrongLaps: number;
  laps: number;
  /** The next lap is the Wait lap: no click, not judged for time. */
  waitNext: boolean;
}

/** A walk under way (rule 8): the section of written bars looped, the lap's tempo in percent, laps played. */
export interface TempoWalk {
  firstBar: number;
  lastBar: number;
  percent: number;
  laps: number;
}

/**
 * The pass under way (rule 9): where it goes on from, each written bar's playings so far, the bars it fixed, walked and rushed,
 * and its error tally over every playing so far (d372): steps with a wrong key, steps off the beat, a stop (absent: none).
 */
export interface TempoPass {
  from: number;
  /** Per written bar: true while every playing in this pass was clean, even and at tempo; false once one was not; null not played. */
  bars: (boolean | null)[];
  fixed: number[];
  walked: number[];
  rushed: number[];
  wrong?: number;
  off?: number;
  stopped?: true;
}

/** One pass or final-pass run as kept (rule 17): whole numbers. */
export interface TempoTest {
  day: DayString;
  kind: 'pass' | 'final';
  percent: number;
  firstBar: number;
  /** Bars played, and of them clean, even and at tempo. */
  played: number;
  clean: number;
  /** Why the director stopped the run, if it did. */
  stop?: 'fix' | 'walk' | 'rush';
  /** A pass or final pass that counted (rules 5 and 9). */
  counts?: true;
}

export interface TempoProgress {
  /**
   * Per written bar: the highest pass tempo (percent of the written) at which a counted pass had it clean, even and at tempo;
   * 0 none. Never lowered (rule 11). The prizes' bar ticks and the gate's numbers read it.
   */
  held: number[];
  /**
   * Counted passes in a row at the pass tempo (rule 9, d372: within the accuracy lines, no stop); absent none. A complete pass
   * that does not count starts it again, and so does a move of the pass tempo (a step up, a slower step, a recall).
   */
  counted?: number;
  /** The bars missed in the complete passes since the last counted pass: a plateau's sore bars (rule 10); absent none. */
  missed?: number[];
  /** The pass tempo, percent of the piece's first tempo mark (rule 3). */
  pass: number;
  /** The tempo the layer first started at: the pass tempo never goes below it (rule 11). */
  start: number;
  /** The teacher's target for this player and piece, percent; absent 100 (rule 12). */
  target?: number;
  /** The best medal of a counted final pass (rule 13), and the highest target one counted at. */
  medal?: Medal;
  wonAt?: number;
  /** The bars that did not hold at a plateau, kept until they hold (rule 10). */
  sore: number[];
  state: DirectorState;
  current: TempoPass;
  fix?: TempoFix;
  walk?: TempoWalk;
  /** Complete passes in a row with no counted pass (rule 10). */
  flat: number;
  /** After a final pass that did not count: one pass with the click at the target comes first (rule 5). */
  clickFirst?: true;
  /** The day the pass tempo was last lowered: at most one step a day (rule 11). */
  loweredOn?: DayString;
  lastDay: DayString | null;
  tests?: TempoTest[];
}

/** A fresh pass from the first bar over `bars` written bars. */
export function freshPass(bars: number, from = 0): TempoPass {
  return { from, bars: Array.from({ length: bars }, () => null), fixed: [], walked: [], rushed: [] };
}

/** The Tempo progress of a piece of `bars` written bars opened at `percent` (rule 3). */
export function startTempoProgress(bars: number, percent: number): TempoProgress {
  return {
    held: Array.from({ length: bars }, () => 0), pass: percent, start: percent, sore: [],
    state: 'pass', current: freshPass(bars), flat: 0, lastDay: null,
  };
}

const medalSchema = z.enum(['gold', 'silver', 'bronze']);
const count = z.int().nonnegative();
const percent = z.int().positive();
/** A target and the tempo the layer was won at are shares of the written tempo, at most all of it (rule 12). */
const share = percent.max(100);

export const tempoProgressSchema = z.object({
  held: z.array(count),
  counted: count.exactOptional(),
  missed: z.array(count).exactOptional(),
  pass: percent,
  start: percent,
  target: share.exactOptional(),
  medal: medalSchema.exactOptional(),
  wonAt: share.exactOptional(),
  sore: z.array(count),
  state: z.enum(['pass', 'fix', 'walk', 'final', 'plateau']),
  current: z.object({
    from: count, bars: z.array(z.boolean().nullable()), fixed: z.array(count), walked: z.array(count), rushed: z.array(count),
    wrong: count.exactOptional(), off: count.exactOptional(), stopped: z.literal(true).exactOptional(),
  }),
  fix: z.object({ bar: count, clean: count, wrongLaps: count, laps: count, waitNext: z.boolean() }).exactOptional(),
  walk: z.object({ firstBar: count, lastBar: count, percent, laps: count }).exactOptional(),
  flat: count,
  clickFirst: z.literal(true).exactOptional(),
  loweredOn: z.string().min(1).exactOptional(),
  lastDay: z.string().min(1).nullable(),
  tests: z.array(z.object({
    day: z.string().min(1),
    kind: z.enum(['pass', 'final']),
    percent,
    firstBar: count,
    played: count,
    clean: count,
    stop: z.enum(['fix', 'walk', 'rush']).exactOptional(),
    counts: z.literal(true).exactOptional(),
  })).exactOptional(),
});
