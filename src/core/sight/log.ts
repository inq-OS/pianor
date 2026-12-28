/**
 * The First sight log of a player (ft_1_49 rule 11 until core_14 is built): the latest counted passages, the frame the
 * staircase stands at, and the reading baselines. Optional in the profile and with no version step (d069): absent reads
 * as an empty log. Pure.
 */
import { z } from 'zod';
import { median } from '../median';
import { pieceSightSchema, type PieceSight } from './firstPlay';
import type { SightMeasures } from './measures';
import type { SightRules } from './rules';
import type { Frame } from './staircase';

/** The log keeps this many passages; older ones fall out (the staircase looks at far fewer; the XP's best median forgets with them, a TODO in ft_1_49). */
export const SIGHT_LOG_LIMIT = 200;

const count = z.int().nonnegative();

export const frameSchema = z.object({
  level: z.int().positive(),
  bars: z.int().positive(),
  bpm: z.int().positive(),
  climb: z.union([z.literal(0), z.literal(1), z.literal(2)]),
});

export const sightRecordSchema = z.object({
  /** When it was played (ISO), and the player's local day (YYYY-MM-DD) the XP counts by. */
  at: z.string().min(1),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** The seed, the frame and the focus make the very passage again (the teacher's replay, slice 4). */
  seed: z.string().min(1),
  frame: frameSchema,
  focus: z.string().min(1),
  /** The level of the table the passage was written for: the frame's, or higher where the focus needs it (both hands). */
  level: z.int().positive(),
  cover: z.enum(['none', 'beat', 'bar']),
  notes: count,
  rightOnTime: count,
  beats: count,
  beatsKept: count,
  slips: count,
  recovered: count,
  xp: count,
  /** From the passage shown to its end, ms (core_24 rule 6); absent in older saves. */
  ms: count.optional(),
  /** Part of a baseline set (the reading baseline of ft_1_49). */
  baseline: z.boolean().optional(),
  /** Read while no piece was being learned: any music then stands for passages like the piece (rule 13); absent otherwise. */
  noPiece: z.boolean().optional(),
  /** A mark of the passage's notes (`passagePrint`): the teacher is shown it again only when its seed still gives them; absent in older saves. */
  print: count.optional(),
  /** The notes right on time in each bar that has notes, for the teacher's look at it; absent in older saves. */
  barsRight: z.array(count).optional(),
});

export const baselineSchema = z.object({
  /** When the set's last passage was played (ISO). */
  at: z.string().min(1),
  level: z.int().positive(),
  passages: z.int().positive(),
  /** The medians of the set's passages: right on time and pulse kept, 0 to 1. */
  rightOnTime: z.number().min(0).max(1),
  pulse: z.number().min(0).max(1),
});

export const sightLogSchema = z.object({
  /** Counted passages, oldest first. */
  passages: z.array(sightRecordSchema),
  /** The frame the next passage is written to, when the staircase or the student moved it from the start. */
  frame: frameSchema.optional(),
  baselines: z.array(baselineSchema).optional(),
  /** The pieces of the book by their first play (rule 9), oldest first, each once; apart from the passages, which the staircase, the XP and the plans count. */
  pieces: z.array(pieceSightSchema).optional(),
  /** The pieces played to the student (Listen, the teacher at the piano) before they played them: no first sight (rule 9). */
  heard: z.array(z.string().min(1)).optional(),
});

export type SightRecord = z.infer<typeof sightRecordSchema>;
export type SightLog = z.infer<typeof sightLogSchema>;
export type Baseline = z.infer<typeof baselineSchema>;

export const EMPTY_SIGHT_LOG: SightLog = { passages: [] };

export const rightShare = (r: Pick<SightRecord, 'notes' | 'rightOnTime'>) => (r.notes === 0 ? 1 : r.rightOnTime / r.notes);
export const pulseShare = (r: Pick<SightRecord, 'beats' | 'beatsKept'>) => (r.beats === 0 ? 1 : r.beatsKept / r.beats);

/** The record of a counted passage. */
export function sightRecord(input: { at: Date; day: string; seed: string; frame: Frame; focus: string; level: number; cover: SightRecord['cover']; measures: SightMeasures; xp: number; ms?: number; baseline?: boolean; noPiece?: boolean; print?: number }): SightRecord {
  const { measures: m } = input;
  return {
    at: input.at.toISOString(), day: input.day, seed: input.seed, frame: input.frame, focus: input.focus, level: input.level, cover: input.cover,
    notes: m.notes, rightOnTime: m.rightOnTime, beats: m.beats, beatsKept: m.beatsKept, slips: m.slips, recovered: m.recovered,
    xp: Math.max(0, Math.round(input.xp)), ...(input.ms === undefined ? {} : { ms: Math.max(0, Math.round(input.ms)) }), ...(input.baseline ? { baseline: true } : {}), ...(input.noPiece ? { noPiece: true } : {}),
    ...(input.print === undefined ? {} : { print: input.print }), barsRight: m.bars.map((b) => b.rightOnTime),
  };
}

/** The log with a counted passage added (the oldest falling out past the limit) and the frame the next passage gets. */
export function addSightRecord(log: SightLog, record: SightRecord, next: Frame): SightLog {
  return { ...log, passages: [...log.passages, record].slice(-SIGHT_LOG_LIMIT), frame: next };
}

/** The log with a piece's first play added; the same log when it holds one of that piece already. */
export function addPieceSight(log: SightLog, record: PieceSight): SightLog {
  const pieces = log.pieces ?? [];
  return pieces.some((p) => p.piece === record.piece) ? log : { ...log, pieces: [...pieces, record].slice(-SIGHT_LOG_LIMIT) };
}

/**
 * A baseline set just finished: the latest `rules.baseline.passages` records marked as baseline, all at one level, give
 * the medians. Null when the set is not complete.
 */
export function baselineOf(log: SightLog, rules: SightRules): Baseline | null {
  const set = log.passages.slice(-rules.baseline.passages);
  if (set.length < rules.baseline.passages || !set.every((r) => r.baseline === true)) return null;
  return {
    at: set.at(-1)!.at,
    level: set[0]!.level,
    passages: set.length,
    rightOnTime: median(set.map(rightShare))!,
    pulse: median(set.map(pulseShare))!,
  };
}

/** True when a baseline set is due: none yet, or the latest is `rules.baseline.againAfterDays` days old or more. */
export function baselineDue(log: SightLog, rules: SightRules, now: Date): boolean {
  const last = log.baselines?.at(-1);
  if (!last) return true;
  return now.getTime() - Date.parse(last.at) >= rules.baseline.againAfterDays * 24 * 3600 * 1000;
}

/** The player's local day of a moment, as the log keeps it. */
export function localDay(at: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}
