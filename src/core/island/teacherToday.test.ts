import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum';
import type { PieceStatus } from '../curriculum/play';
import { DEFAULT_PRESENCE_RULES } from './presenceRules';
import { landingDue, teacherToday, type TeacherTodayInput } from './teacherToday';
import type { WorldState } from './worldState';

const world: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const curriculum: Curriculum = { base: 85, pieces: [{ piece: 'a', deadline: '1998-11-25', priority: 5 }], calendar: [], testWeekdays: [] };
const statuses: PieceStatus[] = [{ piece: 'a', plays: 5, mode: 'wait', level: 80, spread: 2, histogram: [], retained: false, expected: 90, predicted: 87, band: null, delta: 3, urgency: 1, colour: 'green' }];
const now = (over: Partial<TeacherTodayInput> = {}) => teacherToday({ day: '1998-11-20', minutes: 720, curriculum, statuses, world, ...over }, DEFAULT_PRESENCE_RULES);

describe('the teacher today (ft_1_27.AC2)', () => {
  it('ft_1_25.AC4 her boat is on its way in the days before the deadline, with the days left', () => {
    expect(now({ day: '1998-11-01' })).toEqual({ boat: null, checkup: null, next: null });
    expect(now()).toEqual({ boat: { progress: 2 / 7, days: 5 }, checkup: null, next: null });
    expect(now({ day: '1998-11-24' }).boat).toEqual({ progress: 6 / 7, days: 1 });
  });

  it('ft_1_27.AC2 on her day she has landed with the piece, before her time the boat is not in yet, after the check-up it is gone', () => {
    expect(now({ day: '1998-11-25' })).toEqual({ boat: { progress: 1, days: 0 }, checkup: { piece: 'a', deadline: '1998-11-25' }, next: null });
    const early = now({ day: '1998-11-25', curriculum: { ...curriculum, testTime: '17:00' } });
    expect(early).toMatchObject({ boat: { days: 0 }, checkup: null, next: 17 * 60 });
    expect(early.boat!.progress).toBeLessThan(1);
    const heard: WorldState = { ...world, teacherVisits: [{ day: '1998-11-25', piece: 'a', result: 'notYet' }] };
    expect(now({ day: '1998-11-25', world: heard })).toEqual({ boat: null, checkup: null, next: null });
  });

  it('ft_1_27.AC2 her landing shows once she is here, not after she was seen today and never over what the student has open', () => {
    const here = now({ day: '1998-11-25' });
    expect(landingDue(here, { seenToday: false, busy: false })).toBe(true);
    expect(landingDue(here, { seenToday: true, busy: false })).toBe(false);
    expect(landingDue(here, { seenToday: false, busy: true })).toBe(false);
    expect(landingDue(now(), { seenToday: false, busy: false })).toBe(false);
  });
});
