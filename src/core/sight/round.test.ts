// Covers ft_1_49.AC5 (only the first play of a passage counts) and the round's bookkeeping: the staircase's next frame,
// the log, the XP and the baseline set; the frame the student sets and the focus that follows a piece being learned.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import progressionJson from '../../../content/curriculum/progression.json';
import sightJson from '../../../content/trainer/sight.json';
import { parseProgressionConfig } from '../progression/config';
import { EMPTY_SIGHT_LOG, type SightLog } from './log';
import type { SightMeasures } from './measures';
import { barMarks, chosenFrame, countPassage, learnedPiece, type PlayedPassage } from './round';
import { parseSightRules } from './rules';
import type { Frame } from './staircase';

const rules = parseSightRules(sightJson);
const xpRules = parseProgressionConfig(progressionJson).sight;
const MAX_LEVEL = 7;
const frame: Frame = { level: 2, bars: 4, bpm: 60, climb: 0 };

const EASY = chartWith([60, 62, 64, 62].map((midi, i) => ({ tick: i * 480, dur: 480, midi })), { tempoMap: [{ tick: 0, bpm: 60 }] });
/** Eighths leaping an octave with sharps, fast. */
const HARD = chartWith(Array.from({ length: 32 }, (_, i) => ({ tick: i * 240, dur: 240, midi: i % 2 ? 78 + (i % 3) : 61 + (i % 5) })), { tempoMap: [{ tick: 0, bpm: 132 }] });

const measures = (notes: number, right: number, beats = 8, kept = 8): SightMeasures => ({
  notes, rightOnTime: right, beats, beatsKept: kept, slips: notes - right, recovered: 0, wrongKeys: 0, shapeRead: 0,
  bars: [{ bar: 0, notes, rightOnTime: right }],
});

const played = (seed: string, m: SightMeasures, at = new Date(2000, 0, 1, 10), extra: Partial<PlayedPassage> = {}): PlayedPassage => ({
  at, seed, frame, focus: 'any', level: frame.level, chart: EASY, cover: 'none', measures: m, ...extra,
});

