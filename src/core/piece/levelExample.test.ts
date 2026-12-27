// Covers ft_0_10.AC19.
import { describe, expect, it } from 'vitest';
import { SHIPPED_LADDERS as ladders } from '../../../tests/helpers/ladders';
import { noteName } from '../chart/pitch';
import { levelAhead, levelExample } from './levelExample';

const example = (id: string, level: number) => levelExample(ladders.find((l) => l.id === id)!, level, ladders);
const fresh = ({ chart, known }: ReturnType<typeof example>) => chart.notes.filter((_, i) => !known.includes(i));

describe('the example of a ladder\'s next level (ft_0_10.AC19)', () => {
  it('ft_0_10.AC19 a row shows the level after the one reached, and the last one once all are', () => {
    expect(levelAhead({ reached: 0, top: 10 })).toBe(1);
    expect(levelAhead({ reached: 3, top: 10 })).toBe(4);
    expect(levelAhead({ reached: 10, top: 10 })).toBe(10);
  });

  it('ft_0_10.AC19 every level of every ladder has an example to show and play', () => {
    for (const ladder of ladders) for (const { level } of ladder.levels) {
      expect(levelExample(ladder, level, ladders).chart.notes.length, `${ladder.id} ${level}`).toBeGreaterThan(0);
    }
  });

  it('ft_0_10.AC19 a new note stands out from the known ones', () => {
    expect([...new Set(fresh(example('reading-c4', 4)).map((n) => noteName(n.spelling)))]).toEqual(['G4']);
    expect(example('reading-c4', 4).known.length).toBeGreaterThan(0);
  });

  it('ft_0_10.AC19 a new note value stands out where it stands', () => {
    expect(fresh(example('values', 2)).map((n) => n.dur)).toEqual([960, 960]);
  });

  it('ft_0_10.AC19 where the new thing is a rest every note is known', () => {
    const { chart, known } = example('values', 4);
    expect(chart.rests.length).toBeGreaterThan(0);
    expect(known).toHaveLength(chart.notes.length);
  });

  it('ft_0_10.AC19 where the whole example is the new thing no note counts as known', () => {
    const both = ladders.find((l) => l.id === 'reading-c4')!.levels.find((l) => l.rule.kind === 'reading' && l.rule.bothStaves)!;
    for (const [id, level] of [['reading-c4', 1], ['reading-c4', both.level], ['hands', 6], ['intervals', 3], ['ear', 1]] as const) expect(example(id, level).known, `${id} ${level}`).toEqual([]);
  });
});
