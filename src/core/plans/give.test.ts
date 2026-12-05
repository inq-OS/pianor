// Covers core_16.AC4 (the road read from the assignments the teacher gives).
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum';
import { dropOwnPlan, giveAssignment, keepOwnPlan, ownPlanId, playerAssignments, shiftDay, takeBackAssignment } from './give.ts';
import type { Assignment } from './assignment.ts';

const empty: Curriculum = { base: 85, calendar: [], pieces: [] };
const book = (players: string[], extra: Partial<Assignment> = {}): Assignment => ({ plan: 'lesson-book', players, ...extra });

describe('giving a plan to a player (core_16 rule 6, the teacher\'s Plans page)', () => {
  it('core_16.AC4 a given plan is kept as an assignment of the curriculum, the other fields untouched', () => {
    const given = giveAssignment(empty, book(['p-1'], { opens: '1999-01-01', due: '1999-01-15', priority: 5, grading: 'medal' }));
    expect(given.assignments).toEqual([{ plan: 'lesson-book', players: ['p-1'], opens: '1999-01-01', due: '1999-01-15', priority: 5, grading: 'medal' }]);
    expect(given.pieces).toBe(empty.pieces);
  });

  it('giving the same plan and node to the same player again replaces the earlier one, in its place', () => {
    const first = giveAssignment(giveAssignment(empty, book(['p-1'], { due: '1999-01-15' })), { plan: 'other', players: ['p-1'] });
    const again = giveAssignment(first, book(['p-1'], { due: '1999-02-01' }));
    expect(again.assignments).toEqual([book(['p-1'], { due: '1999-02-01' }), { plan: 'other', players: ['p-1'] }]);
  });

  it('one node of the plan is another assignment than the whole plan', () => {
    const both = giveAssignment(giveAssignment(empty, book(['p-1'])), book(['p-1'], { node: 'half-step' }));
    expect(both.assignments).toHaveLength(2);
  });

  it('an assignment that breaks the format is refused (a priority out of 1 to 10, a bad day)', () => {
    expect(() => giveAssignment(empty, book(['p-1'], { priority: 11 }))).toThrow();
    expect(() => giveAssignment(empty, book(['p-1'], { due: '1999-1-5' }))).toThrow();
  });
  it('a day that does not exist (the 31st of a 30-day month, the 30th of February) is refused', () => {
    expect(() => giveAssignment(empty, book(['p-1'], { due: '2027-04-31' }))).toThrow();
    expect(() => giveAssignment(empty, book(['p-1'], { opens: '2027-02-30' }))).toThrow();
    expect(giveAssignment(empty, book(['p-1'], { due: '2028-02-29' })).assignments?.[0]?.due).toBe('2028-02-29');
  });
});

describe('the player\'s assignments and taking one back', () => {
  const two = giveAssignment(giveAssignment(giveAssignment(empty, book(['p-1'])), book(['p-2'])), { plan: 'other', players: ['p-1'] });

  it('lists the assignments given to one player by id, in the document\'s order', () => {
    expect(playerAssignments(two, 'p-1').map((a) => a.plan)).toEqual(['lesson-book', 'other']);
    expect(playerAssignments(empty, 'p-1')).toEqual([]);
  });

  it('taking one back removes only it; another player\'s stays', () => {
    const back = takeBackAssignment(two, playerAssignments(two, 'p-1')[0]!);
    expect(back.assignments).toEqual([book(['p-2']), { plan: 'other', players: ['p-1'] }]);
  });

  it('an assignment given to several players is taken back from the one player only', () => {
    const shared = giveAssignment(empty, book(['p-1', 'p-2']));
    expect(takeBackAssignment(shared, shared.assignments![0]!, 'p-1').assignments).toEqual([book(['p-2'])]);
  });

  it('the last one taken back leaves no assignments field', () => {
    const one = giveAssignment(empty, book(['p-1']));
    expect('assignments' in takeBackAssignment(one, one.assignments![0]!)).toBe(false);
  });
});

describe('days stepped on the page', () => {
  it('steps a day forward and back across months and years', () => {
    expect(shiftDay('1999-01-31', 1)).toBe('1999-02-01');
    expect(shiftDay('1999-01-01', -1)).toBe('1998-12-31');
    expect(shiftDay('2000-02-28', 7)).toBe('2000-03-06');
  });
});

describe('the teacher\'s own plan, started from a template (core_16 rule 7, the starter)', () => {
  const own = (id: string) => ({ schemaVersion: 1 as const, id, nodes: [{ id: 'a', kind: 'lesson' as const, ref: 'half-step' }], links: [], template: 'first-steps', templateVersion: 1 });

  it('core_16.AC7 a copy is kept in the curriculum\'s plans as the player\'s own, the same id again replacing it', () => {
    const kept = keepOwnPlan(empty, own('first-steps-own'));
    expect(kept.plans).toEqual([{ plan: 'first-steps-own', own: own('first-steps-own') }]);
    const again = keepOwnPlan(kept, { ...own('first-steps-own'), nodes: [] });
    expect(again.plans).toHaveLength(1);
    expect(again.plans![0]!.own!.nodes).toEqual([]);
  });

  it('dropping an own plan removes it, and none left leaves no field; a shipped plan listed stays', () => {
    const kept = keepOwnPlan({ ...empty, plans: [{ plan: 'lesson-book' }] }, own('first-steps-own'));
    expect(dropOwnPlan(kept, 'first-steps-own').plans).toEqual([{ plan: 'lesson-book' }]);
    expect(dropOwnPlan(dropOwnPlan(kept, 'lesson-book'), 'first-steps-own')).toEqual(empty);
  });

  it('a copy\'s id is the template\'s with "own", numbered past the ids taken', () => {
    expect(ownPlanId('first-steps', [])).toBe('first-steps-own');
    expect(ownPlanId('first-steps', ['first-steps-own', 'first-steps-own-2'])).toBe('first-steps-own-3');
  });
});
