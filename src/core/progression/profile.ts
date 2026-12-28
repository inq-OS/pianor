import { sightLogSchema } from '../sight/log';
import { endingProgressSchema } from '../ending/progress';
import { rhythmProgressSchema } from '../rhythm/progress';
import { steadyProgressSchema } from '../steady/progress';
import { byEarProgressSchema } from '../byear/progress';
import { joinedProgressSchema } from '../joined/progress';
import { slowProgressSchema } from '../slow/progress';
import { modeProgressSchema } from '../mode/progress';
import { transposeProgressSchema } from '../transpose/progress';
import { z } from 'zod';
import { studentLookSchema } from '../character/studentLook';
import { DEFAULT_BAR_NUMBER_SETTINGS, barNumberSettingsSchema } from '../layout/barNumbers';
import { DEFAULT_EAR_TRAINER_SETTINGS, earTrainerSettingsSchema } from '../trainer/earSettings';
import { earSessionSchema } from '../trainer/earSession';
import { DEFAULT_KEYBOARD_SETTINGS, keyboardSettingsSchema } from '../layout/keyboardSettings';
import { DEFAULT_PLAY_SETTINGS, playSettingsSchema } from '../judge/playSettings';
import { HELP_IDS, type HelpId } from './modifiers';
import { markedBarsSchema } from './markedBars';
import { EMPTY_PRACTICE_LOG, practiceLogSchema } from './practiceLog';
import type { PieceResult } from '../judge/types';
import { NOTE_PALETTES } from '../layout/noteColours';
import { helperInkSchema } from '../layout/helperInk';
import { durationHelpSchema } from '../layout/durationHelp';
import { DEFAULT_STAFF_SETTINGS, staffSettingsSchema } from '../layout/staffSettings';
import { LETTER_CASES } from '../text/language';
import type { NoteNaming } from '../text/noteName';
import { passStarsFor, starsFor, type PassStars, type Stars } from '../scoring/stars';
import type { ProgressionConfig } from './config';
import { DEFAULT_PIECES_SETTINGS, piecesSettingsSchema } from './pieceSwitch';
import { learnProgressSchema, learnSettingsSchema } from '../learn/progress';
import { applyHelpFactors, computePassXp, helpFactor, levelForXp, type LevelInfo, type XpBreakdown } from './xp';
import { legacyPieceXp } from './legacyPieceXp';
import { SKILL_AXES } from './skillChart';
import { skillOfItem, skillRises, skillStandings, skillXp, trainedXp, type Skill, type SkillRise, type SkillStandings } from './skillLevels';
import { firstReachesConsistency } from './consistency';
import { answersToday, exchangeXp } from '../exchange/answer';
import { fromPlays, playedWithSchema, withPlayed, type PlayedNotes, type PlayedWith } from '../island/company';
import { MOVES } from '../exchange/moveIds';
import { exerciseXp, recordExercise, type ExerciseAnswer } from './exercisePay';
import { familiarity, recordTrainerItem, trainerItemSeenSchema } from './trainerReward';
import { riseLevel, type Ladder } from '../concepts';
import { higherOf, placingSchema } from '../placing/found';
import type { PracticeRecord } from '../trainer/noteBook';
import { lineXp, playXp, type PlayedLine, type PlayMeasure } from './playXp';
import { trainerSessionSchema } from '../trainer/session';
import { suggestedExerciseSchema } from '../suggest/exercise';
import { suggestedSchema } from '../suggest/suggestLog';
import { backingBookSchema } from '../backing/book';
import { roundSchema } from './roundLog';
import { storedDaySchema, storedPercentSchema, wholePercent, type DayString } from '../contracts';
import { passGrade } from '../scoring/grade';
import type { TrainerSessionRecord } from '../trainer/session';

/**
 * The save format version. 5 (core_04) records how each piece was played; 6 (ft_1_02c) added `settings.pieces`; 7
 * replaced a battle's hearts by the player's health; 8 added `settings.battle`: how many monsters a fight has;
 * 9 (ft_Y_12) added `settings.keyboard`: whether the on-screen piano is shown on the practice screen; 10 added
 * `settings.barNumbers`: which bars of the staff carry a number; 11 (ft_0_17, ft_Y_06, ft_0_16) added `settings.noteNaming`,
 * `settings.staffGap` and `settings.keyLights` (d058); 12 (core_01e) added `noteTimings` to every attempt (d059); 13 (core_07)
 * added `helps` to every attempt: the help ids in force, not their factor (d059); 14 added `campaign`: the monster
 * campaign's state, per profile; 15 (ft_0_17, AC3) added `trainerXp`: the XP of right names in the note-name trainer (d021);
 * 16 (core_10, d092) added `practice`: one entry per bar of every play;
 * 17 (ft_1_10, slice B) added `earPoints`, the pitch trainer by ear's points (never XP), and `settings.earTrainer`.
 * Version 17 is the last record version: since the split into save documents (core_11, d136) a change to the profile is a
 * step of the profile document (`src/core/save/documents.ts`), and `profileSchema` is the shape after those steps (its
 * version 2 keeps `tugs` in place of the old battle records and drops the old campaign and its battle setting, d290).
 */
export const PROFILE_SCHEMA_VERSION = 17;

const count = z.int().nonnegative();

/** How well the notes of a Tempo-mode play were timed (version 5 on; absent for a Wait-mode play). */
export const timingStatsSchema = z.object({
  played: count,
  onTime: count,
  early: count,
  late: count,
  missed: count,
  meanAbsErrorMs: z.number().nullable(),
  score: z.number().min(0).max(100),
});

export const pieceResultSchema = z.object({
  chartId: z.string().min(1),
  contentVersion: z.int().positive(),
  notes: count,
  firstTryCorrect: count,
  mistakes: count,
  accuracy: z.number().min(0).max(1),
  rhythmErrorMs: z.number().nullable(),
  hints: z.object({ noteNames: count, fingers: count }),
  bothHands: z.object({ notes: count, together: count }),
  timing: timingStatsSchema.exactOptional(),
});

