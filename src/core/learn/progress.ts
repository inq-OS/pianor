import type { DayString } from '../contracts';
import type { BarPlay } from '../progression/practiceLog';
import { z } from 'zod';
import type { Chart } from '../chart';
import { slipLines } from './accuracy';
import { isLongStep, LEARN_HANDS, LEARN_RULES, learnUnits, oneHandOnly, type LearnHands, type LearnStep, type LearnStepKind, type LearnStepSize } from './plan';
import { TEMPO_RULES, type RunTempo } from './tempo';
import { defaultLaneLook, LANE_LIMITS, type LaneLook } from '../layout/beatLane';
import { pulseProgressSchema, type PulseProgress } from './pulse';
import { tempoProgressSchema, type TempoProgress } from '../autotrain/progress';
import { performanceProgressSchema, type PerformanceProgress } from './performance';
import { lapSettingsSchema } from '../transport/lapStreak';
import { failedRunsSchema, missedNotesSchema, noteLoopSchema, withoutLoop, type FailedRuns, type MissedNote, type NoteLoop } from './noteLoop';
import { spotsSchema, type Spot } from './spots';
import { rowsAfter, stepRowSchema, type StepRow } from './stepRows';
import { mendProgressSchema, type MendProgress } from './mendProgress';
import { slipProgressSchema, type SlipProgress } from './slipProgress';
import { touchProgressSchema, type TouchProgress } from './touchQuest';
import { CALL_MOST } from '../navigation/pianoNavigation';
import { AUTOTRAIN_AIDS, AUTOTRAIN_BOUNDS, type AutotrainNumber } from '../autotrain/rules';

/**
 * Where a player is in learning one piece (ft_1_32.AC2), and what that has earned (AC4). Pure. Saved per player and piece
 * from slice 2 on; the plan is made again from the chart each time, so the progress keeps only its place in it.
 */
export interface LearnProgress {
  /** Index of the current step of the plan; the plan's length once the piece is learned. */
  step: number;
  /** Runs of the current step that counted (only a step needing more than one run counts them). */
  wholeStreak: number;
  /** The recall check is due: the step before is played once, perfectly, before the current one. */
  recall: boolean;
  /** The last run had note names shown: the next one is played with them hidden. */
  confirm: boolean;
  /** Runs of the current step that did not count, or counted with wrong keys (d300): they set its medal. */
  misses: number;
  /** The medal of every finished step, by step index. */
  medals: Medal[];
  /**
   * The day each medal of `medals` was won, by the same step index, so the trend of a step can be read back (d069.3: absent in
   * progress kept before the field; a medal won before it has null).
   */
  medalDays?: (DayString | null)[];
  /** The day of the last run, or null before the first. */
  lastDay: DayString | null;
  /**
   * The tempo the student kept (BPM) in each measured run that counted, in order: the confirmation plays and the whole runs
   * (`runTempo`). Their median is the piece's baseline tempo (`baselineBpm`). Absent before the first.
   */
  bpm?: number[];
  /** Measured runs of the current step whose notes were right enough but the pace uneven, asked again (`TEMPO_RULES.asks`). Absent: none. */
  unsteady?: number;
  /**
   * What every measured run with its notes right enough showed (ft_1_32.AC8), oldest first, the latest `MAX_LEARN_TESTS`: also the
   * uneven ones that were asked again, so the stats show the way to an even pace. Absent before the first.
   */
  tests?: LearnTest[];
  /**
   * The bars a step added when this piece's learning began (`LearnSettings.stepBars`): the plan is made with it until the
   * piece is learned, so `step` and `medals` keep pointing at the same steps when the setting changes. Absent: 1, the only
   * step size offered before the field.
   */
  stepBars?: LearnStepSize;
  /**
   * The plan of this piece has hands-apart steps (`learnPlan`'s `handsApart`, ft_1_32 rule 13). Absent: no, as in every
   * piece begun before the field, so its step index keeps pointing at the same steps.
   */
  handsApart?: boolean;
  /**
   * How the hands come in, as this piece's learning began (`LearnHands`, rule 13). Absent: as `handsApart` says (bar or
   * together), as in every piece begun before the field. An optional field, no version bump (d069.3).
   */
  hands?: LearnHands;
  /** When the piece was learned (ISO 8601): only plays after it raise a bar to gold (`goldenBars`). Absent before, and in progress kept before the field. */
  learnedAt?: string;
  /** When it was learned the first time, kept once a piece learned again is finished anew (ft_1_36 rule 15). Absent: `learnedAt` is the first. No version bump (d069.3). */
  firstLearnedAt?: string;
  /**
   * The clef the piece had won when its learning began again (`relearn`, ft_1_32.AC24): the book keeps it while the piece is
   * learned again, and the clef never goes lower than it. Absent: the piece was never learned again.
   */
  clef?: Medal;
  /** Where the piece stands in Learn's second layer, Pulse (ft_1_64 rule 13). Absent before its first run; no version bump (d069.3). */
  pulse?: PulseProgress;
  /** Where the piece stands in Learn's Tempo layer, the Autotrainer (ft_1_35 rule 17). Absent before it opened; no version bump (d069.3). */
  tempo?: TempoProgress;
  /** Where the piece stands in Learn's fourth stage, Performance (ft_1_67 rule 12). Absent before its first run; no version bump (d069.3). */
  performance?: PerformanceProgress;
  /** The side quests won, each by the day it was first won (ft_1_68): absent none; no version bump (d069.3). */
  quests?: { firstSight?: DayString; touch?: DayString; ear?: DayString; mend?: DayString };
  /** Where the piece stands in the Touch side quest (ft_1_68 rule 3), with the touch chosen for it. Absent before its first run or choice; no version bump (d069.3). */
  touch?: TouchProgress;
  /** Where the piece stands in the Ear side quest (ft_1_68 rule 4). Absent before its first round; no version bump (d069.3). */
  ear?: SlipProgress;
  /** Where the piece stands in the Mend side quest (ft_1_68 rule 6). Absent before its first round; no version bump (d069.3). */
  mend?: MendProgress;
  /** The bars (chart bars) raised to gold by plays since the piece was learned (`withGold`): won once, kept for good. Absent: none; no version bump (d069.3). */
  gold?: number[];
  /** The parts (chunks) that have paid their XP, by their first bar: each pays once (ft_0_10.AC16). Absent: none; no version bump (d069.3). */
  paid?: number[];
  /**
   * The piece's mistakes counted per stage at their spots (ft_1_67 rules 9 and 12, `src/core/learn/spots.ts`): written by the
   * stages' runs, read by the gates' pins and the grind screen. Absent: none; no version bump (d069.3).
   */
  spots?: Spot[];
  /**
   * The notes with a wrong key in the runs of the current step, and the loop of one of them while it goes on (rule 24, `noteLoop.ts`).
   * Absent: none; no version bump (d069.3).
   */
  missed?: MissedNote[];
  /** The runs in a row that did not count, for the loop of the step's hardest bar (rule 26). Absent: none; no version bump (d069.3). */
  failed?: FailedRuns;
  loop?: NoteLoop;
  /** The runs in a row that did not count, per step that had one, the step missed last at the end (ft_1_64 rule 18). Absent: none; no version bump (d069.3). */
  rows?: StepRow[];
}

