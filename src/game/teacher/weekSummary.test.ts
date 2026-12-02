import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { MAX_WEEK_PIECES, weekSchema } from '../../core/errands/week';
import type { BarPlay, PracticeLog } from '../../core/progression';
import { weekSummary, weekWanted } from './weekSummary';

/** One whole play of a two-bar piece in Wait mode, a minute apart per bar. */
function play(piece: string, day: string): BarPlay[] {
  return [0, 1].map((bar) => ({ pieceId: piece, bar, at: `${day}T10:0${bar}:00Z`, mode: 'wait', tempoPercent: 100, section: null, notes: 4, firstTry: 4, timing: null, misses: [] }));
}

const base = {
  player: 'p1', now: new Date('1998-11-18T12:00:00Z'), today: '1998-11-18', level: 3.6, progress: 0.25,
  barsOf: () => 2, dayOf: (iso: string) => iso.slice(0, 10),
};

describe("the player's week for the phone page (ft_Y_18.AC6)", () => {
  it('ft_Y_18.AC6 counts the minutes of each day from Monday, the level and the pieces with deadlines', () => {
    const log: PracticeLog = { bars: [...play('a', '1998-11-16'), ...play('a', '1998-11-17'), ...play('a', '1998-11-18')] };
    const curriculum: Curriculum = { base: 85, calendar: [], pieces: [{ piece: 'a', deadline: '1998-12-01', priority: 3 }, { piece: 'gone', deadline: '1998-12-05', priority: 3 }] };
    const week = weekSummary({ ...base, log, curriculum, titleOf: (p) => (p === 'a' ? 'Song A' : undefined) });
    expect(weekSchema.safeParse(week).success).toBe(true);
    expect(week).toMatchObject({ player: 'p1', written: Date.parse('1998-11-18T12:00:00.000Z'), minutes: [1, 1, 1, 0, 0, 0, 0], today: 2, level: 3, progress: 0.25 });
    expect(week.pieces).toContainEqual({ title: 'Song A', deadline: '1998-12-01', level: 100, expected: 88 });
    expect(week.pieces).toContainEqual(expect.objectContaining({ title: 'gone', deadline: '1998-12-05', level: null }));
  });

  it('ft_Y_18.AC6 has no pieces without a curriculum and keeps at most the most urgent pieces', () => {
    expect(weekSummary({ ...base, log: { bars: [] }, curriculum: null, titleOf: () => 'x' }).pieces).toEqual([]);
    const pieces = Array.from({ length: MAX_WEEK_PIECES + 3 }, (_, i) => ({ piece: `p${i}`, deadline: '1998-12-01', priority: 3 }));
    const week = weekSummary({ ...base, log: { bars: [] }, curriculum: { base: 85, calendar: [], pieces }, titleOf: () => 'A long title '.repeat(10) });
    expect(week.pieces).toHaveLength(MAX_WEEK_PIECES);
    expect(week.pieces[0]!.title).toHaveLength(80);
    expect(weekSchema.safeParse(week).success).toBe(true);
  });
});

describe('when the room writes the week (ft_Y_18 step 5)', () => {
  it('ft_Y_18.AC6 only while the helper is on and a phone is paired; with none, or no answer, the book is left alone', () => {
    const status = { on: true, paired: true, homePort: 4174, addresses: [] };
    expect(weekWanted({ ok: true, value: status })).toBe(true);
    expect(weekWanted({ ok: true, value: { ...status, paired: false } })).toBe(false);
    expect(weekWanted({ ok: true, value: { ...status, on: false } })).toBe(false);
    expect(weekWanted({ ok: false, why: 'offline' })).toBe(false);
    expect(weekWanted(null)).toBe(false);
  });
});