/**
 * How a piece was played (version 5 on): the mode, and the speed as a percent of the written tempo. Older attempts are Wait
 * mode at 100. With the following clock `pacePercent` is the pace the student really played at, beside the speed that was set
 * (core_01.AC14); absent, the piece ran at `tempoPercent`.
 */
export const playInfoSchema = z.object({
  mode: z.union([z.literal('wait'), z.literal('tempo')]),
  tempoPercent: storedPercentSchema,
  pacePercent: storedPercentSchema.exactOptional(),
});

export type PlayInfo = z.infer<typeof playInfoSchema>;
export const DEFAULT_PLAY_INFO: PlayInfo = { mode: 'wait', tempoPercent: 100 };

/** The percent of the written tempo a pass counts at: the pace played where the clock followed the student, else the speed set. */
export function percentPlayed(play: PlayInfo): number {
  return play.pacePercent ?? play.tempoPercent;
}

export const xpBreakdownSchema = z.object({
  kind: z.enum(['first', 'improved', 'replay']),
  completion: z.number().nonnegative(),
  accuracy: z.number().nonnegative(),
  bonus: z.number().nonnegative(),
  replayFactor: z.number().min(0).max(1),
  hintFactor: z.number().min(0).max(1),
  bothHandsMultiplier: z.number().min(1),
  total: z.int().nonnegative(),
});

/** One note of an attempt (core_01e): its index in the piece and its timing score 0 to 100, or null when it was missed or not timed. */
export const noteTimingSchema = z.object({
  note: count,
  score: z.int().min(0).max(100).nullable(),
  /** How much of the full hold the key was held (core_01 slice f, d093); null for a missed note; absent in older saves. */
  hold: z.int().min(0).max(100).nullable().exactOptional(),
});
export type SavedNoteTiming = z.infer<typeof noteTimingSchema>;

/** The helps in force in one play (version 13 on): ids from the modifier table, each at most once; none means full difficulty. */
export const helpsSchema = z.array(z.enum(HELP_IDS)).refine((ids) => new Set(ids).size === ids.length, { message: 'a help can be in force only once' });

/** Key-light hints (ft_Y_06): on or off, and after how many wrong presses on a note (0 = at once, up to 3). */
export const keyLightSettingsSchema = z.object({ enabled: z.boolean(), afterWrong: z.int().min(0).max(3) });

/** One finished piece. The log of attempts is the record; totals and records are derived from it. */
export const attemptSchema = z.object({
  /** 1, 2, 3 ... in order. */
  n: z.int().positive(),
  /** When it was finished (ISO 8601). */
  at: z.string().min(1),
  pieceId: z.string().min(1),
  contentVersion: z.int().positive(),
  stars: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  result: pieceResultSchema,
  play: playInfoSchema,
  /** The timing of each note of the play (version 12 on; empty for older attempts and for plays without timing). */
  noteTimings: z.array(noteTimingSchema),
  /** The helps that were in force then (version 13 on; empty for older attempts and for full difficulty). The factor is not stored: it is looked up in the table. */
  helps: helpsSchema,
  /**
   * The key light of `helps` came only after wrong presses (ft_Y_06 rule 4), so it costs half. Absent otherwise: an optional
   * field an older save reads as absent, so no version bump (d069).
   */
  litKeyLate: z.literal(true).exactOptional(),
  /** The XP that was awarded then, so changing the rules later never rewrites history. */
  xp: xpBreakdownSchema,
  /**
   * The XP this pass earned its piece then (ft_1_13), so a later change to the rules never lowers a piece's XP (AX-1.1). Absent
   * in attempts saved before it: those are worked out by the frozen rules of their time (`legacyPieceXp`). Optional, no
   * version bump (d069).
   */
  pieceXp: z.int().nonnegative().exactOptional(),
  /**
   * The pass's grade, 0 to 1, when it differs from `result.accuracy`: a Tempo pass is graded by core_12's play score
   * (`passGrade`). Absent for a Wait pass and for attempts saved before it, which read the accuracy. Optional, no version bump.
   */
  grade: z.number().min(0).max(1).exactOptional(),
});

/** An attempt as a profile keeps it: its result is of the same piece. */
export const savedAttemptSchema = attemptSchema.refine((a) => a.pieceId === a.result.chartId, { message: 'pieceId must equal the result chartId', path: ['pieceId'] });

/**
 * One finished tug with a character (ft_1_21; profile document version 2 on): the character, the piece, whether the student won, the XP the
 * level offered, the student's phrases played (the exchanges) and the XP it paid then. Records moved from an older save may
 * name characters that are gone; their XP still counts.
 */
export const tugRecordSchema = z.object({
  /** 1, 2, 3 ... in order. */
  n: z.int().positive(),
  at: z.string().min(1),
  characterId: z.string().min(1),
  pieceId: z.string().min(1),
  won: z.boolean(),
  potentialXp: count,
  exchanges: z.int().positive(),
  xp: count,
});

/**
 * One finished exchange (ft_1_21.AC28, program-concepts section 5): the visitor, won, lost or left, its turns and the XP it
 * paid. `left`, each turn's `outOfTurn` and `echoes` (the trial readout, ft_1_21.AC36) and the level a made question was made
 * at (`made`, core_22 rule 22) and the character's move (`move`, ft_1_21.AC37) came later: an older save holds none and reads as before (d069.3).
 */
export const exchangeRecordSchema = z.object({
  at: z.string().min(1),
  visitor: z.string().min(1),
  outcome: z.enum(['won', 'lost', 'left']),
  turns: z.array(z.object({
    pair: z.string().min(1), wrong: count, firstTry: count, notes: count, token: z.enum(['student', 'visitor']), cracked: z.boolean(),
    worth: z.number().min(0).optional(), outOfTurn: count.optional(), echoes: count.optional(),
    made: z.object({ ladder: z.string().min(1), level: z.int().positive(), place: z.int().positive().optional(), voice: z.string().min(1).optional(), voiceShare: z.number().min(0).max(1).optional() }).optional(),
    move: z.enum(MOVES).optional(),
  })),
  xp: count,
  /** From its start to its end, ms (core_24 rule 6); absent in older saves. */
  ms: count.optional(),
});
export type ExchangeRecordData = z.infer<typeof exchangeRecordSchema>;

