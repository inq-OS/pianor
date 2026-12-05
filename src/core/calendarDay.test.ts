import { describe, expect, it } from 'vitest';
import { curriculumDocument } from './save/documents';
import { isCalendarDay, nearestCalendarDay } from './contracts';
import { dayNumber } from './curriculum/evaluate';

describe('a day that does not exist (the 31st of a 30-day month)', () => {
  it('is told apart from a real one, leap years included', () => {
    expect(isCalendarDay('2027-04-30')).toBe(true);
    expect(isCalendarDay('2027-04-31')).toBe(false);
    expect(isCalendarDay('2027-02-29')).toBe(false);
    expect(isCalendarDay('2028-02-29')).toBe(true);
    expect(isCalendarDay('2027-13-01')).toBe(false);
    expect(isCalendarDay('2027-4-30')).toBe(false);
  });

  it('is read as the last day of its month, so a hand-written save still opens', () => {
    expect(nearestCalendarDay('2027-04-31')).toBe('2027-04-30');
    expect(nearestCalendarDay('2027-02-30')).toBe('2027-02-28');
    expect(nearestCalendarDay('2027-06-00')).toBe('2027-06-01');
    expect(nearestCalendarDay('2027-12-31')).toBe('2027-12-31');
  });

  it('in a stored curriculum (a piece deadline, a calendar entry, an assignment) loads, and the deadline counts in days again', () => {
    const text = JSON.stringify({
      schemaVersion: 1, base: 85,
      pieces: [{ piece: 'p', deadline: '2027-04-31', priority: 5 }],
      calendar: [{ day: '2027-02-30', kind: 'lesson' }],
      assignments: [{ plan: 'lesson-book', players: ['a'], due: '2027-06-31' }],
    });
    const c = curriculumDocument.parse(text);
    expect(c.pieces[0]?.deadline).toBe('2027-04-30');
    expect(c.calendar[0]?.day).toBe('2027-02-28');
    expect(c.assignments?.[0]?.due).toBe('2027-06-30');
    expect(dayNumber('2027-05-02') - dayNumber(c.pieces[0]!.deadline)).toBe(2);
  });
});
