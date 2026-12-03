// Covers ft_1_47.AC1 and ft_1_47.AC2 (the first slice, on today's data).
import { describe, expect, it } from 'vitest';
import progressionJson from '../../../content/curriculum/progression.json';
import { parseProgressionConfig } from './config';
import { deriveProgress, emptyProfile, type Attempt, type ProfileData } from './profile';
import { countedValue, SKILL_AXES, skillChart } from './skillChart';

const config = parseProgressionConfig(progressionJson);

function attempt(n: number, over: { notes?: number; right?: number; names?: number; timing?: number; together?: number; both?: number; pieceId?: string }): Attempt {
  const notes = over.notes ?? 10;
  return {
    n, at: '1999-01-01T00:00:00Z', pieceId: over.pieceId ?? 'p', contentVersion: 1, stars: 2,
    result: {
      chartId: over.pieceId ?? 'p', contentVersion: 1, notes, firstTryCorrect: over.right ?? notes, mistakes: 0, accuracy: 1, rhythmErrorMs: null,
      hints: { noteNames: over.names ?? 0, fingers: 0 },
      bothHands: { notes: over.both ?? 0, together: over.together ?? 0 },
      ...(over.timing === undefined ? {} : { timing: { played: notes, onTime: notes, early: 0, late: 0, missed: 0, meanAbsErrorMs: 10, score: over.timing } }),
    },
    play: { mode: 'wait', tempoPercent: 100 }, noteTimings: [], helps: [],
    xp: { kind: 'first', completion: 0, accuracy: 0, bonus: 0, replayFactor: 1, hintFactor: 1, bothHandsMultiplier: 1, total: 0 },
  };
}

const chartOf = (profile: ProfileData) => skillChart(profile, deriveProgress(profile, config));
const axis = (profile: ProfileData, id: (typeof SKILL_AXES)[number]) => chartOf(profile).axes.find((a) => a.axis === id)!;
const withAttempts = (attempts: Attempt[]): ProfileData => ({ ...emptyProfile('p1', 'Tuvi', '1999-01-01T00:00:00Z'), attempts });

describe('the skill chart on today\'s data (ft_1_47)', () => {
  it('ft_1_47.AC1 draws one value per axis of the table, in order, and says it is estimated', () => {
    const chart = chartOf(emptyProfile('p1', 'Tuvi', '1999-01-01T00:00:00Z'));
    expect(chart.axes.map((a) => a.axis)).toEqual([...SKILL_AXES]);
    expect(chart.estimated).toBe(true);
  });

  it('ft_1_47.AC1 a new player has no evidence on any axis, which is null and not zero', () => {
    for (const a of chartOf(emptyProfile('p1', 'Tuvi', '1999-01-01T00:00:00Z')).axes) expect(a).toEqual({ axis: a.axis, best: null, now: null });
  });

  it('ft_1_47.AC1 the counted axes climb with the counters and stay under 100', () => {
    const profile = { ...emptyProfile('p1', 'Tuvi', '1999-01-01T00:00:00Z'), trainerXp: 1500, earPoints: 100 };
    expect(axis(profile, 'theory')).toEqual({ axis: 'theory', best: 50, now: 50 });
    expect(axis(profile, 'ear').now).toBe(countedValue(100, 1500));
    expect(countedValue(1e9, 1500)).toBeLessThanOrEqual(100);
  });

  it('ft_1_47.AC1 reading ignores plays that showed note names, and needs three plays to show', () => {
    const two = withAttempts([attempt(1, { right: 5 }), attempt(2, { right: 5 })]);
    expect(axis(two, 'reading').now).toBeNull();
    const three = withAttempts([attempt(1, { right: 5 }), attempt(2, { right: 5 }), attempt(3, { right: 5 }), attempt(4, { right: 10, names: 4 })]);
    expect(axis(three, 'reading').now).toBe(50);
  });

  it('ft_1_47.AC1 rhythm reads Tempo plays only, and technique the both-hands notes sounding together', () => {
    const plays = withAttempts([1, 2, 3].map((n) => attempt(n, { timing: 80, both: 10, together: 6 })).concat([attempt(4, {})]));
    expect(axis(plays, 'rhythm').now).toBe(80);
    expect(axis(plays, 'technique').now).toBe(60);
  });

  it('ft_1_47.AC1 the repertoire counts a piece once, learned or at five stars', () => {
    const base = withAttempts([]);
    const learned = { ...base, learning: { a: { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: null, learnedAt: '1999-01-02T00:00:00Z' } } } as ProfileData;
    expect(axis(learned, 'repertoire').now).toBe(countedValue(1, 8));
  });

  it('ft_1_47.AC2 the best never falls and the current value may: three clean plays, then a bad stretch', () => {
    const good = [1, 2, 3].map((n) => attempt(n, { right: 10 }));
    const bad = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => attempt(n, { right: 2 }));
    const after = axis(withAttempts([...good, ...bad]), 'reading');
    expect(after.best).toBe(100);
    expect(after.now).toBe(20);
    // more plays only add to the log, so the best of a longer log is never lower than that of a shorter one
    for (let i = 3; i <= 13; i++) expect(axis(withAttempts([...good, ...bad].slice(0, i)), 'reading').best).toBe(100);
  });
});