/** The player's own choice of how the game's texts look (ft_0_18.AC8); each absent until chosen. */
const textSettingsSchema = z.object({ language: z.enum(['et', 'en']).optional(), letterCase: z.enum(LETTER_CASES).optional() });

/**
 * The player's preferences: the staff (version 2 on), how to play (version 4 on), which pieces are turned off (version 6 on),
 * whether the on-screen keyboard is shown (version 9 on),
 * which bars carry a number (version 10 on), the letter names, the staff spacing and the key lights (version 11 on).
 */
export const profileSettingsSchema = z.object({
  staff: staffSettingsSchema,
  play: playSettingsSchema,
  pieces: piecesSettingsSchema,
  keyboard: keyboardSettingsSchema,
  barNumbers: barNumberSettingsSchema,
  /** Letter names: B (English, B) or H (German, B is B flat) (ft_0_17). */
  noteNaming: z.enum(['B', 'H']),
  /** The space between the lines of the staff (ft_0_16). */
  staffGap: z.enum(['wide', 'short']),
  /** Key-light hints (ft_Y_06): whether they are on, and after how many wrong presses (0 to 3). */
  keyLights: keyLightSettingsSchema,
  /** The pitch trainer by ear's length and repeat (version 17 on, ft_1_10 AC6). */
  earTrainer: earTrainerSettingsSchema,
  /**
   * The pitch trainer by ear's custom session (ft_1_10.AC15): the notes, their intervals, growth and the quiz. Optional, no
   * version bump (d069.3): absent reads as no custom session.
   */
  earSession: earSessionSchema.optional(),
  /**
   * The note duration helper (ft_1_11): which hands get it. Optional, with no version bump (d069.3): a save without it, and
   * every save before it, reads as off (`DEFAULT_DURATION_HELP`).
   */
  durationHelp: durationHelpSchema.optional(),
  /** Show the finger of every note of a chord, each beside its head. Optional, no version bump (d069.3): absent reads as off. */
  chordFingers: z.boolean().optional(),
  /**
   * What the hint label under a chord says (core_09.AC59): its notes, its name, or both. Optional, no version bump (d069.3):
   * absent reads as the notes.
   */
  chordLabels: z.enum(['notes', 'name', 'both']).optional(),
  /** Show the finger numbers on the practice screen from the start. Off, or absent in older saves. Counts as a hint (XP). */
  showFingers: z.boolean().optional(),
  /** How strong the note names, finger numbers and bar numbers stand on the staff. Optional, no version bump (d069.3): absent reads as full. */
  helperInk: helperInkSchema.optional(),
  /** Learning a piece bar by bar (ft_1_32): the step size and the mistake markers. Optional, no version bump (d069.3): absent reads as the defaults. */
  learn: learnSettingsSchema.optional(),
  /** How loud the place sounds are (ft_1_40): 0 off, then three steps. Optional, no version bump (d069.3): absent reads as the default. */
  ambience: z.int().min(0).max(3).optional(),
  /** How loud the quiet music is (ft_1_41): 0 off, then three steps. Optional, no version bump (d069.3): absent reads as the default. */
  music: z.int().min(0).max(3).optional(),
  /** How loud the sound effects are (ft_1_42): 0 off, then three steps. Optional, no version bump (d069.3): absent reads as the default. */
  effects: z.int().min(0).max(3).optional(),
  /** The language and the letter case of the game's texts (ft_0_18). Optional, no version bump (d069.3): absent reads as the page's language and its own case. */
  text: textSettingsSchema.optional(),
  /** The palette of the played notes' colours (ft_0_05.AC5). Optional, no version bump (d069.3): absent reads as the standard one. */
  noteColours: z.enum(NOTE_PALETTES).optional(),
  /** How the player's student looks (ft_1_07.AC18). Optional, no version bump (d069.3): absent reads as `DEFAULT_STUDENT_LOOK`. */
  look: studentLookSchema.optional(),
});

