import { z } from 'zod';
import { MIDI_MAX } from '../chart/midi';
import { storedDaySchema, storedPercentSchema } from '../contracts';

/**
 * The practice log (core_10, d092; profile v16 on): one entry for every bar of every play, whole piece or section, so the
 * analysis (per-bar heat, the progress graph, the weakest sections, the proposed start tempo, part stars) is a pure function
 * of this one list. Plays of a section are marked by `section` and never count towards the piece stats (core_04), which stay
 * folded from `attempts`. A miss is keyed by its musical address (bar, tick in the bar, track, midi), not by a note index, so
 * editing a piece elsewhere does not throw the history away.
 */

const count = z.int().nonnegative();

/** A note that was not right the first time (a wrong key before it, or in Tempo mode no press in time), by musical address. */
export const barMissSchema = z.object({
  /** Ticks from the start of the bar (480 per quarter note). */
  tick: count,
  track: z.string().min(1),
  midi: z.int().min(0).max(MIDI_MAX),
});

export type BarMiss = z.infer<typeof barMissSchema>;

/**
 * One hand's share of a bar (core_12.AC2): its notes, how many were right the first time, and in Tempo mode how many
 * were on time and the signed onset deviation of every note it pressed in time, as count, sum and sum of squares in ticks
 * (so the mean and spread over any run of bars are exact). Absent in older saves (no version step, d069.3).
 */
export const handBarSchema = z.object({
  notes: count,
  firstTry: count,
  /** Tempo mode: notes pressed on time. */
  onTime: count.exactOptional(),
  /** Tempo mode: onset deviations of the notes pressed in time, in ticks at the written tempo (positive = late). */
  onsets: z.object({ n: count, sum: z.int(), sumSq: count }).exactOptional(),
  /**
   * Wait mode: the interval error of each step's first key against the step before (the judge's `intervalErrorMs`, positive =
   * late), as count, sum and sum of squares in whole milliseconds (d069.3: absent in older saves and in Tempo mode).
   */
  intervals: z.object({ n: count, sum: z.int(), sumSq: count }).exactOptional(),
});

export type HandBar = z.infer<typeof handBarSchema>;

/**
 * The wrong keys of a bar by the judge's reason (core_14 slice 2, program-curriculum section 5): wrong octave, neighbour key,
 * wrong letter. Only reasons that happened are kept; absent in a bar with no wrong key and in older saves (d069.3).
 */
export const barReasonsSchema = z.object({
  'wrong-octave': z.int().positive().exactOptional(),
  'neighbour-key': z.int().positive().exactOptional(),
  'wrong-letter': z.int().positive().exactOptional(),
}).strict();

export type BarReasons = z.infer<typeof barReasonsSchema>;

/** One bar of one play. `bar` counts from 0 in the whole piece, also when only a section was played. */
export const barPlaySchema = z.object({
  /** When the bar was finished (ISO 8601). */
  at: z.string().min(1),
  pieceId: z.string().min(1),
  bar: count,
  /** Notes the player had to play in the bar, and how many were right the first time. */
  notes: count,
  firstTry: count,
  /** Tempo mode: the timing score of the bar, 0 to 100 (missed notes as 0); null in Wait mode. */
  timing: z.int().min(0).max(100).nullable(),
  mode: z.union([z.literal('wait'), z.literal('tempo')]),
  /** The speed as a percent of the written tempo. */
  tempoPercent: storedPercentSchema,
  /** null for a play of the whole piece; for a section play its first and last bar (0-based, inclusive). */
  section: z.object({ first: count, last: count }).nullable(),
  misses: z.array(barMissSchema),
  /** Tempo mode with hold grading: the bar's notes let go too early (core_01 slice f, d093); absent in Wait mode, without hold grading and in older saves. */
  short: count.exactOptional(),
  /** Where the student stopped before a note and then played it right (core_10 rule 5): the note's ticks from the start of the bar; absent with none and in older saves (d069.3). */
  stops: z.array(count).min(1).exactOptional(),
  /** Per hand (core_12.AC2): from the chart track's hand; absent in older saves and in a bar for two hands that a learning run stopped in. */
  hands: z.object({ LH: handBarSchema.exactOptional(), RH: handBarSchema.exactOptional() }).exactOptional(),
  /** The bar's wrong keys by reason (core_14 slice 2); absent with none and in older saves (d069.3). */
  reasons: barReasonsSchema.exactOptional(),
  /** Played by the power user's auto-player (ft_1_57): kept like real play, marked so it can be told apart; absent otherwise. */
  auto: z.literal(true).exactOptional(),
});

export type BarPlay = z.infer<typeof barPlaySchema>;

