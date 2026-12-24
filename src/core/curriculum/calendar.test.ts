import { describe, expect, it } from 'vitest';
import { addEntry, calendarDay, editEntry, lastLesson, MAX_ENTRY_TEXT, monthOf, monthWeeks, removeEntry, placeOf, restoreEntry } from './calendar';
import { HELPERS_PLAN_ID } from '../plans/helper';
import type { Curriculum } from './curriculum';

const none: Curriculum = { base: 85, pieces: [], calendar: [] };
const set: Curriculum = {
  base: 85, testWeekdays: [3],
  pieces: [{ piece: 'a', deadline: '2000-01-12', priority: 5 }],
  calendar: [
    { day: '2000-01-12', kind: 'note', text: 'Bring the blue book' },
    { day: '2000-01-12', kind: 'test', time: '17:00' },
    { day: '2000-01-12', kind: 'lesson', text: 'Left hand alone' },
    { day: '2000-01-12', kind: 'test', time: '09:30', piece: 'a' },
  ],
};

describe("the teacher's calendar (ft_1_26.AC4)", () => {
  it('ft_1_26.AC4 shows a month in whole weeks, Monday first', () => {
    const weeks = monthWeeks('2000-02-10');
    expect(weeks.map((w) => w[0])).toEqual(['2000-01-31', '2000-02-07', '2000-02-14', '2000-02-21', '2000-02-28']);
    expect(weeks.at(-1)!.at(-1)).toBe('2000-03-05');
    expect(monthWeeks('1999-02-01')).toHaveLength(4);
    expect(monthWeeks('2000-01-31')).toHaveLength(6);
  });

  it('turns the month over the year', () => {
    expect(monthOf('1999-12-31', 1)).toBe('2000-01-01');
    expect(monthOf('2000-01-31', -1)).toBe('1999-12-01');
    expect(monthOf('2000-01-31', 1)).toBe('2000-02-01');
  });

  it('ft_1_26.AC4 a day holds its deadlines, its tests by time, then her lessons and notes', () => {
    expect(calendarDay(set, '2000-01-12', '2000-01-10', 'p1')).toEqual({
      due: ['a'],
      given: [],
      tests: [{}, { time: '09:30', piece: 'a' }, { time: '17:00' }],
      own: [{ at: 2, kind: 'lesson', text: 'Left hand alone' }, { at: 0, kind: 'note', text: 'Bring the blue book' }],
    });
  });

  it('shows no weekly test day before today: what they were then is not kept', () => {
    expect(calendarDay(set, '2000-01-05', '2000-01-10', 'p1').tests).toEqual([]);
    expect(calendarDay(set, '2000-01-19', '2000-01-10', 'p1').tests).toEqual([{}]);
  });

  it('ft_1_26.AC4 she puts on a lesson with or without words, and a note only with some', () => {
    expect(addEntry(none, '2000-01-01', 'lesson', ' ').calendar).toEqual([{ day: '2000-01-01', kind: 'lesson' }]);
    expect(addEntry(none, '2000-01-01', 'note', ' two   words ').calendar).toEqual([{ day: '2000-01-01', kind: 'note', text: 'two words' }]);
    expect(addEntry(none, '2000-01-01', 'note', '  ')).toBe(none);
    expect(addEntry(none, '2000-01-01', 'note', 'x'.repeat(500)).calendar[0]!.text).toHaveLength(MAX_ENTRY_TEXT);
  });

  it('ft_1_26.AC4 she changes and takes off her own entries, never a test', () => {
    expect(editEntry(set, 2, 'Both hands').calendar[2]).toEqual({ day: '2000-01-12', kind: 'lesson', text: 'Both hands' });
    expect(editEntry(set, 2, '').calendar[2]).toEqual({ day: '2000-01-12', kind: 'lesson' });
    expect(editEntry(set, 0, '').calendar).toHaveLength(3);
    expect(removeEntry(set, 0).calendar.map((c) => c.kind)).toEqual(['test', 'lesson', 'test']);
    expect(removeEntry(set, 1)).toBe(set);
    expect(editEntry(set, 1, 'x')).toBe(set);
    expect(removeEntry(set, 9)).toBe(set);
  });

  it('ft_1_26.AC4 a plan or a lesson given to the player stands on its due day, another player\'s and a helper\'s do not', () => {
    const given = (plan: string, players: string[], due?: string) => ({ plan, players, priority: 5, grading: 'medal' as const, ...(due === undefined ? {} : { due }) });
    const mine = given('theory', ['p1', 'p2'], '2000-01-05');
    const with4 = { ...none, assignments: [mine, given('theory', ['p2'], '2000-01-05'), given(HELPERS_PLAN_ID, ['p1'], '2000-01-05'), given('songs', ['p1'])] };
    expect(calendarDay(with4, '2000-01-05', '2000-01-05', 'p1').given).toEqual([mine]);
    expect(calendarDay(with4, '2000-01-06', '2000-01-05', 'p1').given).toEqual([]);
  });

  it('ft_1_26.AC4 an entry is found again after another was changed or taken off, and one taken off goes back to its place', () => {
    const three = ['A', 'B', 'C'].reduce((c, text) => addEntry(c, '2000-01-03', 'note', text), none);
    const [a, b, c] = three.calendar as [(typeof three.calendar)[number], (typeof three.calendar)[number], (typeof three.calendar)[number]];
    const withoutA = removeEntry(three, placeOf(three, a, 0, 3));
    expect(placeOf(withoutA, b, 1, 3)).toBe(0);
    expect(editEntry(withoutA, placeOf(withoutA, b, 1, 3), 'B2').calendar.map((e) => e.text)).toEqual(['B2', 'C']);
    // its own words changed since: it keeps its place
    expect(placeOf(editEntry(three, 1, 'B2'), b, 1, 3)).toBe(1);
    expect(placeOf(removeEntry(three, 2), c, 2, 3)).toBe(-1);
    expect(restoreEntry(withoutA, 0, a)).toEqual(three);
  });

  it('ft_1_26.AC4 the last lesson with words is what the next one starts from', () => {
    const many = [['2000-01-03', 'first'], ['2000-01-10', 'second'], ['2000-01-11', ''], ['2000-01-20', 'planned']].reduce((c, [day, text]) => addEntry(c, day!, 'lesson', text!), none);
    expect(lastLesson(many, '2000-01-15')).toEqual({ day: '2000-01-10', text: 'second' });
    expect(lastLesson(none, '2000-01-15')).toBeNull();
  });
});