export const profileSchema = z
  .object({
    schemaVersion: z.literal(PROFILE_SCHEMA_VERSION),
    id: z.string().min(1),
    name: z.string().min(1).max(40),
    createdAt: z.string().min(1),
    settings: profileSettingsSchema,
    attempts: z.array(savedAttemptSchema),
    /** The finished tugs (profile document version 2 on). */
    tugs: z.array(tugRecordSchema),
    /** The note-name trainer's XP (version 15 on): whole XP that only grows; it counts towards the level like a tug's (d021). */
    trainerXp: count,
    /** The practice log (version 16 on): one entry per bar of every play (core_10, d092). */
    practice: practiceLogSchema,
    /** The pitch trainer by ear's points (version 17 on): whole points that only grow. Not XP; the level does not read them (ft_1_10 AC9). */
    earPoints: count,
    /**
     * The finished exchanges of question and answer (ft_1_21.AC28). Optional, no version bump (d069.3): absent reads as none.
     */
    exchanges: z.array(exchangeRecordSchema).optional(),
    /**
     * Learning each piece bar by bar (ft_1_32): where the player is in it, by piece id. Optional, no version bump (d069.3):
     * absent reads as no piece started.
     */
    learning: z.record(z.string().min(1), learnProgressSchema).optional(),
    /**
     * The piece in hand (ft_1_62 rule 1): the piece last opened in learning, shown at the room's foot. Optional, no version bump
     * (d069.3): absent reads as none chosen, and the teacher's week piece lies there.
     */
    inHand: z.string().min(1).optional(),
    /** The day the piece in hand became it (core_26 rule 6). Optional, no version bump (d069.3): absent reads as long ago. */
    inHandOn: storedDaySchema.optional(),
    /** The pieces suggested to play next, by day (core_26 rule 5). Optional, no version bump (d069): absent reads as none. */
    suggested: z.array(suggestedSchema).optional(),
    /** The exercises suggested beside a piece, by day (core_26 rule 10). Optional, no version bump (d069): absent reads as none. */
    suggestedExercises: z.array(suggestedExerciseSchema).optional(),
    /** The pieces played to the player once as they were first opened in Learn (ft_1_32 rule 25). Optional, no version bump (d069.3): absent reads as none. */
    heardFirst: z.array(z.string().min(1)).optional(),
    /**
     * First sight (ft_1_49 rule 11): the counted passages, the staircase's frame and the reading baselines. Optional, no
     * version bump (d069): absent reads as an empty log.
     */
    sight: sightLogSchema.optional(),
    /** Transposing (ft_1_72 rule 6): the steps cleared and the row toward the next. Optional, no version bump (d069): absent reads as the start. */
    transpose: transposeProgressSchema.optional(),
    /** Endings (ft_1_75 rule 7): the steps cleared and the row toward the next. Optional, no version bump (d069): absent reads as the start. */
    ending: endingProgressSchema.optional(),
    /** Major and minor (ft_1_76 rule 6): the steps cleared and the row toward the next. Optional, no version bump (d069): absent reads as the start. */
    modes: modeProgressSchema.optional(),
    /** A steady beat (ft_1_77 rule 6): the steps cleared and the row toward the next. Optional, no version bump (d069): absent reads as the start. */
    steady: steadyProgressSchema.optional(),
    /** Joining notes (ft_1_91 rule 6): the steps cleared and the row toward the next. Optional, no version bump (d069): absent reads as the start. */
    joined: joinedProgressSchema.optional(),
    /** Holding a slow pace (ft_1_96 rule 6): the steps cleared and the row toward the next. Optional, no version bump (d069): absent reads as the start. */
    slow: slowProgressSchema.optional(),
    /** Notes by ear (ft_1_92 rule 6): the steps cleared and the row toward the next. Optional, no version bump (d069): absent reads as the start. */
    byEar: byEarProgressSchema.optional(),
    /** The rhythm trainer (ft_1_78 rules 7 and 9): its rounds without a miss by level, the tempo and the hand. Optional, no version bump (d069): absent reads as the start. */
    rhythm: rhythmProgressSchema.optional(),
    /** Backing tracks (ft_1_81 rule 9): the player's own, and songs' chords set right. Optional, no version bump (d069): absent reads as none. */
    backings: backingBookSchema.optional(),
    /**
     * What the player has answered right in the trainers and lessons, by item (ft_0_10 reward signals): the XP of a right
     * answer falls for an item answered right many times today. Optional, no version bump (d069): absent reads as none.
     */
    trainerItems: z.record(z.string().min(1), trainerItemSeenSchema).optional(),
    /**
     * The trainers' finished sessions, the latest last (ft_0_10 reward signals): what the end-of-session summary compares a
     * session with. Optional, no version bump (d069): absent reads as none.
     */
    trainerSessions: z.array(trainerSessionSchema).optional(),
    /** The rounds of the quests and trainers that no other list keeps (core_24 rule 6). Optional, no version bump (d069): absent reads as none. */
    rounds: z.array(roundSchema).optional(),
    /** What was played with each character (ft_1_25.AC12): its level, by which characters are out. Optional, no version bump (d069.3): absent is read from the exchanges and rounds kept (`playedWithCharacters`). */
    playedWith: z.record(z.string().min(1), playedWithSchema).optional(),
    /**
     * The trainer XP's buffer (ft_0_10.AC8): the part of an XP the trainers and lessons have paid that is not yet whole, 0 to
     * below 1; whole XP moves on to `trainerXp`. Optional, no version bump (d069): absent reads as 0.
     */
    xpCarry: z.number().min(0).lt(1).optional(),
    /**
     * `trainerXp` by the skill it trained (ft_1_79), the sum the same. Optional, no version bump (d069.3): absent, `trainedXp`
     * shares out what was earned before; the first XP after that writes it down, so it never changes again.
     */
    skillXp: z.partialRecord(z.enum(SKILL_AXES), count).optional(),
    /** The student's level on each concept ladder, by ladder id (core_22.AC14): raised by what was played, never lowered. */
    ladderLevels: z.record(z.string().min(1), z.int().min(0)).optional(),
    /** The placing round (ft_1_74): the levels it found, apart from the earned ones, and when Kiur brings it. Optional, no version bump (d069). */
    placing: placingSchema.optional(),
    /**
     * A young player's key-light wait as it grew (ft_1_61 rule 4, `LightWait`): the teacher's start, the wait now (`null` once
     * the light is off) and the last notes, `1` for one that beat the light. Optional, no version bump (d069): absent reads as
     * the teacher's start.
     */
    lightWait: z.object({ startS: z.int().min(1), waitS: z.int().min(1).nullable(), recent: z.string().regex(/^[01]{0,40}$/) }).optional(),
    /** The songs of the colour row a young player has learned to the end (ft_1_61 rule 13), by song id: `clean` once every phrase was right at first try. Optional, no version bump (d069). */
    youngSongs: z.record(z.string().min(1), z.enum(['played', 'clean', 'steady'])).optional(),
    /** The bars marked last in each piece, by piece id, with their tempo and ramp (core_03 rule 12). Optional, no version bump (d069): absent reads as none. */
    markedBars: z.record(z.string().min(1), markedBarsSchema).optional(),
    /** How far each written note's colours have faded for a young player (ft_1_61 rule 17), by its place (`treble:E4`). Optional, no version bump (d069). */
    youngNotes: z.record(z.string().min(1), z.object({ step: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]), recent: z.string().regex(/^[01]{0,20}$/), day: z.string().min(1).exactOptional() })).optional(),
  })
  .superRefine((profile, ctx) => {
    profile.tugs.forEach((b, i) => {
      if (b.n !== i + 1) ctx.addIssue({ code: 'custom', message: `tug numbers must be 1, 2, 3 ... (found ${b.n} at position ${i + 1})`, path: ['tugs', i, 'n'] });
    });
    profile.attempts.forEach((a, i) => {
      if (a.n !== i + 1) {
        ctx.addIssue({ code: 'custom', message: `attempt numbers must be 1, 2, 3 ... (found ${a.n} at position ${i + 1})`, path: ['attempts', i, 'n'] });
      }
    });
  });

export type ProfileData = z.infer<typeof profileSchema>;
export type ProfileSettings = z.infer<typeof profileSettingsSchema>;
export type Attempt = z.infer<typeof attemptSchema>;
export type TugRecord = z.infer<typeof tugRecordSchema>;