/**
 * A whole play of a piece folded into one entry (core_12): kept when the oldest bars of a run that began at the first bar
 * are dropped by the cap (`appendBarPlays`), so the evaluator's window never loses a play to the bar cap. `lastBar` says how
 * far the run went: it is a whole play only when that is the piece's last bar (read with the piece's bar count).
 */
export const playSummarySchema = z.object({
  /** When the run's last bar was finished (ISO 8601). */
  at: z.string().min(1),
  pieceId: z.string().min(1),
  mode: z.union([z.literal('wait'), z.literal('tempo')]),
  tempoPercent: storedPercentSchema,
  lastBar: count,
  notes: count,
  firstTry: count,
  /** Notes on time (Tempo mode, `barOnTime`); 0 in Wait mode. Fractional only from bars kept before the hands. */
  onTime: z.number().min(0),
  /** Every note right the first time and no wrong key (a clean play). */
  clean: z.boolean(),
  /** Times the run went back to an earlier bar (not the first) and played on from there. */
  restarts: count,
  /** Per hand, summed over the bars; absent when a bar had no per-hand shares. */
  hands: z.object({ LH: handBarSchema.exactOptional(), RH: handBarSchema.exactOptional() }).exactOptional(),
  /** A bar of the play was the power user's auto-player's (ft_1_57); absent otherwise. */
  auto: z.literal(true).exactOptional(),
});

export type PlaySummary = z.infer<typeof playSummarySchema>;

/**
 * The first play of a bar on a day (core_22 rule 22): nothing practised that day helped it, so it says what the student keeps.
 * Kept when the cap drops the bar play it was; those still among the bars are read from them (`coldBarsOf`).
 */
export const coldBarSchema = z.object({
  /** When the bar was finished (ISO 8601). */
  at: z.string().min(1),
  pieceId: z.string().min(1),
  bar: count,
  notes: count,
  /** Notes right the first time; all of them, and no wrong key, is a clean bar. */
  firstTry: count,
  /** Played by this hand alone; absent for both hands, or in a play kept before the hands. */
  hand: z.enum(['LH', 'RH']).exactOptional(),
  /** How it was played, as in `barPlaySchema`: right at half speed is not right at full speed. Absent in older saves (d069.3). */
  mode: z.union([z.literal('wait'), z.literal('tempo')]).exactOptional(),
  tempoPercent: storedPercentSchema.exactOptional(),
  /** Tempo mode: the bar's timing score, 0 to 100; absent in Wait mode and in older saves. */
  timing: z.int().min(0).max(100).exactOptional(),
  /** How often the bar was played that day, this play included: in the save those the cap dropped, from `coldBarsOf` all of them. Absent in older saves. */
  plays: z.int().positive().exactOptional(),
});

export type ColdBar = z.infer<typeof coldBarSchema>;

export const practiceLogSchema = z.object({
  bars: z.array(barPlaySchema),
  /** First plays of a day whose bars the cap dropped (core_22 rule 22); absent in older saves and while none were dropped (d069.3). */
  coldBars: z.array(coldBarSchema).exactOptional(),
  /** Whole plays whose bars the cap dropped (core_12); absent in older saves and while none were dropped (d069.3). */
  wholePlays: z.array(playSummarySchema).exactOptional(),
  /** By local day, the practice time (ms) that went from the bars with those the cap dropped (`practiceTime.ts`); absent in older saves and while none were dropped (d069.3). */
  droppedMs: z.record(storedDaySchema, z.int()).exactOptional(),
  /** By piece, the local days whose bar plays the cap dropped, so the days practised never fall (`practiceDays.ts`); absent in older saves and while none were dropped (d069.3). */
  droppedDays: z.record(z.string().min(1), z.array(storedDaySchema)).exactOptional(),
});

export type PracticeLog = z.infer<typeof practiceLogSchema>;

/** The log of a player who has not practised yet (and of a migrated older save). */
export const EMPTY_PRACTICE_LOG: PracticeLog = { bars: [] };

/** The bar plays of one piece, in the order they were kept (core_10). Pure: the log is not changed. */
export function piecePlays(log: PracticeLog, pieceId: string): BarPlay[] {
  return log.bars.filter((play) => play.pieceId === pieceId);
}

/** The most bar plays kept per piece; older ones go first (the save must not grow without end). Provisional (AX-3). */
export const MAX_BAR_PLAYS_PER_PIECE = 600;

/** The most play summaries kept per piece, newest first; far above the evaluator's window of 10. Provisional (AX-3). */
export const MAX_PLAY_SUMMARIES_PER_PIECE = 300;

/** The most dropped first plays kept per piece, newest first: a month of a twenty-bar piece played daily. Provisional (AX-3). */
export const MAX_COLD_BARS_PER_PIECE = 600;