/** The measures of one measured run, as kept: whole numbers, the shares in percent. */
export interface LearnTest {
  day: DayString;
  /** The plan's step that was tested. */
  step: number;
  bpm: number;
  /** The standard deviation of the gaps around the run's own pace, percent (`RunTempo.spread`). */
  sd: number;
  /** The same without the weight of the stops, percent (`RunTempo.robust`). */
  mad: number;
  /** The tempo's change from the run's start to its end, percent: above 0 the student sped up (`RunTempo.drift`). */
  drift: number;
  halts: number;
  /** The pace was even enough to count for the baseline tempo. */
  steady: boolean;
  /** What was tested: a chunk's confirmation play, a join of chunks, or the whole piece. Absent in a record kept before this. */
  kind?: MeasuredKind;
  /** The piece's bar the run began at, and from there each bar's pace against the run's own, percent (0: no gap began in the bar). */
  firstBar?: number;
  bars?: number[];
  /** Each hand's own robust spread, percent, when both hands played (`RunTempo.hands`). */
  hands?: { RH?: number; LH?: number };
}

export type MeasuredKind = Exclude<LearnStepKind, 'grow'>;

/** The most measured runs kept per piece; older ones go first (the save must not grow without end). AX-3 provisional. */
export const MAX_LEARN_TESTS = 60;
/** A kept percent stays within this, either way. */
const MAX_PERCENT = 1000;

const learnTestSchema = z.object({
  day: z.string().min(1),
  step: z.int().nonnegative(),
  bpm: z.number().positive(),
  sd: z.int().nonnegative(),
  mad: z.int().nonnegative(),
  drift: z.int(),
  halts: z.int().nonnegative(),
  steady: z.boolean(),
  kind: z.enum(['confirm', 'join', 'whole']).exactOptional(),
  firstBar: z.int().nonnegative().exactOptional(),
  bars: z.array(z.int().nonnegative()).exactOptional(),
  hands: z.object({ RH: z.int().nonnegative().exactOptional(), LH: z.int().nonnegative().exactOptional() }).exactOptional(),
});

const medalSchema = z.enum(['gold', 'silver', 'bronze']);

/** The saved form of `LearnProgress` (profile `learning`, optional, no version bump: d069.3). */
export const learnProgressSchema = z.object({
  step: z.int().nonnegative(),
  wholeStreak: z.int().nonnegative(),
  recall: z.boolean(),
  confirm: z.boolean(),
  misses: z.int().nonnegative(),
  medals: z.array(medalSchema),
  medalDays: z.array(z.string().min(1).nullable()).exactOptional(),
  lastDay: z.string().min(1).nullable(),
  bpm: z.array(z.number().positive()).exactOptional(),
  unsteady: z.int().nonnegative().exactOptional(),
  tests: z.array(learnTestSchema).exactOptional(),
  stepBars: z.union([z.literal(1), z.literal(2)]).exactOptional(),
  learnedAt: z.string().min(1).exactOptional(),
  firstLearnedAt: z.string().min(1).exactOptional(),
  handsApart: z.boolean().exactOptional(),
  hands: z.enum(LEARN_HANDS as [LearnHands, ...LearnHands[]]).exactOptional(),
  clef: medalSchema.exactOptional(),
  pulse: pulseProgressSchema.exactOptional(),
  tempo: tempoProgressSchema.exactOptional(),
  performance: performanceProgressSchema.exactOptional(),
  quests: z.object({ firstSight: z.string().min(1).exactOptional(), touch: z.string().min(1).exactOptional(), ear: z.string().min(1).exactOptional(), mend: z.string().min(1).exactOptional() }).exactOptional(),
  touch: touchProgressSchema.exactOptional(),
  ear: slipProgressSchema.exactOptional(),
  mend: mendProgressSchema.exactOptional(),
  spots: spotsSchema.exactOptional(),
  gold: z.array(z.int().min(0)).exactOptional(),
  paid: z.array(z.int().min(0)).exactOptional(),
  missed: missedNotesSchema.exactOptional(),
  failed: failedRunsSchema.exactOptional(),
  loop: noteLoopSchema.exactOptional(),
  rows: z.array(stepRowSchema).exactOptional(),
});

/**
 * The player's learning settings (profile `settings.learn`, optional; absent reads as `DEFAULT_LEARN_SETTINGS`): the bars a
 * step adds, and the mistake markers with the miss they appear at.
 */
