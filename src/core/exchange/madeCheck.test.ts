// Covers core_22.AC24: the questions made for a student, by the level they were made at.
import { describe, expect, it } from 'vitest';
import { exchangeRecordSchema } from '../progression/profile';
import type { ExchangeTurn, MadeAt } from './answer';
import { madeSums } from './madeCheck';

const turn = (wrong: number, made?: MadeAt): ExchangeTurn => ({ pair: 'p', wrong, firstTry: 8 - wrong, notes: 8, token: 'student', cracked: wrong > 0, ...(made ? { made } : {}) });
const record = (at: string, ...turns: ExchangeTurn[]) => ({ at, visitor: 'puuvaim', outcome: 'won' as const, turns, xp: 1 });

describe('how the made questions went, by their level (core_22.AC24)', () => {
  it('core_22.AC24 sums the made questions of a level over the exchanges read, and leaves the book\'s pairs out', () => {
    const three = { ladder: 'intervals', level: 3 }, four = { ladder: 'intervals', level: 4 };
    const records = [record('1998-10-01T10:00:00Z', turn(3, three)), record('1998-10-05T10:00:00Z', turn(0), turn(1, four), turn(0, three)), record('1998-10-06T10:00:00Z', turn(2, three))];
    expect(madeSums(records, '1998-10-02')).toEqual([
      { ...three, asked: 2, clean: 1, notes: 16, firstTry: 14 }, { ...four, asked: 1, clean: 0, notes: 8, firstTry: 7 },
    ]);
  });

  it('core_22.AC24 a saved exchange keeps the level, and one saved before it still reads', () => {
    for (const saved of [record('1998-10-01T10:00:00Z', turn(0, { ladder: 'intervals', level: 3 })), record('1998-10-01T10:00:00Z', turn(0, { ladder: 'intervals', level: 3, voice: 'oak-spirit', voiceShare: 0.75 })), record('1998-10-01T10:00:00Z', turn(0))]) {
      expect(exchangeRecordSchema.parse(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    }
  });
});