export const DEFAULT_PROFILE_SETTINGS: ProfileSettings = {
  staff: DEFAULT_STAFF_SETTINGS, play: DEFAULT_PLAY_SETTINGS, pieces: DEFAULT_PIECES_SETTINGS, keyboard: DEFAULT_KEYBOARD_SETTINGS,
  barNumbers: DEFAULT_BAR_NUMBER_SETTINGS,
  noteNaming: 'B' satisfies NoteNaming, staffGap: 'short', keyLights: { enabled: false, afterWrong: 2 },
  earTrainer: { ...DEFAULT_EAR_TRAINER_SETTINGS },
};

export interface PieceRecord {
  completions: number;
  /** The piece's own XP (ft_1_13): the XP each of its passes earned it, as saved (`pieceXp`, or the frozen rules of older passes). */
  xp: number;
  /** The piece's level on the piece curve (`pieceLevels`). */
  level: LevelInfo;
  /** The saved three-star best, which the XP rules read. */
  bestStars: Stars;
  /** The best grade of a pass, 0 to 1 (`attemptGrade`): the first-try share, or the play score of a Tempo pass. */
  bestAccuracy: number;
  /** The five-star grade of the best pass: what the player sees (`passStarsFor`). */
  bestGrade: PassStars;
  firstCompletedAt: string;
  lastPlayedAt: string;
}

export interface ProgressSummary {
  totalXp: number;
  level: LevelInfo;
  /** Each skill's XP and level (ft_1_79); their XP sums to `totalXp`. */
  skills: SkillStandings;
  pieces: Record<string, PieceRecord>;
}

export function emptyProfile(id: string, name: string, createdAt: string): ProfileData {
  return { schemaVersion: PROFILE_SCHEMA_VERSION, id, name, createdAt, settings: structuredClone(DEFAULT_PROFILE_SETTINGS), attempts: [], tugs: [], trainerXp: 0, practice: structuredClone(EMPTY_PRACTICE_LOG), earPoints: 0 };
}

/**
 * The XP a play earns its piece: today's rules (`computePassXp`) on the history so far, then the helps in force (core_07),
 * when the config carries the modifier table (`modifiers`). Only the key light (ft_Y_06) is recorded as a help so far.
 */
function pieceXp(result: PieceResult, tempoPercent: number, helps: readonly HelpId[], litKeyLate: boolean, previous: { completions: number; bestStars: Stars } | undefined, config: ProgressionConfig): XpBreakdown {
  const xp = computePassXp(result, { completions: previous?.completions ?? 0, bestStars: previous?.bestStars ?? 0 }, config, tempoPercent);
  if (!config.modifiers || helps.length === 0) return xp;
  return { ...xp, total: applyHelpFactors(xp.total, helps, config.modifiers, litKeyLate) };
}

/** A pass's grade, 0 to 1: what it saved (a Tempo pass's play score), else its first-try share. */
export function attemptGrade(a: Pick<Attempt, 'grade' | 'result'>): number {
  return a.grade ?? a.result.accuracy;
}

/** Totals, level and per-piece records, folded from the attempt log. A piece's XP is what its passes saved, never recomputed. */
export function deriveProgress(profile: ProfileData, config: ProgressionConfig): ProgressSummary {
  let totalXp = 0;
  const pieces: Record<string, PieceRecord> = {};
  for (const a of profile.attempts) {
    totalXp += a.xp.total; // what the player was given then: 0 for a pass saved without a measure of its play (ft_1_13.AC2)
    const previous = pieces[a.pieceId];
    const earned = a.pieceXp ?? legacyPieceXp(a, previous ?? { completions: 0, bestStars: 0 });
    const xp = (previous?.xp ?? 0) + earned;
    const level = levelForXp(xp, config.pieceLevels);
    const grade = attemptGrade(a);
    pieces[a.pieceId] = previous
      ? {
          completions: previous.completions + 1,
          xp,
          level,
          bestStars: Math.max(previous.bestStars, a.stars) as Stars,
          bestAccuracy: Math.max(previous.bestAccuracy, grade),
          bestGrade: passStarsFor(Math.max(previous.bestAccuracy, grade)),
          firstCompletedAt: previous.firstCompletedAt,
          lastPlayedAt: a.at,
        }
      : { completions: 1, xp, level, bestStars: a.stars, bestAccuracy: grade, bestGrade: passStarsFor(grade), firstCompletedAt: a.at, lastPlayedAt: a.at };
  }
  for (const b of profile.tugs) totalXp += b.xp; // tugs add XP; they do not change a piece's stars or completions
  for (const e of profile.exchanges ?? []) totalXp += e.xp; // as do exchanges (ft_1_21.AC28)
  totalXp += profile.trainerXp; // the note-name trainer's right names (ft_0_17.AC3)
  return { totalXp, level: levelForXp(totalXp, config.levels), skills: skillStandings(skillXp(profile)), pieces };
}

/**
 * Add XP a trainer or a lesson paid (ft_0_17.AC3) to the skill it trained (ft_1_79). Whole XP, never negative, so the total only
 * grows; the trainer's rules decided the amount (`core/trainer`). What waits in the buffer goes to the skill whose answer makes
 * it whole. `levelUp` is the player level the XP reached, null when it reached none (ft_0_17.AC12); `rises` the skills that rose.
 */
export function addTrainerXp(profile: ProfileData, skill: Skill, xp: number, config: ProgressionConfig): { profile: ProfileData; before: ProgressSummary; after: ProgressSummary; levelUp: number | null; rises: SkillRise[]; paid: number } {
  const before = deriveProgress(profile, config);
  const { paid, carry } = throughBuffer(profile.xpCarry ?? 0, xp);
  const trained = trainedXp(profile);
  const next: ProfileData = { ...profile, trainerXp: profile.trainerXp + paid, xpCarry: carry, skillXp: { ...trained, [skill]: trained[skill] + paid } };
  const after = deriveProgress(next, config);
  const up = levelEvents(before, after)[0];
  return { profile: next, before, after, levelUp: up?.type === 'LevelUp' ? up.to : null, rises: skillRises(before.skills, after.skills), paid };
}

