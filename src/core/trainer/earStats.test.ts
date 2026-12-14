import { describe, expect, it } from 'vitest';
import { earStats } from './earStats';
import { emptyRecord, keepAnswers } from './practiceRecord';

const day = () => '2000-01-10';
const at = '2000-01-10T10:00:00.000Z';
const ask = (item: string, firstTry: boolean) => ({ item, firstTry, ...(firstTry ? { latencyMs: 1000 } : {}) });

describe('ft_1_10.AC19 the ear stats', () => {
  const answers = [
    ask('ear:60', true), ask('ear:60', false), ask('ear:64', true),
    ask('ear:up4', true), ask('eari:60:up4', true),
    ask('ear:up4', false), ask('eari:62:up4', false),
    ask('eaq:up4', true), ask('ear:down3', true), ask('eari:67:down3', true),
  ];
  const stats = earStats(keepAnswers(emptyRecord(), answers, at, day));

  it('lists the notes by pitch with their asks and misses', () => {
    expect(stats.notes.map((n) => [n.midi, n.row.asked, n.row.missed])).toEqual([[60, 2, 1], [64, 1, 0]]);
  });

  it('lists each interval pooled, down before up, with the quiz', () => {
    expect(stats.intervals.map((i) => i.semitones)).toEqual([-3, 4]);
    const third = stats.intervals[1]!;
    expect([third.row?.asked, third.row?.missed]).toEqual([2, 1]);
    expect(third.quiz?.asked).toBe(1);
  });

  it('shows how the same interval went from each first note', () => {
    const third = stats.intervals[1]!;
    expect(third.byRoot.map((r) => [r.midi, r.row.asked, r.row.missed])).toEqual([[60, 1, 0], [62, 1, 1]]);
  });

  it('is empty for an empty record, and respects the days read', () => {
    expect(earStats(emptyRecord())).toEqual({ notes: [], intervals: [] });
    expect(earStats(keepAnswers(emptyRecord(), answers, at, day), '2000-02-01').notes).toEqual([]);
  });
});