export const learnSettingsSchema = z.object({
  stepBars: z.union([z.literal(1), z.literal(2)]),
  markers: z.boolean(),
  markersFrom: z.int().min(1).max(5),
  /**
   * Learn a new two-hand piece hands apart (ft_1_32 rule 13): each growing step by the right hand, the left, then both.
   * Absent (saved before it) or false: both hands together, the default. An optional field, no version bump (d069.3).
   */
  handsApart: z.boolean().optional(),
  /**
   * How the hands come in for a new two-hand piece (`LearnHands`, rule 13): it takes over from `handsApart` once set. Absent:
   * `handsApart` true is `bar`, else `together`. An optional field, no version bump (d069.3).
   */
  hands: z.enum(LEARN_HANDS as [LearnHands, ...LearnHands[]]).optional(),
  /**
   * The run's live tempo, spread and wobble in the slim strip at the foot while a piece is learned (ft_1_32 rule 18): a parent's or
   * teacher's tool, off unless turned on. Absent or false: off. An optional field, no version bump (d069.3).
   */
  liveTempo: z.boolean().optional(),
  /**
   * Where the beat lane runs on the staff (core_13 rule 2): between the two staves (one staff: above it), above the staff,
   * or off. Absent: between. An optional field, no version bump (d069.3).
   */
  beatLane: z.enum(['above', 'between', 'off']).optional(),
  /**
   * The beat lanes as the player tuned them (core_13 rule 10), up to `LANE_LIMITS.lanes`; an empty list shows none. Absent:
   * the one lane of `beatLane`. An optional field, no version bump (d069.3).
   */
  beatLanes: z.array(z.object({
    place: z.enum(['above', 'between']),
    offset: z.number().min(-LANE_LIMITS.offset).max(LANE_LIMITS.offset),
    dots: z.object({ ghost: z.number().min(0).max(1), beat: z.number().min(0).max(1), top: z.number().min(0).max(1), bottom: z.number().min(0).max(1) }),
    wave: z.object({ height: z.number().min(0).max(LANE_LIMITS.height), reach: z.number().min(0).max(LANE_LIMITS.reach) }),
    blink: z.boolean().optional(),
    follow: z.literal('click').optional(),
  })).max(LANE_LIMITS.lanes).optional(),
  /**
   * A click at the student's own pace in a learning run (core_13 rule 6), started afresh at every key. Absent or false: off,
   * so the pace measured is the student's own (ft_1_32 rule 8). An optional field, no version bump (d069.3).
   */
  paceClick: z.boolean().optional(),
  /**
   * The line that runs through the music in Tempo mode, and the frame of the staff lit on each bar's first beat (core_13
   * rules 3 and 5), each while the click runs. Absent or false: off. Optional fields, no version bump (d069.3).
   */
  beatLine: z.boolean().optional(),
  beatFlash: z.boolean().optional(),
  /**
   * The help click of Learn's Pulse layer (ft_1_64 rule 10) after uneven runs of a step: the teacher's switch per player.
   * Absent or true: on. An optional field, no version bump (d069.3).
   */
  pulseHelp: z.boolean().optional(),
  /** Pulse's loop of the hardest bars of a step that will not come (ft_1_64 rule 19): the teacher's switch per player. Absent or true: on (d069.3). */
  pulseLoop: z.boolean().optional(),
  /**
   * The loop of a note missed in two runs of a step (ft_1_32 rule 24): the teacher's switch per player. Absent or true: on. An
   * optional field, no version bump (d069.3).
   */
  noteLoop: z.boolean().optional(),
  /**
   * A new piece sounds once, whole, before its learning begins (ft_1_32 rule 25): the teacher's switch per player. Absent or
   * true: on. An optional field, no version bump (d069.3).
   */
  hearFirst: z.boolean().optional(),
  /**
   * The teacher's Autotrainer settings for the player (ft_1_35 rule 18): aids switched off and numbers set over the System config
   * values (`autotrainRulesFor`). Absent: every aid on, every number as configured. An optional field, no version bump (d069.3).
   */
  autotrain: z.object({
    numbers: z.partialRecord(z.enum(Object.keys(AUTOTRAIN_BOUNDS) as [AutotrainNumber, ...AutotrainNumber[]]), z.number()).optional(),
    aids: z.partialRecord(z.enum(AUTOTRAIN_AIDS), z.boolean()).optional(),
  }).optional(),
  /**
   * The book's tidy card for a long workset (ft_1_65 rule 8), off when false (the teacher's switch per player; absent reads
   * as on). AX-3 provisional: kept with the Learn aids, on the teacher's one page of a player's aids.
   */
  tidyCard: z.boolean().optional(),
  /** The suggestion of what to play next on the room's map (core_26), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  suggest: z.boolean().optional(),
  /**
   * The concept form of a character's exchange (ft_1_52 rule 7), the teacher's switch per player; absent reads as the System
   * config's value. An optional field, no version bump (d069.3); kept with the Learn aids as `tidyCard` is.
   */
  conceptExchange: z.boolean().optional(),
  /** The transposing trainer on the stand (ft_1_72 rule 7), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  transpose: z.boolean().optional(),
  /** The endings trainer on the stand (ft_1_75 rule 8), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  ending: z.boolean().optional(),
  /** The major and minor trainer on the stand (ft_1_76 rule 7), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  modes: z.boolean().optional(),
  /** The steady-beat trainer on the stand (ft_1_77 rule 7), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  steady: z.boolean().optional(),
  /** The joining-notes trainer on the stand (ft_1_91 rule 7), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  joined: z.boolean().optional(),
  /** The note trainer's sign of the key a reading level waits for (core_22 rule 23), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  waitSign: z.boolean().optional(),
  /** Slurs and swells on the tunes the game makes (core_21 rule 44), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  madeSigns: z.boolean().optional(),
  /** The slow-pace trainer on the stand (ft_1_96 rule 7), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  slow: z.boolean().optional(),
  /** The notes-by-ear trainer on the stand (ft_1_92 rule 7), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  byEar: z.boolean().optional(),
  /** The rhythm trainer on the stand, and the beats' numbers under its new rhythms (ft_1_78 rules 7 and 11), the teacher's switches per player; absent reads as on. Optional fields, no version bump (d069.3). */
  rhythm: z.boolean().optional(),
  rhythmCount: z.boolean().optional(),
  /** The backing tracks and the band under a song (ft_1_81 rule 17), the teacher's switch per player; absent reads as on. An optional field, no version bump (d069.3). */
  backing: z.boolean().optional(),
  /**
   * The laps in a row of a section (core_03 rule 11): the count and the slower tempo offered, each switched off for the player by
   * the teacher, and their numbers over the System config values. Absent: both on, as configured. An optional field, no version bump (d069.3).
   */
  laps: lapSettingsSchema.optional(),
  /**
   * Learn's Performance stage (ft_1_67 rule 5): the lowest medal a run must reach by the accuracy lines to count, as the student
   * chose on the settings bar; and the teacher's choice for the player, which holds over the student's. Absent: silver.
   * Optional fields, no version bump (d069.3); the slip counts saved before them are left out when read (zod drops unknown keys).
   */
  performanceCounts: medalSchema.optional(),
  teacherCounts: medalSchema.optional(),
  /**
   * The way round the game by the piano's keys (ft_1_90 rule 19), the teacher's choices per player: `pianoKeys` false switches
   * it off; `pianoStaves` sets on how many staves its notes stand (absent: as many as the student reads). Optional fields, no
   * version bump (d069.3).
   */
  pianoKeys: z.boolean().optional(),
  pianoStaves: z.int().min(1).max(4).optional(),
  /** The player's own keys for calling the notes up, going back and the next notes (ft_1_90 rule 22), as MIDI numbers; each absent: the standard one. An optional field, no version bump (d069.3). */
  navKeys: z.object({ call: z.array(z.int().min(0).max(127)).min(1).max(CALL_MOST).optional(), back: z.int().min(0).max(127).optional(), next: z.int().min(0).max(127).optional() }).optional(),
});

