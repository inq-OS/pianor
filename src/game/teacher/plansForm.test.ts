// Covers core_16.AC4: the assignment the Plans page gives, read by the road.
import { describe, expect, it } from 'vitest';
import { draftAssignment, giveDraft, listPage, newLessonDraft, newOwnPlanDraft, newPlanDraft, ownPlanGiven, stepPlanDraft } from './plansForm';
import type { Curriculum } from '../../core/curriculum/curriculum';
import type { Plan } from '../../core/plans/plan';
import { OWN_LESSONS_PLAN } from '../../core/plans/ownLessons';

const today = '1999-01-10';

describe('the Plans page\'s draft of an assignment (core_16 rule 6)', () => {
  it('starts on today, with no due day, priority 5 and medals', () => {
    expect(newPlanDraft('lesson-book', today)).toEqual({ plan: 'lesson-book', opens: today, due: null, priority: 5, grading: 'medal' });
  });

  it('the opening day steps forward, never before today, and pushes a due day before it along', () => {
    let d = stepPlanDraft(newPlanDraft('p', today), 'opens', -7, today);
    expect(d.opens).toBe(today);
    d = stepPlanDraft({ ...d, due: '1999-01-12' }, 'opens', 7, today);
    expect(d).toMatchObject({ opens: '1999-01-17', due: '1999-01-17' });
  });

  it('the due day starts from the opening day; stepped before it, it is none again', () => {
    let d = stepPlanDraft(newPlanDraft('p', today), 'due', 7, today);
    expect(d.due).toBe('1999-01-17');
    d = stepPlanDraft(d, 'due', -1, today);
    expect(d.due).toBe('1999-01-16');
    d = stepPlanDraft(d, 'due', -7, today);
    expect(d.due).toBeNull();
    expect(stepPlanDraft(d, 'due', -1, today).due).toBeNull();
  });

  it('the priority stays within 1 to 10', () => {
    expect(stepPlanDraft(newPlanDraft('p', today), 'priority', 10, today).priority).toBe(10);
    expect(stepPlanDraft(newPlanDraft('p', today), 'priority', -10, today).priority).toBe(1);
  });

  it('the draft becomes an assignment of the whole plan to the player, with no due day when none is set', () => {
    expect(draftAssignment(newPlanDraft('lesson-book', today), 'p-1')).toEqual({ plan: 'lesson-book', players: ['p-1'], opens: today, priority: 5, grading: 'medal' });
    expect(draftAssignment({ ...newPlanDraft('lesson-book', today), due: '1999-02-01' }, 'p-1').due).toBe('1999-02-01');
  });
});

describe('a teacher\'s own lesson given on the Plans page (ft_1_43.AC7)', () => {
  const empty = { base: 85, calendar: [], pieces: [] };
  it('ft_1_43.AC7 the draft gives the lesson\'s node on the plan of the teacher\'s lessons, with the form\'s dates', () => {
    const draft = { ...newLessonDraft('my-lesson', today), due: '1999-01-17' };
    const given = giveDraft(empty, draft, 'p-1');
    expect(given.assignments).toEqual([{ plan: OWN_LESSONS_PLAN, node: 'my-lesson', players: ['p-1'], opens: today, due: '1999-01-17', priority: 5, grading: 'medal' }]);
    expect(given.plans?.[0]?.own?.nodes.map((n) => n.ref)).toEqual(['my-lesson']);
  });

  it('a plan\'s draft gives the whole plan, as before', () => {
    expect(giveDraft(empty, newPlanDraft('lesson-book', today), 'p-1').assignments).toEqual([draftAssignment(newPlanDraft('lesson-book', today), 'p-1')]);
  });
});

describe('a plan written on the studio\'s plans desk, given on the Plans page (ft_1_43 rule 5)', () => {
  const empty: Curriculum = { base: 85, calendar: [], pieces: [] };
  const own: Plan = { schemaVersion: 1, id: 'my-plan', version: 1, title: 'Summer', nodes: [{ id: 'a', kind: 'lesson', ref: 'half-step' }], links: [] };

  it('gives the student a copy of the plan with its assignment, and is ticked then', () => {
    expect(ownPlanGiven(empty, own)).toBe('no');
    const given = giveDraft(empty, newOwnPlanDraft(own, today), 'p-1');
    expect(given.assignments).toMatchObject([{ plan: 'my-plan', players: ['p-1'], opens: today }]);
    expect(given.plans).toMatchObject([{ plan: 'my-plan', own }]);
    expect(ownPlanGiven(given, own)).toBe('same');
  });

  it('a plan changed in the studio since is marked, and giving it again gives it as it now is', () => {
    const given = giveDraft(empty, newOwnPlanDraft(own, today), 'p-1');
    const after: Plan = { ...own, nodes: [...own.nodes, { id: 'b', kind: 'lesson', ref: 'whole-step' }] };
    expect(ownPlanGiven(given, after)).toBe('changed');
    const again = giveDraft(given, newOwnPlanDraft(after, today), 'p-1');
    expect(ownPlanGiven(again, after)).toBe('same');
    expect(again.plans).toHaveLength(1);
  });
});

describe('the pages of the Plans page\'s lists', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'];
  it('every row is on one page, in order, and a full page adds no empty one', () => {
    expect([0, 1, 2].flatMap((page) => listPage(rows, page, 2).rows)).toEqual(rows);
    expect(listPage(rows, 0, 2).pages).toBe(3);
    expect(listPage(rows, 0, 5).pages).toBe(1);
    expect(listPage([], 0, 5)).toEqual({ rows: [], page: 0, pages: 1 });
  });

  it('a page emptied by a row taken back falls back to the last one there is, and a page with no room holds one row', () => {
    expect(listPage(rows.slice(0, 4), 2, 2)).toEqual({ rows: ['c', 'd'], page: 1, pages: 2 });
    expect(listPage(rows, 1, 0.4)).toEqual({ rows: ['b'], page: 1, pages: 5 });
  });
});
