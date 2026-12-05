import { describe, expect, it } from 'vitest';
import { curriculumDocument } from './save/documents';
import { isCalendarDay, nearestCalendarDay } from './contracts';
import { dayNumber } from './curriculum/evaluate';

describe('a day that does not exist (the 31st of a 30-day month)', () => {
  it('is told apart from a real one, leap years included', () => {
    expect(isCalendarDay('1999-04-30')).toBe(true);
    expect(isCalendarDay('1999-04-31')).toBe(false);
    expect(isCalendarDay('1999-02-29')).toBe(false);
    expect(isCalendarDay('2000-02-29')).toBe(true);
    expect(isCalendarDay('1999-13-01')).toBe(false);
    expect(isCalendarDay('1999-4-30')).toBe(false);
  });

  it('is read as the last day of its month, so a hand-written save still opens', () => {
    expect(nearestCalendarDay('1999-04-31')).toBe('1999-04-30');
    expect(nearestCalendarDay('1999-02-30')).toBe('1999-02-28');
    expect(nearestCalendarDay('1999-06-00')).toBe('1999-06-01');
    expect(nearestCalendarDay('1999-12-31')).toBe('1999-12-31');
  });

  it('in a stored curriculum (a piece deadline, a calendar entry, an assignment) loads, and the deadline counts in days again', () => {
    const text = JSON.stringify({
      schemaVersion: 1, base: 85,
      pieces: [{ piece: 'p', deadline: '1999-04-31', priority: 5 }],
      calendar: [{ day: '1999-02-30', kind: 'lesson' }],
      assignments: [{ plan: 'lesson-book', players: ['a'], due: '1999-06-31' }],
    });
    const c = curriculumDocument.parse(text);
    expect(c.pieces[0]?.deadline).toBe('1999-04-30');
    expect(c.calendar[0]?.day).toBe('1999-02-28');
    expect(c.assignments?.[0]?.due).toBe('1999-06-30');
    expect(dayNumber('1999-05-02') - dayNumber(c.pieces[0]!.deadline)).toBe(2);
  });
});