/** Whether a learning run shows its live tempo in the top bar: only when the player turned it on (rule 18). */
export function learnLiveTempo(settings: LearnSettings): boolean {
  return settings.liveTempo === true;
}

/** Where the beat lane runs: between the staves unless the player chose otherwise (core_13.AC2). */
export function learnBeatLane(settings: LearnSettings): 'above' | 'between' | 'off' {
  return settings.beatLane ?? 'between';
}

/** The lanes drawn (core_13.AC8): as the player tuned them, else the one lane of `learnBeatLane` (none when it is off). */
export function learnBeatLanes(settings: LearnSettings): LaneLook[] {
  if (settings.beatLanes) return settings.beatLanes;
  const place = learnBeatLane(settings);
  return place === 'off' ? [] : [defaultLaneLook(place)];
}

/**
 * The lanes drawn while Pulse's help click plays (ft_1_64 rule 10): the player's own, but never none, so the click shows as
 * its beat dots; a helped run with the lanes off gets the default one.
 */
export function pulseHelpLanes(settings: LearnSettings, helped: boolean): LaneLook[] {
  const own = learnBeatLanes(settings);
  return helped && own.length === 0 ? [defaultLaneLook('between')] : own;
}

/** Whether a learning run clicks at the student's own pace: only when the player turned it on (core_13.AC6). */
export function learnPaceClick(settings: LearnSettings): boolean {
  return settings.paceClick === true;
}

/** Whether the line runs through the music in Tempo mode: only when the player turned it on (core_13.AC2). */
export function learnBeatLine(settings: LearnSettings): boolean {
  return settings.beatLine === true;
}

/** Whether the staff's frame lights on each bar's first beat: only when the player turned it on (core_13.AC2). */
export function learnBeatFlash(settings: LearnSettings): boolean {
  return settings.beatFlash === true;
}

/** Whether Pulse's help click may come (ft_1_64 rule 10): unless the teacher switched it off for the player. */
export function learnPulseHelp(settings: LearnSettings): boolean {
  return settings.pulseHelp !== false;
}

/** Whether the hardest bars of a Pulse step that will not come are looped (ft_1_64 rule 19): unless the teacher switched it off for the player. */
export function learnPulseLoop(settings: LearnSettings): boolean {
  return settings.pulseLoop !== false;
}

/** Whether a note missed in two runs of a step is looped (ft_1_32 rule 24): unless the teacher switched it off for the player. */
export function learnNoteLoop(settings: LearnSettings): boolean {
  return settings.noteLoop !== false;
}

/** Whether the book offers the tidy card for a long workset (ft_1_65 rule 8): unless the teacher switched it off. */
export function tidyCardOn(settings: LearnSettings): boolean {
  return settings.tidyCard !== false;
}

/** The day the piece was last practised in learning, in whichever stage; null before its first run. */
export function lastPractised(progress: LearnProgress): DayString | null {
  const days = [progress.lastDay, progress.pulse?.lastDay, progress.tempo?.lastDay, progress.performance?.lastDay].filter((day) => day != null);
  return days.sort().at(-1) ?? null;
}

/** Whether the room's map suggests what to play next (core_26 rule 6): unless the teacher switched it off. */
export function suggestOn(settings: LearnSettings): boolean {
  return settings.suggest !== false;
}

/** Whether the transposing trainer stands among the stand's pictures (ft_1_72 rule 7): on unless the teacher switched it off. */
export function transposeOn(settings: { readonly transpose?: boolean | undefined }): boolean {
  return settings.transpose !== false;
}

/** Whether the endings trainer stands among the stand's pictures (ft_1_75 rule 8): on unless the teacher switched it off. */
export function endingOn(settings: { readonly ending?: boolean | undefined }): boolean {
  return settings.ending !== false;
}

/** Whether the major and minor trainer stands among the stand's pictures (ft_1_76 rule 7): on unless the teacher switched it off. */
export function modesOn(settings: { readonly modes?: boolean | undefined }): boolean {
  return settings.modes !== false;
}

/** Whether the player has backing tracks, their own and a song's, and a song's band (ft_1_81 rule 17): unless the teacher switched them off. */
export function backingOn(settings: { readonly backing?: boolean | undefined }): boolean {
  return settings.backing !== false;
}

/** Whether the steady-beat trainer stands among the stand's pictures (ft_1_77 rule 7): on unless the teacher switched it off. */
export function steadyOn(settings: { readonly steady?: boolean | undefined }): boolean {
  return settings.steady !== false;
}

/** Whether the note trainer shows the key a reading level waits for (core_22 rule 23): on unless the teacher switched it off. */
export function waitSignOn(settings: { readonly waitSign?: boolean | undefined }): boolean {
  return settings.waitSign !== false;
}

/** Whether the joining-notes trainer stands among the stand's pictures (ft_1_91 rule 7): on unless the teacher switched it off. */
export function joinedOn(settings: { readonly joined?: boolean | undefined }): boolean {
  return settings.joined !== false;
}

