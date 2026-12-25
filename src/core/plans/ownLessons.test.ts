// Covers ft_1_43.AC7 (a teacher's own lesson given to a student, on their road).
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum';
import { playerRoads } from './playerRoad.ts';
import { giveOwnLesson, OWN_LESSONS_PLAN, ownLessonsGiven, takeBackOwnLesson } from './ownLessons.ts';

const empty: Curriculum = { base: 85, calendar: [], pieces: [] };
const fields = { players: ['p-1'], opens: '1999-01-01', priority: 5, grading: 'medal' as const };
const own = (c: Curriculum) => c.plans?.find((p) => p.plan === OWN_LESSONS_PLAN)?.own;

describe('a teacher\'s own lesson given to a student (ft_1_43.AC7)', () => {
  it('ft_1_43.AC7 the first lesson given starts the plan of the teacher\'s lessons, with the lesson as its node and the assignment of that node', () => {
    const given = giveOwnLesson(empty, 'my-lesson', fields);
    expect(own(given)?.nodes).toEqual([{ id: 'my-lesson', kind: 'lesson', ref: 'my-lesson' }]);
    expect(own(given)?.links).toEqual([]);
    expect(given.assignments).toEqual([{ plan: OWN_LESSONS_PLAN, node: 'my-lesson', ...fields }]);
  });

  it('each next lesson joins the end of the plan, suggested after the one before', () => {
    const two = giveOwnLesson(giveOwnLesson(empty, 'my-lesson', fields), 'my-half-step', fields);
    expect(own(two)?.nodes.map((n) => n.id)).toEqual(['my-lesson', 'my-half-step']);
    expect(own(two)?.links).toEqual([{ from: 'my-lesson', to: 'my-half-step', kind: 'suggests' }]);
    expect(ownLessonsGiven(two, 'p-1').map((a) => a.node)).toEqual(['my-lesson', 'my-half-step']);
  });

  it('giving a lesson again changes its dates in place, never a second node', () => {
    const again = giveOwnLesson(giveOwnLesson(empty, 'my-lesson', fields), 'my-lesson', { ...fields, due: '1999-01-08' });
    expect(own(again)?.nodes).toHaveLength(1);
    expect(again.assignments).toEqual([{ plan: OWN_LESSONS_PLAN, node: 'my-lesson', ...fields, due: '1999-01-08' }]);
  });

  it('ft_1_43.AC7 the student\'s road shows the given lesson, suggested, and its medal counts it done', () => {
    const given = giveOwnLesson(empty, 'my-lesson', fields);
    const input = { curriculum: given, shipped: new Map(), who: { id: 'p-1' }, today: '1999-01-01', piecesDone: new Set<string>(), tests: new Set<string>() };
    const [mine] = playerRoads({ ...input, medals: {} });
    expect(mine?.plan.id).toBe(OWN_LESSONS_PLAN);
    expect(mine?.road.suggested).toBe('my-lesson');
    const [done] = playerRoads({ ...input, medals: { 'my-lesson': 'gold' } });
    expect(done?.road.nodes.find((n) => n.id === 'my-lesson')?.state).toBe('done');
  });

  it('a lesson given for a later day is on the road from that day, the others before it', () => {
    const given = giveOwnLesson(giveOwnLesson(empty, 'now', { ...fields, opens: '1999-01-01' }), 'later', { ...fields, opens: '1999-01-05' });
    const shown = (curriculum: Curriculum, today: string) => playerRoads({ curriculum, shipped: new Map(), who: { id: 'p-1' }, today, medals: {}, piecesDone: new Set(), tests: new Set() }).map((r) => r.plan.nodes.map((n) => n.id));
    expect(shown(given, '1999-01-04')).toEqual([['now']]);
    expect(shown(given, '1999-01-05')).toEqual([['now', 'later']]);
    expect(shown(giveOwnLesson(empty, 'later', { ...fields, opens: '1999-01-05' }), '1999-01-04')).toEqual([]);
  });

  it('taking a lesson back takes its node out, joins its neighbours, and leaves the others given', () => {
    let c = empty;
    for (const id of ['a', 'b', 'c']) c = giveOwnLesson(c, id, fields);
    const back = takeBackOwnLesson(c, 'b', 'p-1');
    expect(own(back)?.nodes.map((n) => n.id)).toEqual(['a', 'c']);
    expect(own(back)?.links).toEqual([{ from: 'a', to: 'c', kind: 'suggests' }]);
    expect(ownLessonsGiven(back, 'p-1').map((a) => a.node)).toEqual(['a', 'c']);
  });

  it('taking the last lesson back leaves no plan and no assignment, as before any was given', () => {
    const back = takeBackOwnLesson(giveOwnLesson(empty, 'my-lesson', fields), 'my-lesson', 'p-1');
    expect(back.plans).toBeUndefined();
    expect(back.assignments).toBeUndefined();
  });

  it('a lesson id that is no plan node id is refused', () => {
    expect(() => giveOwnLesson(empty, 'Not An Id!', fields)).toThrow();
  });
});