/**
 * The trainer XP's buffer (ft_0_10.AC8): `xp` (0 or more, a fraction allowed) joins what is waiting; the whole XP in it moves
 * on and the rest waits, below 1. The small epsilon keeps a sum that is whole in maths (0.1 + 0.9) from waiting a step.
 */
export function throughBuffer(carry: number, xp: number): { paid: number; carry: number } {
  const total = Math.max(0, carry) + Math.max(0, Number.isFinite(xp) ? xp : 0);
  const paid = Math.floor(total + 1e-9);
  const rest = Math.round(Math.max(0, total - paid) * 1e6) / 1e6;
  return rest >= 1 ? { paid: paid + 1, carry: 0 } : { paid, carry: rest };
}

/**
 * Pay an answer of an exercise (ft_0_10.AC11: a note name, an ear question, a chord, a scale), `worth` a share of what its item
 * holds (`ExerciseSitting`): what that adds to what the item has paid before (`exerciseXp`), through the trainer XP's buffer,
 * and the item recorded. Never lowers XP.
 */
export function payExercise(profile: ProfileData, key: string, answer: ExerciseAnswer, worth: number, today: DayString, config: ProgressionConfig): ReturnType<typeof addTrainerXp> {
  const items = profile.trainerItems ?? {};
  const { xp, paid } = exerciseXp(items[key], answer, worth, today);
  // paid first: XP from before the skills were kept is shared out by the items as they stood
  const outcome = addTrainerXp(profile, skillOfItem(key), xp, config);
  return { ...outcome, profile: { ...outcome.profile, trainerItems: recordExercise(items, key, answer, paid, today) } };
}

/** The student's levels on the concept ladders: those earned by playing, and above them those the placing round found (ft_1_74 rule 5). */
export function heldLevels(profile: Pick<ProfileData, 'ladderLevels' | 'placing'>): Record<string, number> {
  return higherOf(earnedLevels(profile), profile.placing?.found ?? {});
}

/**
 * The levels earned by playing, as saved. A save from before the reading ladder had branches (core_22 rule
 * 19) holds one level, `reading`, on a line of 54; `OLD_READING` gives each branch the level that holds every note that line
 * had reached by then (rounded up where a branch groups its black keys another way), so nothing learned is lost. The old number stays in the save, and a branch's own level counts once it
 * is higher.
 */
export function earnedLevels(profile: Pick<ProfileData, 'ladderLevels'>): Record<string, number> {
  const levels: Record<string, number> = { ...profile.ladderLevels };
  const old = OLD_READING.levels[Math.min(levels[OLD_READING.id] ?? 0, OLD_READING.levels.length) - 1];
  delete levels[OLD_READING.id];
  OLD_READING.branches.forEach((id, i) => {
    const from = old?.[i] ?? 0;
    if (from > (levels[id] ?? 0)) levels[id] = from;
  });
  return levels;
}

/** What each level of the old reading line (1 to 54) had reached on each branch; frozen (d064), never read from today's ladders. */
const OLD_READING = {
  id: 'reading',
  branches: ['reading-c4', 'reading-c3', 'reading-g4', 'reading-c5', 'reading-g2', 'reading-c2', 'reading-c6', 'reading-across'],
  levels: [
    [1, 0, 0, 0, 0, 0, 0, 0], [2, 0, 0, 0, 0, 0, 0, 0], [3, 0, 0, 0, 0, 0, 0, 0], [4, 0, 0, 0, 0, 0, 0, 0], [4, 0, 1, 0, 0, 0, 0, 0], [4, 0, 2, 0, 0, 0, 0, 0],
    [4, 0, 2, 1, 0, 0, 0, 0], [5, 0, 2, 1, 0, 0, 0, 0], [6, 0, 2, 1, 0, 0, 0, 0], [6, 1, 2, 1, 0, 0, 0, 0], [6, 2, 2, 1, 0, 0, 0, 0], [6, 3, 2, 1, 0, 0, 0, 0],
    [6, 4, 2, 1, 0, 0, 0, 0], [6, 5, 2, 1, 0, 0, 0, 0], [7, 5, 2, 1, 0, 0, 0, 0], [8, 5, 3, 1, 0, 0, 0, 0], [9, 5, 3, 1, 0, 0, 0, 0], [10, 6, 3, 1, 0, 0, 0, 0],
    [10, 7, 3, 1, 0, 0, 0, 0], [10, 7, 3, 1, 0, 0, 0, 1], [10, 7, 3, 1, 0, 0, 0, 2], [10, 7, 3, 1, 0, 0, 0, 3], [10, 7, 3, 1, 0, 0, 0, 4], [10, 7, 3, 1, 0, 0, 0, 5],
    [10, 7, 3, 1, 0, 0, 0, 6], [10, 7, 3, 1, 0, 0, 0, 7], [10, 7, 3, 1, 0, 0, 0, 8], [10, 7, 3, 2, 0, 0, 0, 8], [10, 7, 3, 3, 0, 0, 0, 8], [10, 7, 3, 4, 0, 0, 0, 8],
    [10, 7, 3, 5, 0, 0, 0, 8], [10, 7, 3, 6, 0, 0, 0, 8], [10, 7, 3, 6, 1, 0, 0, 8], [10, 7, 3, 6, 2, 0, 0, 8], [10, 7, 3, 6, 3, 0, 0, 8], [10, 7, 3, 6, 3, 1, 0, 8],
    [10, 7, 3, 6, 3, 2, 0, 8], [10, 7, 3, 6, 3, 3, 0, 8], [10, 7, 3, 6, 3, 4, 0, 8], [10, 7, 3, 7, 3, 4, 0, 8], [10, 7, 3, 8, 3, 4, 0, 8], [10, 7, 3, 8, 3, 4, 1, 8],
    [10, 7, 3, 8, 3, 4, 2, 8], [10, 7, 3, 8, 3, 4, 3, 8], [10, 7, 3, 8, 3, 4, 4, 8], [10, 7, 3, 8, 3, 4, 5, 8], [10, 7, 3, 8, 3, 4, 6, 8], [10, 7, 3, 8, 3, 4, 7, 8],
    [10, 7, 3, 11, 3, 4, 7, 8], [10, 7, 3, 11, 3, 4, 7, 8], [10, 7, 3, 11, 4, 5, 7, 8], [10, 7, 3, 11, 4, 6, 7, 8], [10, 7, 3, 11, 4, 6, 8, 8], [10, 7, 3, 11, 4, 6, 9, 8],
  ],
} as const;

