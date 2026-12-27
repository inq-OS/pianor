/**
 * A round of First sight after its passage was played (ft_1_49 rules 9 to 12): a first play is counted (the record in
 * the log, the staircase's next frame, the XP, a baseline set closed), the same passage again is not. Also the frame the
 * student sets, the default focus while a piece is learned (d335) and the marks of the strip of bars. Pure.
 */
import type { Chart } from '../chart';
import type { ProgressionConfig } from '../progression/config';
import { addSightRecord, baselineOf, localDay, pulseShare, rightShare, sightRecord, type Baseline, type SightLog, type SightRecord } from './log';
import type { SightMeasures } from './measures';
import { passagePrint } from './replay';
import type { SightRules } from './rules';
import { nextFrame, passageBars, type Frame } from './staircase';
import { readLevel, sightXp, type SightXp } from './xp';

/** A passage just played, as the round knows it. */
export interface PlayedPassage {
  at: Date;
  seed: string;
  frame: Frame;
  /** `focusId` of its focus. */
  focus: string;
  /** The level of the table it was written for (`passageLevel`). */
  level: number;
  /** The passage's music. */
  chart: Chart;
  cover: SightRecord['cover'];
  measures: SightMeasures;
  /** From the passage shown to its end, ms. */
  ms?: number;
  /** No piece was being learned when it was read. */
  noPiece?: boolean;
  /** Part of a baseline set; `last` on the set's last passage, which closes it. */
  baseline?: { last: boolean };
}

export interface CountedPassage {
  log: SightLog;
  record: SightRecord;
  xp: SightXp;
  /** The frame of the next passage, and which way the staircase stepped. */
  next: Frame;
  step: 'up' | 'down' | null;
  /** The baseline this passage closed, or null. */
  baseline: Baseline | null;
}

const likePiece = (focus: string) => focus.startsWith('piece-');

/**
 * Count a passage's first play: its record and the staircase's next frame in the log, and its XP. Null when the log
 * already has this seed: the same passage again is practice, shown but never counted (ft_1_49 rule 9, AC5).
 */
export function countPassage(log: SightLog, played: PlayedPassage, rules: SightRules, xpRules: ProgressionConfig['sight'], maxLevel: number): CountedPassage | null {
  if (log.passages.some((r) => r.seed === played.seed)) return null;
  const { measures, frame } = played;
  const day = localDay(played.at);
  const right = rightShare(measures);
  const pulse = pulseShare(measures);
  const xp = sightXp({ level: frame.level, bars: frame.bars, rightOnTime: right, pulse, day, ...(likePiece(played.focus) ? { worth: readLevel(played.chart, xpRules.levelScores) } : {}) }, log.passages, xpRules);
  const history = [...log.passages.map((r) => ({ frame: r.frame, rightOnTime: rightShare(r), pulse: pulseShare(r) })), { frame, rightOnTime: right, pulse }];
  const next = nextFrame(frame, history, rules, maxLevel, likePiece(played.focus) ? 'piece' : 'level');
  const record = sightRecord({
    at: played.at, day, seed: played.seed, frame, focus: played.focus, level: played.level, cover: played.cover, measures, xp: xp.total,
    ...(played.ms === undefined ? {} : { ms: played.ms }), ...(played.baseline ? { baseline: true } : {}), ...(played.noPiece ? { noPiece: true } : {}),
    print: passagePrint(played.chart),
  });
  let after = addSightRecord(log, record, next.frame);
  const baseline = played.baseline?.last ? baselineOf(after, rules) : null;
  if (baseline) after = { ...after, baselines: [...(after.baselines ?? []), baseline] };
  return { log: after, record, xp, next: next.frame, step: next.step, baseline };
}

/** A frame the student or the teacher set (rule 10: any frame, any time), inside the limits, at the start of its level's climb. */
export function chosenFrame(frame: Pick<Frame, 'level' | 'bars' | 'bpm'>, rules: SightRules, maxLevel: number): Frame {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));
  return { level: clamp(frame.level, 1, maxLevel), bars: passageBars(frame.bars, rules), bpm: clamp(frame.bpm, rules.bpm.min, rules.bpm.max), climb: 0 };
}

/**
 * The piece being learned (d335): of the player's learning records, the one played on the latest day and not learned yet;
 * null with none. Its traits are the default focus.
 */
export function learnedPiece(learning: Readonly<Record<string, { lastDay: string | null; learnedAt?: string }>> | undefined): string | null {
  let best: { id: string; day: string } | null = null;
  for (const [id, progress] of Object.entries(learning ?? {})) {
    if (progress.learnedAt !== undefined || progress.lastDay === null) continue;
    if (!best || progress.lastDay > best.day) best = { id, day: progress.lastDay };
  }
  return best?.id ?? null;
}

export type BarMark = 'good' | 'mid' | 'low';

/** Each bar's mark for the strip (rule 8): at the staircase's upper line, under its lower line, or between. */
export function barMarks(measures: Pick<SightMeasures, 'bars'>, rules: SightRules): BarMark[] {
  return measures.bars.map((b) => {
    const share = rightShare(b);
    return share >= rules.up.rightOnTime ? 'good' : share < rules.down.rightOnTime ? 'low' : 'mid';
  });
}
