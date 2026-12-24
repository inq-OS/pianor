// Covers ft_1_49.AC11: what the teacher asks of First sight, and the day's count of it.
import { describe, expect, it } from 'vitest';
import { sightTaskSchema, sightToday, taskFocusId, type SightTask, type TaskFocus } from './assigned';
import { focusId, focusOfId } from './focus';
import type { SightLog, SightRecord } from './log';

const read = (focus: string, day = '2000-01-05', more: Partial<SightRecord> = {}): SightRecord => ({
  at: `${day}T10:00:00.000Z`, day, seed: `${focus}-${day}`, frame: { level: 1, bars: 4, bpm: 60, climb: 0 }, focus, level: 1, cover: 'none',
  notes: 10, rightOnTime: 8, beats: 8, beatsKept: 8, slips: 0, recovered: 0, xp: 3, ...more,
});
const log = (...passages: SightRecord[]): SightLog => ({ passages });
const task = (focus: TaskFocus, perDay = 3): SightTask => ({ focus, perDay });

describe("the day's passages of the teacher's task", () => {
  it('ft_1_49.AC11 are those read today with its focus', () => {
    const played = log(read('intervals-2', '2000-01-04'), read('intervals-2'), read('any'), read('intervals-4'), read('intervals-2'));
    expect(sightToday(task({ kind: 'intervals', widest: 2 }), played, '2000-01-05', null)).toEqual({ done: 2, of: 3 });
  });

  it('ft_1_49.AC11 with any music asked are all of today, but for a baseline set', () => {
    const played = log(read('any'), read('rhythm'), read('any', '2000-01-05', { baseline: true }));
    expect(sightToday(task({ kind: 'any' }), played, '2000-01-05', null)).toEqual({ done: 2, of: 3 });
  });

  it('ft_1_49.AC11 like the piece follow the piece being learned, and are any music with none', () => {
    const played = log(read('piece-old'), read('piece-new'), read('any'));
    expect(sightToday(task({ kind: 'piece' }), played, '2000-01-05', 'new').done).toBe(1);
    expect(sightToday(task({ kind: 'piece' }), played, '2000-01-05', null).done).toBe(3);
  });

  it('ft_1_49.AC11 may be more than were asked', () => {
    expect(sightToday(task({ kind: 'any' }, 1), log(read('any'), read('any')), '2000-01-05', null)).toEqual({ done: 2, of: 1 });
  });
});

describe('the name of a focus', () => {
  const focuses: TaskFocus[] = [
    { kind: 'any' }, { kind: 'rhythm' }, { kind: 'staves' }, { kind: 'intervals', widest: 4 },
    { kind: 'key', fifths: 0, chromatic: false }, { kind: 'key', fifths: -3, chromatic: true }, { kind: 'key', fifths: 7, chromatic: false },
  ];

  it.each(focuses)('ft_1_49.AC12 reads back as the focus: %o', (focus) => {
    const name = taskFocusId(focus, null);
    expect(focusOfId(name)).toEqual(focus);
    expect(sightTaskSchema.safeParse({ focus, perDay: 5 }).success).toBe(true);
    expect(focus.kind === 'piece' ? '' : focusId(focus)).toBe(name);
  });

  it('ft_1_49.AC12 of a piece gives its id, and an unknown name nothing', () => {
    expect(focusOfId('piece-little-steps')).toEqual({ kind: 'piece', id: 'little-steps' });
    expect(focusOfId('scales')).toBeNull();
  });
});
