// Covers ft_0_17.AC14.
import { describe, expect, it } from 'vitest';
import { isWhiteKey } from '../chart/pitch';
import { Random } from '../random';
import { NOTE_ROUND_RULES, createRound, noteWorth, pickTarget, pressKey, regrown } from './noteTrainer';
import { growingRange, nextNoteLevel, readingRange } from './readingRound';
import { shippedLadders } from '../../../tests/helpers/ladders';

const reading = shippedLadders('reading');

const tops = Object.fromEntries(reading.map((l) => [l.id, l.levels.length]));

describe('the note-name trainer on the reading ladder (ft_0_17.AC14)', () => {
  it('ft_0_17.AC14 a new student is asked the first level\'s notes; a student at a level is asked its notes and the next level\'s', () => {
    const first = readingRange(reading, {});
    expect(first).toMatchObject({ keys: [60, 62], newKeys: [60, 62], low: 60, high: 62, to: { ladder: 'reading-c4', level: 1 } });
    const second = readingRange(reading, { 'reading-c4': 1 });
    expect(second).toMatchObject({ keys: [60, 62, 64], newKeys: [64], to: { ladder: 'reading-c4', level: 2 } });
  });

  it('ft_0_17.AC14 a level that adds no key is passed over, and at the top every note is asked with none new', () => {
    // both staves at once (level 7) and the flats after the sharps (level 9) add no key
    expect(nextNoteLevel(reading, { 'reading-c4': 6 })).toEqual({ ladder: 'reading-c4', level: 8 });
    expect(nextNoteLevel(reading, { 'reading-c4': 8 })).toEqual({ ladder: 'reading-c4', level: 10 });
    const top = readingRange(reading, tops);
    expect(top.newKeys).toBeUndefined();
    expect(top.keys).toHaveLength(61);
    expect(nextNoteLevel(reading, tops)).toBeNull();
  });

  it('ft_0_17.AC14 the round climbs one branch at a time in teaching order, and asks the notes of a position learned out of order too', () => {
    // the middle C position done: the left hand's position from C3 to G3 is next
    expect(nextNoteLevel(reading, { 'reading-c4': 10 })).toEqual({ ladder: 'reading-c3', level: 1 });
    // a student who met C5 to E5 in pieces: those keys are asked, and the climb stays on the first position
    const range = readingRange(reading, { 'reading-c4': 3, 'reading-c5': 3 });
    expect(range).toMatchObject({ keys: [60, 62, 64, 65, 67, 72, 74, 76], newKeys: [67], to: { ladder: 'reading-c4', level: 4 } });
  });

  it('ft_0_17.AC14 every key is reached by climbing from nothing, and no branch opens before what it grows from', () => {
    const levels: Record<string, number> = {};
    for (let to = nextNoteLevel(reading, levels); to; to = nextNoteLevel(reading, levels)) {
      for (const [id, level] of Object.entries(reading.find((l) => l.id === to.ladder)!.branch!.after)) expect(levels[id] ?? 0).toBeGreaterThanOrEqual(level);
      levels[to.ladder] = to.level;
    }
    expect(readingRange(reading, levels).keys).toHaveLength(61);
  });

  it('ft_0_17.AC14 the new notes come about one time in three, and never the same note twice in a row', () => {
    const range = readingRange(reading, { 'reading-c4': 1 });
    let previous: number | null = null, fresh = 0;
    const n = 3000;
    for (let i = 0; i < n; i++) {
      const target = pickTarget(Random.derive('seed', i), range, previous);
      expect(target).not.toBe(previous);
      if (target === 64) fresh++;
      previous = target;
    }
    // a third drawn from the new notes, plus E4's share of the draws from all three keys
    expect(fresh / n).toBeGreaterThan(1 / NOTE_ROUND_RULES.newKeyEvery);
    expect(fresh / n).toBeLessThan(0.6);
  });

  it('ft_0_17.AC15 the round goes on ahead of the level while fewer than three notes are unsure', () => {
    const allBut = (...keys: number[]) => (item: string) => !keys.includes(Number(item.slice(5)));
    // nothing shown yet: three notes to begin with
    expect(readingRange(reading, {}, allBut()).keys).toEqual([60, 62, 64]);
    // C4 and D4 shown known: three more come in at once, the level still 0, and all of them are the new ones
    const ahead = readingRange(reading, {}, allBut(60, 62));
    expect(ahead).toMatchObject({ keys: [60, 62, 64, 65, 67], newKeys: [60, 62, 64, 65, 67], to: { ladder: 'reading-c4', level: 1 } });
    // three unsure notes among those met: no more than the next level's
    expect(readingRange(reading, { 'reading-c4': 4 }, allBut(60, 62)).keys).toEqual(readingRange(reading, { 'reading-c4': 4 }).keys);
    // every note sure: every white key, and no end without one
    expect(readingRange(reading, {}, () => false).keys).toHaveLength(36);
  });

  it('ft_0_17.AC15 a quick student is asked no black key before their level, or the next one, teaches it', () => {
    const black = (levels: Record<string, number>) => readingRange(reading, levels, () => false).keys.filter((k) => !isWhiteKey(k));
    expect(black({})).toEqual([]);
    expect(black({ 'reading-c4': 5 })).toEqual([]);
    // the sharps are the next level's: that level's black keys come, the others still wait
    const sharps = readingRange(reading, { 'reading-c4': 6 });
    expect(sharps.newKeys!.some((k) => !isWhiteKey(k))).toBe(true);
    expect(black({ 'reading-c4': 6 })).toEqual(sharps.keys.filter((k) => !isWhiteKey(k)));
  });

  it('ft_0_17.AC15 a record read just after the round began counts at once: the first right answer changes neither the notes nor the XP they hold', () => {
    const known = new Set<number>();
    const round = createRound(growingRange(reading, {}, (item) => !known.has(Number(item.slice(5)))), 'late-record');
    expect(Object.keys(noteWorth(round.range))).toHaveLength(3);
    // the record arrives: the notes of a learned piece are sure
    for (const key of [60, 62, 64, 65, 67, 69]) known.add(key);
    const read = regrown(round);
    expect(read.target).toBe(round.target);
    const answered = pressKey(read, read.target, 0).round;
    expect(answered.found).toBe(1);
    expect(noteWorth(answered.range)).toEqual(noteWorth(read.range));
    // a step's round has nothing to ask again
    const step = createRound({ low: 60, high: 67 }, 'step');
    expect(regrown(step)).toBe(step);
  });
});