/** Whether the tunes the game makes carry slurs and swells (core_21 rule 44): on unless the teacher switched it off. */
export function madeSignsOn(settings: { readonly madeSigns?: boolean | undefined }): boolean {
  return settings.madeSigns !== false;
}

/** Whether the slow-pace trainer stands among the stand's pictures (ft_1_96 rule 7): on unless the teacher switched it off. */
export function slowOn(settings: { readonly slow?: boolean | undefined }): boolean {
  return settings.slow !== false;
}

/** Whether the notes-by-ear trainer stands among the stand's pictures (ft_1_92 rule 7): on unless the teacher switched it off. */
export function byEarOn(settings: { readonly byEar?: boolean | undefined }): boolean {
  return settings.byEar !== false;
}

/** Whether the rhythm trainer stands among the stand's pictures (ft_1_78 rule 11): on unless the teacher switched it off. */
export function rhythmOn(settings: { readonly rhythm?: boolean | undefined }): boolean {
  return settings.rhythm !== false;
}

/** Whether the piano's keys lead round the game (ft_1_90 rule 19): on unless the teacher switched it off. */
export function pianoKeysOn(settings: { readonly pianoKeys?: boolean | undefined }): boolean {
  return settings.pianoKeys !== false;
}

/** Whether the rhythm trainer may show the beats' numbers (ft_1_78 rule 7): on unless the teacher switched them off. */
export function rhythmCountOn(settings: { readonly rhythmCount?: boolean | undefined }): boolean {
  return settings.rhythmCount !== false;
}

export type LearnSettings = z.infer<typeof learnSettingsSchema>;

export const DEFAULT_LEARN_SETTINGS: LearnSettings = { stepBars: 1, markers: true, markersFrom: 2, handsApart: false };

/**
 * The step size to plan a piece with: the player's setting for a piece not started yet, else the size its learning began
 * with, so a change of the setting applies to the next piece and never moves a piece in progress to another step.
 */
export function learnStepBars(progress: LearnProgress, settings: LearnSettings): LearnStepSize {
  return progress.lastDay === null ? settings.stepBars : (progress.stepBars ?? 1);
}

/** The hand a piece was learned with alone; undefined for both, or a piece not learned. */
export function learnedHand(progress: LearnProgress | undefined): 'RH' | 'LH' | undefined {
  const hands = progress?.hands;
  return hands === 'RH' || hands === 'LH' ? hands : undefined;
}

/**
 * Whether to plan a piece with hands-apart steps: the player's setting for a piece not begun yet (both hands together when
 * unset), else as its learning began, so a change of the setting applies to the next piece.
 */
export function learnHands(progress: LearnProgress, settings: LearnSettings): LearnHands {
  // nothing done yet (also a one-hand-only learning begun again after its last step): the player's setting now
  if (progress.lastDay === null || progress.step === 0) return settingHands(settings);
  return progress.hands ?? (progress.handsApart === true ? 'bar' : 'together');
}

/** How the hands come in for the next piece begun, by the player's setting (rule 13). */
export function settingHands(settings: LearnSettings): LearnHands {
  return settings.hands ?? (settings.handsApart === true ? 'bar' : 'together');
}

export const START_PROGRESS: LearnProgress = { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: null };

/**
 * How a run ended: perfect; played to its end with no more slips than a long run may have (`slipped`: it counts, d300); one of
 * these but with note names shown (`hinted`), or measured (a confirmation play, a join, a whole run) and not kept evenly enough
 * to give a tempo (`unsteady`); stopped by a wrong key, or a long run with more slips than it may have (`stopped`); or an early play of a step asked several times, played to its end with
 * wrong keys (`flawed`, d300).
 */
export type RunOutcome = 'perfect' | 'slipped' | 'hinted' | 'unsteady' | 'stopped' | 'flawed';

/**
 * Whether the next run of `step` goes on past every wrong key to the end (d300): every play but the last of a step asked
 * several times (the whole piece).
 */
export const playsOn = (step: LearnStep, progress: LearnProgress): boolean => step.runs > 1 && progress.wholeStreak < step.runs - 1;

/**
 * How many slips (steps with a wrong key) this run of `steps` steps may have and count (d300): none in a chunk's own step and
 * in the recall check, which end at the first; those of the silver accuracy line in a join and in the last play of the whole
 * piece, any number in the plays before that one: these are played to their end whatever is played.
 */
export function slipsAllowed(run: Pick<LearnRun, 'kind' | 'step'>, progress: LearnProgress, steps: number): number {
  if (run.kind !== 'step' || !isLongStep(run.step)) return 0;
  return playsOn(run.step, progress) ? Infinity : slipLines(steps).silver;
}

/** Whether a run of `step` is measured: its tempo is kept, and it must be played evenly to count. */
// a hand step is never measured: the pace of one hand is not the piece's (rule 13, `AX-3 provisional`)
export const isMeasured = (run: LearnRun): boolean => run.kind === 'step' && run.step.kind !== 'grow' && run.step.hand === undefined;

/**
 * What the player plays next: a step, the recall check of the step before, a lap of the loop of a note missed in either (`loop`,
 * rule 24; `loopedRun`), or nothing once the piece is learned.
 */
export type LearnRun = { kind: 'step' | 'recall' | 'loop'; firstBar: number; lastBar: number; step: LearnStep; noteNames: 'allowed' | 'hidden'; loop?: NoteLoop };

/**
 * How a run played to its end counts (ft_1_32.AC7), with every note right or, `slipped`, within its accuracy line. `tempo` is
 * its measured tempo, null for a run that is not measured or too short to measure. An uneven run is asked again, but only `TEMPO_RULES.asks` times for a step:
 * after that it counts with no tempo kept.
 */
export function measuredOutcome(progress: LearnProgress, tempo: RunTempo | null, slipped = false): { outcome: RunOutcome; bpm?: number } {
  const outcome = slipped ? 'slipped' : 'perfect';
  if (!tempo) return { outcome };
  if (tempo.steady) return { outcome, bpm: tempo.bpm };
  return (progress.unsteady ?? 0) >= TEMPO_RULES.asks ? { outcome } : { outcome: 'unsteady' };
}

/**
 * The progress with the measures of a measured run of the current step kept (ft_1_32.AC8): call it before `afterRun`, for
 * every measured run with all notes right or few enough slips, even or not. Pure.
 */
