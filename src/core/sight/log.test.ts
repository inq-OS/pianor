// Covers ft_1_49 rule 11 (the per-player log until core_14 is built) and the reading baseline set.
import { describe, expect, it } from 'vitest';
import rulesJson from '../../../content/trainer/sight.json';
import { addSightRecord, baselineDue, baselineOf, EMPTY_SIGHT_LOG, localDay, SIGHT_LOG_LIMIT, sightLogSchema, sightRecord, type SightLog } from './log';
import type { SightMeasures } from './measures';
import { parseSightRules } from './rules';

const rules = parseSightRules(rulesJson);
const frame = { level: 2, bars: 4, bpm: 60, climb: 0 as const };
const measures = (rightOnTime: number, beatsKept = 8): SightMeasures => ({ notes: 10, rightOnTime, beats: 8, beatsKept, slips: 0, recovered: 0, wrongKeys: 0, shapeRead: 0, bars: [] });
const at = (day: number) => new Date(Date.UTC(2000, 0, day, 12));
const add = (log: SightLog, day: number, right: number, baseline = false) =>
  addSightRecord(log, sightRecord({ at: at(day), day: localDay(at(day)), seed: `s${day}-${right}`, frame, focus: 'any', level: 2, cover: 'none', measures: measures(right), xp: 3.4, ...(baseline ? { baseline } : {}) }), frame);

describe('the First sight log', () => {
  it('keeps counted passages in the saved shape, whole XP, and the frame of the next passage', () => {
    const log = add(EMPTY_SIGHT_LOG, 1, 7);
    expect(sightLogSchema.parse(log)).toEqual(log);
    expect(log.passages[0]).toMatchObject({ notes: 10, rightOnTime: 7, beats: 8, beatsKept: 8, xp: 3 });
    expect(log.frame).toEqual(frame);
  });

  it('keeps only the latest passages', () => {
    let log = EMPTY_SIGHT_LOG;
    for (let i = 0; i < SIGHT_LOG_LIMIT + 3; i++) log = add(log, 1, i % 10);
    expect(log.passages).toHaveLength(SIGHT_LOG_LIMIT);
  });

  it('a baseline is the medians of a full set of baseline passages, and none before the set is full', () => {
    let log = add(EMPTY_SIGHT_LOG, 1, 10);
    for (let i = 0; i < rules.baseline.passages - 1; i++) log = add(log, 2, i < 5 ? 5 : 8, true);
    expect(baselineOf(log, rules)).toBeNull();
    log = add(log, 2, 8, true);
    expect(baselineOf(log, rules)).toMatchObject({ level: 2, passages: rules.baseline.passages, rightOnTime: 0.65, pulse: 1 });
  });

  it('is due with none yet, and again after the days of the rules', () => {
    const log: SightLog = { passages: [], baselines: [{ at: at(1).toISOString(), level: 1, passages: 10, rightOnTime: 0.5, pulse: 0.9 }] };
    expect(baselineDue(EMPTY_SIGHT_LOG, rules, at(1))).toBe(true);
    expect(baselineDue(log, rules, at(1 + rules.baseline.againAfterDays - 1))).toBe(false);
    expect(baselineDue(log, rules, at(1 + rules.baseline.againAfterDays))).toBe(true);
  });

  it('counts days in the player\'s own calendar', () => {
    expect(localDay(new Date(2000, 0, 5, 23, 59))).toBe('2000-01-05');
  });
});
