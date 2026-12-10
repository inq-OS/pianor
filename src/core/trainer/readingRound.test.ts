// Covers ft_0_17.AC14.
import { describe, expect, it } from 'vitest';
import readingJson from '../../../content/ladders/reading.json';
import { parseLadder } from '../concepts';
import { Random } from '../random';
import { NEW_KEY_SHARE, pickTarget } from './noteTrainer';
import { nextNoteLevel, readingRange } from './readingRound';

const reading = parseLadder(readingJson);

describe('the note-name trainer on the reading ladder (ft_0_17.AC14)', () => {
  it('ft_0_17.AC14 a new student is asked the first level\'s notes; a student at a level is asked its notes and the next level\'s', () => {
    const first = readingRange(reading, 0);
    expect(first).toMatchObject({ keys: [60, 62], newKeys: [60, 62], low: 60, high: 62, to: 1 });
    const second = readingRange(reading, 1);
    expect(second).toMatchObject({ keys: [60, 62, 64], newKeys: [64], to: 2 });
  });

  it('ft_0_17.AC14 a level that adds no note is passed over, and at the top every note is asked with none new', () => {
    const both = reading.levels.find((l) => l.rule.kind === 'reading' && l.rule.bothStaves === true)!.level;
    expect(nextNoteLevel(reading, both - 1)).toBe(both + 1);
    const top = readingRange(reading, reading.levels.length);
    expect(top.newKeys).toBeUndefined();
    expect(top.keys).toHaveLength(61);
    expect(nextNoteLevel(reading, reading.levels.length)).toBeNull();
  });

  it('ft_0_17.AC14 the new notes come about one time in three, and never the same note twice in a row', () => {
    const range = readingRange(reading, 1);
    let previous: number | null = null, fresh = 0;
    const n = 3000;
    for (let i = 0; i < n; i++) {
      const target = pickTarget(Random.derive('seed', i), range, previous);
      expect(target).not.toBe(previous);
      if (target === 64) fresh++;
      previous = target;
    }
    // a third drawn from the new notes, plus E4's share of the draws from all three keys
    expect(fresh / n).toBeGreaterThan(1 / NEW_KEY_SHARE);
    expect(fresh / n).toBeLessThan(0.6);
  });
});