export function withTest(progress: LearnProgress, tempo: RunTempo, today: DayString, run?: { kind: LearnStepKind; firstBar: number }): LearnProgress {
  // whole and bounded whatever was measured, so a record can never fail the save of the progress it rides on
  const percent = (share: number, least = -MAX_PERCENT) => (Number.isFinite(share) ? Math.max(least, Math.min(MAX_PERCENT, Math.round(100 * share))) : 0);
  const hands = tempo.hands && {
    ...(tempo.hands.RH === undefined ? {} : { RH: percent(tempo.hands.RH, 0) }),
    ...(tempo.hands.LH === undefined ? {} : { LH: percent(tempo.hands.LH, 0) }),
  };
  const test: LearnTest = {
    day: today, step: progress.step, bpm: tempo.bpm, sd: percent(tempo.spread, 0), mad: percent(tempo.robust, 0), drift: percent(tempo.drift),
    halts: tempo.halts, steady: tempo.steady,
    ...(run && run.kind !== 'grow' ? { kind: run.kind, firstBar: run.firstBar, bars: tempo.bars.map((pace) => (pace === null ? 0 : percent(pace, 0))) } : {}),
    ...(hands ? { hands } : {}),
  };
  return { ...progress, tests: [...(progress.tests ?? []), test].slice(-MAX_LEARN_TESTS) };
}

export function isLearned(plan: readonly LearnStep[], progress: LearnProgress): boolean {
  return progress.step >= plan.length;
}

/**
 * What the recall check of plan step `index` plays. AX-3 provisional: at most
 * one chunk. After a join it is the last chunk joined, by that chunk's confirmation step: a check on a later day is a
 * warm-up of what was learned last, never 8 or 16 bars in one perfect run before anything new.
 */
function recallStep(plan: readonly LearnStep[], index: number): LearnStep {
  const step = plan[index]!;
  if (step.kind !== 'join') return step;
  return plan.slice(0, index).reverse().find((s) => s.kind === 'confirm' && s.lastUnit === step.lastUnit) ?? step;
}

export function currentRun(plan: readonly LearnStep[], progress: LearnProgress): LearnRun | null {
  if (isLearned(plan, progress)) return null;
  const recall = progress.recall && progress.step > 0;
  const step = recall ? recallStep(plan, progress.step - 1) : plan[progress.step]!;
  return { kind: recall ? 'recall' : 'step', firstBar: step.firstBar, lastBar: step.lastBar, step, noteNames: progress.confirm ? 'hidden' : 'allowed' };
}

/**
 * The player opens the piece on `today` (an ISO day). AX-3 provisional: on a later day than the last run, once a step is
 * done and the piece is not learned yet, the recall check is due.
 */
export function sitDown(plan: readonly LearnStep[], progress: LearnProgress, today: DayString): LearnProgress {
  const later = progress.lastDay !== null && today > progress.lastDay;
  if (!later) return progress;
  // a new day begins with the recall check: the loop of the day before, and the notes counted for one, are forgotten (rule 24)
  const fresh = withoutLoop(progress);
  return progress.step > 0 && !isLearned(plan, progress) ? { ...fresh, recall: true } : fresh;
}

/**
 * A run of the current run's bars ended. Only a perfect run with note names hidden counts, or a long one within its accuracy
 * line (`slipped`), which lowers the step's medal like a run that did not count. A run with note names shown counts nothing and
 * hides them for the next run; a stopped run repeats the step.
 * `at` (ISO 8601, on `today`) is kept as `learnedAt` when the run finishes the piece.
 */
export function afterRun(plan: readonly LearnStep[], progress: LearnProgress, outcome: RunOutcome, today: DayString, bpm?: number, at: string = today): LearnProgress {
  const next = movedByRun(plan, progress, outcome, today, bpm, at);
  const run = currentRun(plan, progress);
  if (run === null) return next;
  // the run counted when it moved something on: the recall check done, a step of several runs one further, or the next step
  const ended = next.step !== progress.step ? 'movedOn' : next.recall !== progress.recall || next.wholeStreak !== progress.wholeStreak ? 'counted' : 'missed';
  const rows = rowsAfter(progress, run.step, ended, today);
  return rows === undefined ? next : { ...next, rows };
}

function movedByRun(plan: readonly LearnStep[], progress: LearnProgress, outcome: RunOutcome, today: DayString, bpm: number | undefined, at: string): LearnProgress {
  const next = { ...progress, lastDay: today };
  if (isLearned(plan, progress)) return next;
  // the notes were right enough, only the pace wobbled: nothing is lost and nothing counts; the run is asked for again, slower
  if (outcome === 'unsteady') return progress.recall ? next : { ...next, unsteady: (progress.unsteady ?? 0) + 1 };
  // a run that does not count keeps the count of a step asked several times: a mistake never sends it back to its first play (d300)
  if (outcome === 'hinted') return progress.recall ? { ...next, confirm: true } : { ...next, confirm: true, misses: progress.misses + 1 };
  const step = plan[progress.step]!;
  const counts = outcome === 'perfect' || (!progress.recall && (outcome === 'flawed' ? playsOn(step, progress) : outcome === 'slipped' && isLongStep(step)));
  if (!counts) return progress.recall ? next : { ...next, misses: progress.misses + 1 };
  if (progress.recall) return { ...next, confirm: false, recall: false };
  const measured = bpm !== undefined && outcome !== 'flawed' && step.kind !== 'grow' && step.hand === undefined;
  const counted = { ...next, confirm: false, ...(measured ? { bpm: [...(progress.bpm ?? []), bpm] } : {}) };
  // a run that counts with wrong keys lowers the step's medal, as one that does not count (d300)
  return countPlay(plan, counted, outcome === 'perfect' ? progress : { ...progress, misses: progress.misses + 1 }, at);
}