describe('counting a First sight passage', () => {
  it('ft_1_49.AC5: the first play counts, the same passage again is not counted', () => {
    const first = countPassage(EMPTY_SIGHT_LOG, { ...played('a', measures(10, 10)), ms: 41_000.4 }, rules, xpRules, MAX_LEVEL);
    expect(first!.record.ms).toBe(41_000); // core_24 rule 6: what the passage's pay is weighed by
    expect(first).not.toBeNull();
    expect(first!.log.passages).toHaveLength(1);
    expect(first!.xp.total).toBeGreaterThan(0);
    expect(first!.record.xp).toBe(first!.xp.total);
    expect(countPassage(first!.log, played('a', measures(10, 10)), rules, xpRules, MAX_LEVEL)).toBeNull();
    expect(countPassage(first!.log, played('b', measures(10, 10)), rules, xpRules, MAX_LEVEL)).not.toBeNull();
  });

  it('keeps the staircase\'s next frame in the log: up after 3 of 5 at the line', () => {
    let log: SightLog = EMPTY_SIGHT_LOG;
    const steps: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      const counted = countPassage(log, played(`s${i}`, measures(10, 10)), rules, xpRules, MAX_LEVEL)!;
      log = counted.log;
      steps.push(counted.step);
    }
    expect(steps).toEqual([null, null, 'up']);
    expect(log.frame).toEqual({ ...frame, bpm: frame.bpm + rules.bpm.step, climb: 1 });
  });

  it('pays by the frame\'s level, and never less than 1', () => {
    const none = countPassage(EMPTY_SIGHT_LOG, played('z', measures(10, 0, 8, 0)), rules, xpRules, MAX_LEVEL)!;
    expect(none.xp.total).toBe(1);
    const both = countPassage(EMPTY_SIGHT_LOG, played('h', measures(10, 10), undefined, { level: 4 }), rules, xpRules, MAX_LEVEL)!;
    expect(both.xp.passage).toBe(xpRules.perLevel * frame.level);
    expect(both.record.level).toBe(4);
  });

  it('ft_1_49.AC7 a passage like a piece pays by the music in it, whatever the frame\'s level', () => {
    const high: Frame = { ...frame, level: 7 };
    const pay = (chart: PlayedPassage['chart'], at: Frame) => countPassage(EMPTY_SIGHT_LOG, played('p', measures(10, 10), undefined, { chart, frame: at, focus: 'piece-x' }), rules, xpRules, MAX_LEVEL)!.xp.passage;
    expect(pay(EASY, high)).toBe(pay(EASY, frame));
    expect(pay(EASY, high)).toBeLessThan(xpRules.perLevel * 2);
    expect(pay(HARD, frame)).toBeGreaterThan(xpRules.perLevel * 5);
    expect(pay(HARD, frame)).toBeLessThanOrEqual(xpRules.perLevel * MAX_LEVEL);
  });

  it('ft_1_49.AC6 in passages like a piece the level stays however many are played', () => {
    let log: SightLog = EMPTY_SIGHT_LOG;
    let at = frame;
    for (let i = 0; i < 60; i++) {
      const counted = countPassage(log, played(`p${i}`, measures(10, 10), undefined, { frame: at, focus: 'piece-x' }), rules, xpRules, MAX_LEVEL)!;
      log = counted.log;
      at = counted.next;
      expect(at.level).toBe(frame.level);
    }
    expect(at.bpm).toBeGreaterThan(frame.bpm + 20);
  });

  it('closes a baseline set with its medians on the last passage of the set', () => {
    let log: SightLog = EMPTY_SIGHT_LOG;
    const n = rules.baseline.passages;
    for (let i = 0; i < n; i++) {
      const counted = countPassage(log, played(`b${i}`, measures(10, i % 2 === 0 ? 8 : 6), undefined, { baseline: { last: i === n - 1 } }), rules, xpRules, MAX_LEVEL)!;
      log = counted.log;
      if (i < n - 1) expect(counted.baseline).toBeNull();
      else expect(counted.baseline).toMatchObject({ passages: n, rightOnTime: 0.7, pulse: 1, level: frame.level });
    }
    expect(log.baselines).toHaveLength(1);
    expect(log.passages.every((r) => r.baseline === true)).toBe(true);
  });
});

describe('the frame the student sets', () => {
  it('stays inside the limits and starts the level\'s climb again', () => {
    expect(chosenFrame({ level: 3, bars: 6, bpm: 90 }, rules, MAX_LEVEL)).toEqual({ level: 3, bars: 8, bpm: 90, climb: 0 });
    expect(chosenFrame({ level: 99, bars: 99, bpm: 999 }, rules, MAX_LEVEL)).toEqual({ level: MAX_LEVEL, bars: rules.bars.max, bpm: rules.bpm.max, climb: 0 });
    expect(chosenFrame({ level: 0, bars: 1, bpm: 1 }, rules, MAX_LEVEL)).toEqual({ level: 1, bars: rules.bars.min, bpm: rules.bpm.min, climb: 0 });
  });
});

describe('the piece being learned (d335)', () => {
  const progress = (lastDay: string | null, learnedAt?: string) => ({ lastDay, ...(learnedAt ? { learnedAt } : {}) });
  it('is the piece in learning played last and not learned yet', () => {
    expect(learnedPiece(undefined)).toBeNull();
    expect(learnedPiece({ a: progress(null) })).toBeNull();
    expect(learnedPiece({ a: progress('2000-01-02'), b: progress('2000-01-05'), c: progress('2000-01-09', '2000-01-09T00:00:00Z') })).toBe('b');
  });
});

describe('the strip of bars', () => {
  it('marks each bar by its share right on time against the staircase\'s lines', () => {
    const m = { ...measures(12, 9), bars: [{ bar: 0, notes: 4, rightOnTime: 4 }, { bar: 1, notes: 4, rightOnTime: 3 }, { bar: 2, notes: 4, rightOnTime: 1 }, { bar: 3, notes: 0, rightOnTime: 0 }] };
    expect(barMarks(m, rules)).toEqual(['good', 'mid', 'low', 'good']);
  });
});