/**
 * The profile with its level on each ladder raised by the practice record (core_22.AC14, `riseLevel`); the same profile when
 * none rose. A level the placing round found is earned, with all below it, once play passes it or the one above it by the
 * same rule (ft_1_74 rule 5).
 */
export function withLadderLevels(profile: ProfileData, ladders: readonly Ladder[], record: PracticeRecord): ProfileData {
  let next = profile;
  const earned = earnedLevels(profile);
  for (const ladder of ladders) {
    const from = earned[ladder.id] ?? 0, found = profile.placing?.found?.[ladder.id] ?? 0;
    const confirmed = found > from ? [found - 1, found].map((start) => riseLevel(ladder, record, start, ladders)).filter((to, i) => to >= found + i) : [];
    const level = Math.max(riseLevel(ladder, record, from, ladders), ...confirmed);
    if (level !== from) next = { ...next, ladderLevels: { ...next.ladderLevels, [ladder.id]: level } };
  }
  return next;
}

/** What asks a set list of lines or places, open to be started again at any time. */
const READ_ONCE = /^(lesson|test):/;

/**
 * Pay a finished line of a lesson, of Kiur's questions or of the test (ft_0_10.AC10): its XP (`lineXp`) by how new or due the
 * item is on `today`, through the trainer XP's buffer, into the `skill` it trains, and the item recorded. Never lowers XP. A
 * lesson's line and a place in the test pay once: played again, only what the answer is better by (AC17).
 */
export function payLine(profile: ProfileData, key: string, line: PlayedLine, today: DayString, config: ProgressionConfig, skill: Skill = skillOfItem(key)): { profile: ProfileData; xp: number; levelUp: number | null } {
  const items = profile.trainerItems ?? {};
  const worth = lineXp(line), had = items[key]?.paid ?? 0, once = READ_ONCE.test(key);
  const { profile: next, levelUp, paid } = addTrainerXp(profile, skill, once ? Math.max(0, worth - had) : worth * familiarity(items[key], today), config);
  const seen = recordTrainerItem(items, key, today);
  return { profile: { ...next, trainerItems: once ? { ...seen, [key]: { ...seen[key]!, paid: Math.max(had, worth) } } : seen }, xp: paid, levelUp };
}

/** How many finished sessions a profile keeps, the oldest dropped first (more than the comparison reads). */
export const TRAINER_SESSIONS_KEPT = 120;
/** The newest sessions of each trainer that others never push out: the comparison reads them, and a plan counts them (core_16). */
export const TRAINER_SESSIONS_EACH = 10;

/** Keep a finished trainer session, the latest last. */
export function addTrainerSession(profile: ProfileData, record: TrainerSessionRecord): ProfileData {
  const all = [...(profile.trainerSessions ?? []), record];
  let over = all.length - TRAINER_SESSIONS_KEPT;
  const kept = all.filter((s, i) => {
    if (over <= 0 || all.slice(i + 1).filter((later) => later.trainer === s.trainer).length < TRAINER_SESSIONS_EACH) return true;
    over -= 1;
    return false;
  });
  return { ...profile, trainerSessions: kept };
}

/**
 * Add the pitch trainer by ear's points (ft_1_10 AC5). Whole points, never negative, so the total only grows. They are kept apart
 * from XP: the level and the main XP do not read them (AC9).
 */
export function addEarPoints(profile: ProfileData, points: number): ProfileData {
  if (!Number.isInteger(points) || points < 0) throw new RangeError('ear points must be a whole number, 0 or more');
  return { ...profile, earPoints: profile.earPoints + points };
}

const EVENT_VERSION = 1;

export interface XpAwarded {
  type: 'XpAwarded';
  v: typeof EVENT_VERSION;
  pieceId: string;
  stars: Stars;
  /** The XP this pass earned the piece (ft_1_13, whatever the player got). */
  xp: XpBreakdown;
  /** The player's XP after the pass: more only when the pass came with a measure of its play (ft_0_10.AC9). */
  totalXp: number;
  /** More stars than ever before on this piece (not the first time). */
  newBest: boolean;
  /** The piece's XP after the pass, and its level before and after (ft_1_13). */
  piece: { xp: number; before: LevelInfo; after: LevelInfo };
}
export interface LevelUp {
  type: 'LevelUp';
  v: typeof EVENT_VERSION;
  from: number;
  to: number;
}
/** A skill rose (ft_1_79): what a choice at a level will listen to. */
export interface SkillLevelUp extends SkillRise {
  type: 'SkillLevelUp';
  v: typeof EVENT_VERSION;
}
/** Progression's own domain events, for the results screen. */
export type ProgressEvent = XpAwarded | LevelUp | SkillLevelUp;

export interface AttemptOutcome {
  profile: ProfileData;
  attempt: Attempt;
  before: ProgressSummary;
  after: ProgressSummary;
  events: ProgressEvent[];
}

/**
 * Add a finished piece to the profile and report what changed. The pass earns the piece its XP by the rules and the history
 * (ft_0_10's rule, now the piece's: ft_1_13). With a `measure` of the play, the player is paid by it (ft_0_10.AC9, d356): the
 * difficulty at the tempo played, by the grade and the steadiness, by how new or due the piece is today (`piece:<id>`), by
 * the hints and the helps, through the buffer; without one the player gets nothing. Never changes earlier attempts.
 */