/** A run of the current step that counts: the step's count goes on, and the step is done after its last run. */
function countPlay(plan: readonly LearnStep[], counted: LearnProgress, progress: LearnProgress, at: string): LearnProgress {
  const streak = progress.wholeStreak + 1;
  if (streak < plan[progress.step]!.runs) return { ...counted, wholeStreak: streak, misses: progress.misses };
  const advanced: LearnProgress = { ...counted };
  delete advanced.unsteady;
  const step = progress.step + 1;
  // one hand only never makes the piece learned (rule 13): after its last step it begins again from the first, with no medals
  if (step >= plan.length && oneHandOnly(plan)) return { ...advanced, step: 0, wholeStreak: 0, misses: 0, medals: [], medalDays: [] };
  // the day of every medal before the field is unknown (null); the new one is won today, the day of the run
  const days = progress.medals.map((_, i) => progress.medalDays?.[i] ?? null);
  return {
    ...advanced, step, wholeStreak: 0, misses: 0, medals: [...progress.medals, medalOf(progress.misses + (progress.unsteady ?? 0))],
    medalDays: [...days, counted.lastDay],
    ...(step >= plan.length ? { learnedAt: at, ...(progress.learnedAt === undefined ? {} : { firstLearnedAt: progress.firstLearnedAt ?? progress.learnedAt }) } : {}),
  };
}

/**
 * How well a bar, chunk or piece was taken in: gold, silver or bronze. AX-3 provisional: a step
 * finished with no run that did not count is gold, with one or two silver, with more bronze; a measured run asked again for
 * its uneven pace is such a run too (left to the axioms: AX-1, the harder option, so gold is clean and
 * even at the first try, and nothing is taken away). A chunk or the piece takes the
 * lowest of its parts. The player can always raise it to gold by playing it perfectly three plays in a row (`goldenBars`), and it stays gold (`withGold`).
 */
export type Medal = 'gold' | 'silver' | 'bronze';

export const MEDAL_RULES = { silverMisses: 2, goldenPlays: 3 } as const;

export function medalOf(misses: number): Medal {
  return misses === 0 ? 'gold' : misses <= MEDAL_RULES.silverMisses ? 'silver' : 'bronze';
}

const RANK: Record<Medal, number> = { bronze: 0, silver: 1, gold: 2 };
const lowest = (medals: readonly Medal[]): Medal => medals.reduce((a, b) => (RANK[b] < RANK[a] ? b : a), 'gold');

/**
 * From when plays raise a learned piece's bars to gold (`goldenBars`): `learnedAt`, or, for a piece learned before that was
 * kept, the end of the day of its last run (its learning runs of that day never count); null while it is not learned.
 */
export function learnedSince(plan: readonly LearnStep[], progress: LearnProgress): string | null {
  if (progress.learnedAt !== undefined) return progress.learnedAt;
  return isLearned(plan, progress) && progress.lastDay !== null ? `${progress.lastDay}T23:59:59.999` : null;
}

/**
 * The bars of a piece whose last `MEDAL_RULES.goldenPlays` plays in the practice log after `learnedAt` (the piece's
 * `learnedSince`; null while it is not learned) were all perfect (every note right the first time): they shine
 * gold, whatever their learning medal was. The learning runs themselves never count: every one that moved a chunk on was
 * perfect, so the first bars of a chunk would shine for free.
 */
export function goldenBars(log: readonly BarPlay[], pieceId: string, learnedAt: string | null): Set<number> {
  const byBar = new Map<number, boolean[]>();
  if (learnedAt === null) return new Set();
  const since = Date.parse(learnedAt);
  for (const play of log) {
    if (play.pieceId !== pieceId || play.notes === 0 || !(Date.parse(play.at) > since)) continue;
    const plays = byBar.get(play.bar) ?? [];
    plays.push(play.firstTry === play.notes);
    byBar.set(play.bar, plays);
  }
  const golden = new Set<number>();
  for (const [bar, plays] of byBar) {
    const last = plays.slice(-MEDAL_RULES.goldenPlays);
    if (last.length === MEDAL_RULES.goldenPlays && last.every(Boolean)) golden.add(bar);
  }
  return golden;
}

/**
 * Every bar of the piece that shines gold: those kept as won (`gold`), and those the log shows. The log alone would let a gold bar
 * fade once its plays drop out of the newest `MAX_BAR_PLAYS_PER_PIECE`, or after one slip.
 */
export function shiningBars(plan: readonly LearnStep[], progress: LearnProgress, pieceId: string, log: readonly BarPlay[]): Set<number> {
  return new Set([...(progress.gold ?? []), ...goldenBars(log, pieceId, learnedSince(plan, progress))]);
}

/** The progress with the gold bars of `log` and of `kept` (an earlier state of the same piece) added to its own; the same object when none is new. A piece learned before `learnedAt` was kept goes by its log alone, as it did. */
export function withGold(progress: LearnProgress, pieceId: string, log: readonly BarPlay[], kept?: LearnProgress): LearnProgress {
  const had = new Set(progress.gold);
  const gold = new Set([...had, ...(kept?.gold ?? []), ...goldenBars(log, pieceId, progress.learnedAt ?? null)]);
  return gold.size === had.size ? progress : { ...progress, gold: [...gold].sort((a, b) => a - b) };
}

/** The note a finished chunk becomes: its units as quarters of a whole note (four bars a whole note). */
export type ChunkNote = 'quarter' | 'half' | 'dotted-half' | 'whole';

const NOTE_OF_UNITS: Record<number, ChunkNote> = { 1: 'quarter', 2: 'half', 3: 'dotted-half', 4: 'whole' };

/** The note a chunk of `units` units merges into: four bars a whole note, three a dotted half, two a half, one a quarter. */
export const chunkNoteOf = (units: number): ChunkNote => NOTE_OF_UNITS[Math.max(1, Math.min(4, units))]!;

export interface ChunkReward {
  /** The medal of each secured unit (its quarter note), in order; the rest are not secured yet. */
  quarters: Medal[];
  /** Units in the chunk. */
  units: number;
  /** Once every unit is secured, the one note its quarters merged into, and the lowest of their medals; null before. */
  merged: { note: ChunkNote; medal: Medal } | null;
}

export interface LearnRewards {
  chunks: ChunkReward[];
  /** The golden-clef moment: the learned piece, with the lowest medal of its chunks. */
  piece: Medal | null;
}

/**
 * The rewards of AC4: a quarter note per secured unit, merged into one note per finished chunk, and the clef for the learned
 * piece, each with its medal. `golden` (chart bars, from `shiningBars`) raises a unit, and so its chunk and piece, to gold.
 */
