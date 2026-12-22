// Covers ft_1_49.AC7: XP of a counted passage, the day's share, the new-best bonus; nothing taken away.
import { describe, expect, it } from 'vitest';
import progressionJson from '../../../content/curriculum/progression.json';
import { parseProgressionConfig } from '../progression/config';
import type { SightRecord } from './log';
import { sightXp } from './xp';

const rules = parseProgressionConfig(progressionJson).sight;
const record = (day: string, level: number, rightOnTime: number): SightRecord => ({
  at: `${day}T10:00:00.000Z`, day, seed: 's', frame: { level, bars: 4, bpm: 60, climb: 0 }, focus: 'any', level, cover: 'none',
  notes: 100, rightOnTime: Math.round(rightOnTime * 100), beats: 10, beatsKept: 10, slips: 0, recovered: 0, xp: 1,
});

describe('First sight XP', () => {
  it('pays by the level, right on time and pulse kept, at least 1', () => {
    expect(sightXp({ level: 3, bars: 4, rightOnTime: 1, pulse: 1, day: '2000-01-01' }, [], rules).total).toBe(rules.perLevel * 3);
    expect(sightXp({ level: 3, bars: 4, rightOnTime: 0.5, pulse: 0.8, day: '2000-01-01' }, [], rules).total).toBe(Math.round(rules.perLevel * 3 * 0.4));
    expect(sightXp({ level: 1, bars: 4, rightOnTime: 0, pulse: 0, day: '2000-01-01' }, [], rules).total).toBe(1);
  });

  it('pays 8 bars twice what 4 bars pay: twice the reading', () => {
    const pay = (bars: number) => sightXp({ level: 3, bars, rightOnTime: 1, pulse: 1, day: '2000-01-01' }, [], rules).total;
    expect(pay(8)).toBe(2 * pay(4));
  });

  it('pays the passages past the fifth of a day a share, never nothing', () => {
    const today = Array.from({ length: rules.fullPerDay }, () => record('2000-01-02', 2, 0.5));
    const later = sightXp({ level: 4, bars: 4, rightOnTime: 1, pulse: 1, day: '2000-01-02' }, today, rules);
    expect(later).toMatchObject({ later: true, passage: Math.round(rules.perLevel * 4 * rules.laterShare) });
    const nextDay = sightXp({ level: 4, bars: 4, rightOnTime: 1, pulse: 1, day: '2000-01-03' }, today, rules);
    expect(nextDay).toMatchObject({ later: false, passage: rules.perLevel * 4 });
    expect(sightXp({ level: 1, bars: 4, rightOnTime: 0, pulse: 0, day: '2000-01-02' }, today, rules).total).toBe(1);
  });

  it('pays the gain bonus once per new best median of the latest passages at a level', () => {
    const nine = Array.from({ length: rules.gainWindow - 1 }, (_, i) => record(`2000-02-${String(i + 1).padStart(2, '0')}`, 2, 0.6));
    // the tenth makes the first median: a first best
    expect(sightXp({ level: 2, bars: 4, rightOnTime: 0.6, pulse: 1, day: '2000-03-01' }, nine, rules).gain).toBe(rules.gainPerLevel * 2);
    const ten = [...nine, record('2000-03-01', 2, 0.6)];
    // the same median again is no new best
    expect(sightXp({ level: 2, bars: 4, rightOnTime: 0.6, pulse: 1, day: '2000-03-02' }, ten, rules).gain).toBe(0);
    // a median above the best pays once; then the same median is no longer new
    const better = [...ten, ...Array.from({ length: 5 }, (_, i) => record(`2000-03-1${i}`, 2, 0.9))];
    expect(sightXp({ level: 2, bars: 4, rightOnTime: 0.9, pulse: 1, day: '2000-04-01' }, better, rules).gain).toBe(rules.gainPerLevel * 2);
    const after = [...better, record('2000-04-01', 2, 0.9)];
    expect(sightXp({ level: 2, bars: 4, rightOnTime: 0.6, pulse: 1, day: '2000-04-02' }, after, rules).gain).toBe(0);
    // another level keeps its own medians
    expect(sightXp({ level: 3, bars: 4, rightOnTime: 1, pulse: 1, day: '2000-04-02' }, after, rules).gain).toBe(0);
  });

  it('ft_1_49.AC7 pays the bonus of easy music by its worth, and of hard music by the level the median is of', () => {
    const before = Array.from({ length: rules.gainWindow - 1 }, () => record('2000-01-01', 2, 1));
    const gain = (worth: number) => sightXp({ level: 2, worth, bars: 4, rightOnTime: 0, pulse: 1, day: '2000-02-01' }, before, rules).gain;
    expect(gain(1)).toBe(rules.gainPerLevel);
    expect(gain(7)).toBe(rules.gainPerLevel * 2);
  });

  it('compares the gain by the frame\'s level, not the level a passage was written at', () => {
    // both-hands passages of a level 1 frame, written at level 4: they count for the frame's level 1
    const written = Array.from({ length: rules.gainWindow - 1 }, (_, i) => ({ ...record(`2000-05-${String(i + 1).padStart(2, '0')}`, 1, 0.9), level: 4 }));
    expect(sightXp({ level: 1, bars: 4, rightOnTime: 0.9, pulse: 1, day: '2000-06-01' }, written, rules).gain).toBe(rules.gainPerLevel);
    expect(sightXp({ level: 4, bars: 4, rightOnTime: 0.9, pulse: 1, day: '2000-06-01' }, written, rules).gain).toBe(0);
  });
});
