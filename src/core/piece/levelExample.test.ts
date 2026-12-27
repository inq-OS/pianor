// Covers ft_0_10.AC19.
import { describe, expect, it } from 'vitest';
import { SHIPPED_LADDERS as ladders } from '../../../tests/helpers/ladders';
import { noteName } from '../chart/pitch';
import { levelAhead, levelExample } from './levelExample';

const example = (id: string, level: number) => levelExample(ladders.find((l) => l.id === id)!, level, ladders);
const names = ({ chart, fresh }: ReturnType<typeof example>) => [...new Set(fresh.map((i) => noteName(chart.notes[i]!.spelling)))];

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

  it('ft_0_10.AC19 a new note is marked among the known ones', () => {
    expect(names(example('reading-c4', 4))).toEqual(['G4']);
    expect(example('reading-c4', 4).fresh.length).toBeLessThan(example('reading-c4', 4).chart.notes.length);
  });

  it('ft_0_10.AC19 a new note value is marked where it stands', () => {
    const { chart, fresh } = example('values', 2);
    expect(fresh.map((i) => chart.notes[i]!.dur)).toEqual([960, 960]);
  });

  it('ft_0_10.AC19 where the whole example is the new thing nothing is marked', () => {
    expect(example('reading-c4', 1).fresh).toEqual([]);
    expect(example('hands', 6).fresh).toEqual([]);
    expect(example('ear', 1).fresh).toEqual([]);
  });
});