export function learnRewards(
  plan: readonly LearnStep[], progress: LearnProgress, chart: Chart, golden: ReadonlySet<number> = new Set(),
): LearnRewards {
  const whole = plan.at(-1);
  if (!whole) return { chunks: [], piece: null };
  const learned = isLearned(plan, progress);
  const units = learnUnits(chart);
  // a unit shines gold when every bar of it with something to play has three perfect plays; a bar of rests is never played
  const playTracks = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  const played = new Set(chart.notes.filter((n) => playTracks.has(n.track)).map((n) => n.bar));
  const shines = (u: number): boolean => {
    for (let bar = units[u]!.first; bar <= units[u]!.last; bar++) if (played.has(bar) && !golden.has(bar)) return false;
    return true;
  };
  const done = plan.slice(0, Math.min(progress.step, plan.length));
  // each unit's medal: that of the first finished step that reached it with both hands (a one-hand step earns nothing, rule 13)
  const unitMedal = (u: number): Medal | null => {
    const at = done.findIndex((s) => s.hand === undefined && s.firstUnit <= u && s.lastUnit >= u);
    if (at < 0) return null;
    return shines(u) ? 'gold' : progress.medals[at] ?? 'bronze';
  };
  const chunks: ChunkReward[] = [];
  // a whole song is learned from pieces already learned (ft_1_36 rule 15): no bars or chunks to earn, only its clef
  const byChunks = plan.some((s) => s.kind !== 'whole');
  for (let start = 0; byChunks && start <= whole.lastUnit; start += LEARN_RULES.chunkUnits) {
    const end = Math.min(start + LEARN_RULES.chunkUnits - 1, whole.lastUnit);
    const quarters: Medal[] = [];
    for (let u = start; u <= end; u++) {
      const medal = unitMedal(u);
      if (medal === null) break;
      quarters.push(medal);
    }
    const count = end - start + 1;
    // the quarters merge once the chunk's confirmation play is done (a chunk of rests has none)
    const confirm = plan.findIndex((s) => s.kind === 'confirm' && s.firstUnit === start);
    const confirmed = confirm < 0 || confirm < done.length;
    chunks.push({ quarters, units: count, merged: confirmed && quarters.length === count ? { note: NOTE_OF_UNITS[count]!, medal: lowest(quarters) } : null });
  }
  // the piece also takes the medals of its measured steps (confirmation plays, joins, the whole run), unless every bar shines gold
  const measured = done.flatMap((s, i) => (s.kind === 'grow' ? [] : [progress.medals[i] ?? 'bronze']));
  const allGolden = units.every((_, u) => shines(u));
  const piece = learned ? (allGolden ? 'gold' : lowest([...chunks.map((c) => c.merged?.medal ?? 'bronze'), ...measured])) : null;
  return { chunks, piece };
}

/** Whether a piece's learning has begun and is past its first step: reopening it asks to continue or start over (ft_1_32.AC16). */
export function halfLearned(progress: LearnProgress): boolean {
  return progress.lastDay !== null && progress.step > 0;
}

/**
 * The learning of a piece started over on `today` (ft_1_32.AC16): the first step again with no medals, planned with the
 * player's settings now; the measured paces and runs stay, as they are true numbers of what was played.
 */
export function startOver(progress: LearnProgress, settings: LearnSettings, today: DayString): LearnProgress {
  return {
    ...START_PROGRESS, lastDay: today, stepBars: settings.stepBars, hands: settingHands(settings),
    ...(progress.bpm ? { bpm: progress.bpm } : {}), ...(progress.tests ? { tests: progress.tests } : {}),
    // a piece learned before and being learned again stays learned, with its clef (ft_1_32.AC24)
    ...(progress.learnedAt === undefined ? {} : { learnedAt: progress.learnedAt }), ...(progress.firstLearnedAt === undefined ? {} : { firstLearnedAt: progress.firstLearnedAt }), ...(progress.clef ? { clef: progress.clef } : {}),
    // the Pulse, Tempo and Performance stages are their own: starting Notes over keeps them (ft_1_64, ft_1_35 rule 17, ft_1_67)
    ...(progress.pulse ? { pulse: progress.pulse } : {}),
    ...(progress.tempo ? { tempo: progress.tempo } : {}),
    ...(progress.performance ? { performance: progress.performance } : {}),
    // a side quest won stays won (ft_1_68)
    ...(progress.quests ? { quests: progress.quests } : {}),
    ...(progress.touch ? { touch: progress.touch } : {}),
    ...(progress.ear ? { ear: progress.ear } : {}),
    ...(progress.mend ? { mend: progress.mend } : {}),
    // a bar raised to gold stays gold (ft_1_32.AC4)
    ...(progress.gold ? { gold: progress.gold } : {}),
    // a part paid once is not paid again (ft_0_10.AC16)
    ...(progress.paid ? { paid: progress.paid } : {}),
    // the mistakes counted are true numbers of what was played (ft_1_67 rule 9)
    ...(progress.spots ? { spots: progress.spots } : {}),
    // so are the runs in a row at each step; none of them goes on
    ...(progress.rows ? { rows: progress.rows.map((r) => ({ ...r, now: 0 })) } : {}),
  };
}

/**
 * A learned piece learned again from the first step on `today` (ft_1_32.AC24, rule 23), the player asked Kiur for it: planned
 * with the player's settings now, as `startOver`. The piece stays learned (`learnedAt`, the day of its last run when it was
 * learned before that was kept) and keeps `clef`, the clef it had won: nothing earned is taken away (AX-2).
 */
export function relearn(progress: LearnProgress, clef: Medal, settings: LearnSettings, today: DayString): LearnProgress {
  const learnedAt = progress.learnedAt ?? progress.lastDay ?? today;
  return { ...startOver(progress, settings, today), learnedAt, clef: progress.clef ? best(progress.clef, clef) : clef };
}

const MEDAL_RANK: Record<Medal, number> = { bronze: 0, silver: 1, gold: 2 };

/** The better of two medals. */
export function best(a: Medal, b: Medal): Medal {
  return MEDAL_RANK[a] >= MEDAL_RANK[b] ? a : b;
}