export function recordAttempt(
  profile: ProfileData,
  result: PieceResult,
  config: ProgressionConfig,
  now: Date,
  play: PlayInfo = DEFAULT_PLAY_INFO,
  noteTimings: readonly SavedNoteTiming[] = [],
  helps: readonly HelpId[] = [],
  litKeyLate = false,
  dayOf: (iso: string) => DayString = (iso) => iso.slice(0, 10),
  measure?: PlayMeasure,
): AttemptOutcome {
  const before = deriveProgress(profile, config);
  const previous = before.pieces[result.chartId];
  const grade = passGrade(result, percentPlayed(play));
  const stars = starsFor(grade);
  const late = litKeyLate && helps.includes('litKey');
  const passXp = pieceXp(result, percentPlayed(play), helps, late, previous, config);
  // the consistency bonus, once: this pass first makes the piece retained with clean passes on several days
  const passes = [...profile.attempts.filter((a) => a.pieceId === result.chartId), { at: now.toISOString(), result, grade }].map((a) => ({
    day: dayOf(a.at), grade: 'grade' in a && a.grade !== undefined ? a.grade : a.result.accuracy, clean: a.result.firstTryCorrect === a.result.notes && a.result.mistakes === 0,
  }));
  const consistency = firstReachesConsistency(passes) ? config.xp.consistencyBonus : 0;
  const xp: XpBreakdown = consistency > 0 ? { ...passXp, bonus: passXp.bonus + consistency, total: passXp.total + consistency } : passXp;
  let playerXp: XpBreakdown = { ...xp, completion: 0, accuracy: 0, bonus: 0, total: 0 }; // no measure: the player gets nothing (ft_1_13.AC2)
  let paidState: Pick<ProfileData, 'xpCarry' | 'trainerItems'> = {};
  if (measure) {
    const key = `piece:${result.chartId}`;
    const items = profile.trainerItems ?? {};
    const today = dayOf(now.toISOString());
    const due = familiarity(items[key], today);
    const helped = config.modifiers && helps.length > 0 ? helpFactor(helps, config.modifiers, late) : 1;
    const { paid, carry } = throughBuffer(profile.xpCarry ?? 0, playXp(measure, grade) * due * passXp.hintFactor * helped);
    playerXp = { ...playerXp, replayFactor: due, bothHandsMultiplier: 1, total: paid };
    paidState = { xpCarry: carry, trainerItems: recordTrainerItem(items, key, today) };
  }
  const attempt: Attempt = {
    n: profile.attempts.length + 1,
    at: now.toISOString(),
    pieceId: result.chartId,
    contentVersion: result.contentVersion,
    stars,
    result: { ...result },
    play: { ...play, tempoPercent: wholePercent(play.tempoPercent) },
    noteTimings: noteTimings.map((t) => ({ ...t })),
    helps: [...helps],
    ...(late ? { litKeyLate: true as const } : {}),
    xp: playerXp,
    pieceXp: xp.total,
    ...(grade !== result.accuracy ? { grade } : {}),
  };
  const next: ProfileData = { ...profile, ...paidState, attempts: [...profile.attempts, attempt] };
  const after = deriveProgress(next, config);

  const events: ProgressEvent[] = [
    {
      type: 'XpAwarded', v: EVENT_VERSION, pieceId: result.chartId, stars, xp, totalXp: after.totalXp,
      newBest: previous !== undefined && passStarsFor(grade) > previous.bestGrade,
      piece: { xp: after.pieces[result.chartId]!.xp, before: previous?.level ?? levelForXp(0, config.pieceLevels), after: after.pieces[result.chartId]!.level },
    },
    ...levelEvents(before, after),
  ];
  return { profile: next, attempt, before, after, events };
}

/** The levels reached between two progress summaries, the player's first, then each skill's. Player levels lock no piece (ft_1_13.AC3). */
function levelEvents(before: ProgressSummary, after: ProgressSummary): ProgressEvent[] {
  return [
    ...(after.level.level > before.level.level ? [{ type: 'LevelUp' as const, v: EVENT_VERSION, from: before.level.level, to: after.level.level } satisfies LevelUp] : []),
    ...skillRises(before.skills, after.skills).map((rise): SkillLevelUp => ({ type: 'SkillLevelUp', v: EVENT_VERSION, ...rise })),
  ];
}

/**
 * Add a finished exchange (ft_1_21.AC28): its XP counts towards levels; earlier records are never changed. Its XP is priced
 * here, where the day's earlier exchanges are known: a question answered twice that day pays less from then on. Level-ups are
 * reported.
 */
export function addExchangeRecord(profile: ProfileData, record: ExchangeRecordData, config: ProgressionConfig, dayOf: (iso: string) => DayString = (iso) => iso.slice(0, 10)): { profile: ProfileData; before: ProgressSummary; after: ProgressSummary; events: ProgressEvent[] } {
  const before = deriveProgress(profile, config);
  const next: ProfileData = { ...profile, exchanges: [...(profile.exchanges ?? []), { ...record, xp: exchangeXp(record, answersToday(profile.exchanges, dayOf(record.at), dayOf)) }] };
  const after = deriveProgress(next, config);
  return { profile: next, before, after, events: levelEvents(before, after) };
}

/** An exchange's notes, and those right at the first try. */
const notesOf = ({ turns }: Pick<ExchangeRecordData, 'turns'>): PlayedNotes =>
  turns.reduce((sum, turn) => ({ of: sum.of + turn.notes, right: sum.right + turn.firstTry }), { of: 0, right: 0 });

/** What the player played with each character (ft_1_25.AC12); a save from before it was kept has it in its exchanges and in the rounds a character asked for. The auto-player's rounds are nobody's. */
export function playedWithCharacters(profile: Pick<ProfileData, 'playedWith' | 'exchanges' | 'rounds'>, dayOf: (iso: string) => DayString): PlayedWith {
  return profile.playedWith ?? fromPlays([
    ...(profile.exchanges ?? []).map((record) => ({ at: record.at, by: record.visitor, ...notesOf(record) })),
    ...(profile.rounds ?? []).flatMap(({ at, by, of, right, auto }) => (by === undefined || auto ? [] : [{ at, by, of, right }])),
  ], dayOf);
}

/** The profile after `play` with character `id` ended at `at`: an exchange, a round it asked for, a phrase it taught. */
export function addPlayedWith(profile: ProfileData, id: string, play: PlayedNotes | Pick<ExchangeRecordData, 'turns'>, at: string, dayOf: (iso: string) => DayString): ProfileData {
  return { ...profile, playedWith: { ...withPlayed(playedWithCharacters(profile, dayOf), id, dayOf(at), 'turns' in play ? notesOf(play) : play) } };
}
