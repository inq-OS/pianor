// Covers ft_1_34.AC1, ft_1_34.AC2, core_16.AC4.
import { describe, expect, it } from 'vitest';
import { assignedNodes, type Assignment } from '../plans/assignment';
import { checkPlan, type Plan } from '../plans/plan';
import { road } from '../plans/road';
import type { Curriculum } from './curriculum';
import { lessonCall, phoneCall, telephoneCall } from './phoneCall';

const curriculum = (pieces: { piece: string; deadline: string; priority?: number }[]): Curriculum => ({
  base: 85, calendar: [], pieces: pieces.map((p) => ({ priority: 5, ...p })),
});
const none = new Set<string>();
const call = (c: Curriculum, learned = none, begun = none, known = (id: string) => id !== '') =>
  phoneCall(c, { learned: (id) => learned.has(id), begun: (id) => begun.has(id), known });

describe('the telephone in the room (ft_1_34)', () => {
  it('ft_1_34.AC1 rings for a curriculum piece whose learning has not begun', () => {
    expect(call(curriculum([{ piece: 'a', deadline: '1998-12-01' }]))).toEqual({ piece: 'a', ringing: true });
  });

  it('ft_1_34.AC1 is quiet with no curriculum, or once every curriculum piece is learned', () => {
    expect(call(curriculum([]))).toBeNull();
    expect(call(curriculum([{ piece: 'a', deadline: '1998-12-01' }]), new Set(['a']), new Set(['a']))).toBeNull();
  });

  it('ft_1_34.AC2 a call goes to the new piece due first, the higher priority on the same day', () => {
    const c = curriculum([
      { piece: 'late', deadline: '1998-12-20' },
      { piece: 'low', deadline: '1998-12-05', priority: 2 },
      { piece: 'high', deadline: '1998-12-05', priority: 9 },
    ]);
    expect(call(c)).toEqual({ piece: 'high', ringing: true });
  });

  it('ft_1_34.AC2 a new piece rings before one already begun; with none new, the begun one is picked up without a ring', () => {
    const c = curriculum([{ piece: 'begun', deadline: '1998-12-01' }, { piece: 'new', deadline: '1998-12-30' }]);
    expect(call(c, none, new Set(['begun']))).toEqual({ piece: 'new', ringing: true });
    expect(call(c, new Set(['new']), new Set(['begun', 'new']))).toEqual({ piece: 'begun', ringing: false });
  });

  it('ft_1_34.AC2 a piece the game does not have never calls', () => {
    expect(call(curriculum([{ piece: 'gone', deadline: '1998-12-01' }]), none, none, () => false)).toBeNull();
  });
});

/** A teacher's plan: a lesson, a second that needs it, and a test after both. */
const steps: Plan = checkPlan({
  schemaVersion: 1,
  id: 'steps',
  nodes: [{ id: 'l1', kind: 'lesson', ref: 'half-step' }, { id: 'l2', kind: 'lesson', ref: 'whole-step' }, { id: 't1', kind: 'test', ref: 'steps-test' }],
  links: [{ from: 'l1', to: 'l2', kind: 'needs' }, { from: 'l2', to: 't1', kind: 'needs' }],
});
const mia = { id: 'p-1' };
const lessons = (c: Curriculum, today: string, medals: Record<string, string> = {}) => ({
  assigned: assignedNodes(c, new Map([[steps.id, steps]]), mia, today),
  roads: new Map([[steps.id, road(steps, { medals })]]),
});
const assigned = (assignments: Assignment[], pieces: Curriculum['pieces'] = []): Curriculum => ({ base: 85, calendar: [], pieces, assignments });

describe('the telephone rings for an assigned lesson (core_16 rule 6, ft_1_34)', () => {
  it('core_16.AC4 rings for a lesson assigned by name once it opens, until the lesson has a medal', () => {
    const c = assigned([{ plan: 'steps', node: 'l2', players: ['p-1'], opens: '1998-11-10', due: '1998-11-17' }]);
    expect(lessonCall(lessons(c, '1998-11-09'))).toBeNull();
    // named, it rings though its needs are not done (nothing is locked)
    const open = lessons(c, '1998-11-10');
    expect(lessonCall(open)).toEqual({ lesson: 'whole-step', plan: 'steps', node: 'l2', due: '1998-11-17', ringing: true });
    const kept = lessons(c, '1998-11-10', { 'whole-step': 'bronze' });
    expect(lessonCall(kept)).toBeNull();
  });

  it('core_16.AC4 a whole plan rings for its lessons whose needs are done, the one due first, then the higher priority', () => {
    const c = assigned([{ plan: 'steps', players: ['p-1'] }]);
    const first = lessons(c, '1998-11-10');
    expect(lessonCall(first)?.lesson).toBe('half-step');
    const next = lessons(c, '1998-11-10', { 'half-step': 'gold' });
    expect(lessonCall(next)?.lesson).toBe('whole-step');
    const both = assigned([
      { plan: 'steps', node: 'l1', players: ['p-1'], due: '1998-11-20', priority: 2 },
      { plan: 'steps', node: 'l2', players: ['p-1'], due: '1998-11-20', priority: 8 },
    ]);
    const call = lessons(both, '1998-11-10');
    expect(lessonCall(call)?.lesson).toBe('whole-step');
  });

  it('ft_1_34.AC2 core_16.AC4 of a new piece and a new lesson, the call is about the one due first, then the higher priority, then the piece', () => {
    const pieces = { learned: () => false, begun: () => false, known: () => true };
    const piece = { piece: 'little-steps', deadline: '1998-11-20', priority: 5 };
    const call = (assignment: Assignment) => {
      const c = assigned([assignment], [piece]);
      return telephoneCall(c, pieces, lessons(c, '1998-11-10'));
    };
    expect(call({ plan: 'steps', node: 'l1', players: ['p-1'], due: '1998-11-19' })).toMatchObject({ kind: 'lesson', lesson: 'half-step' });
    expect(call({ plan: 'steps', node: 'l1', players: ['p-1'], due: '1998-11-21' })).toEqual({ kind: 'piece', piece: 'little-steps', ringing: true });
    expect(call({ plan: 'steps', node: 'l1', players: ['p-1'], due: '1998-11-20', priority: 6 })).toMatchObject({ kind: 'lesson' });
    expect(call({ plan: 'steps', node: 'l1', players: ['p-1'], due: '1998-11-20', priority: 5 })).toMatchObject({ kind: 'piece' });
    // a piece being learned does not ring: the new lesson's ring comes first
    const begun = assigned([{ plan: 'steps', node: 'l1', players: ['p-1'] }], [piece]);
    expect(telephoneCall(begun, { ...pieces, begun: () => true }, lessons(begun, '1998-11-10'))).toMatchObject({ kind: 'lesson', ringing: true });
    // no lesson to ring for: the piece's call as before
    const quiet = assigned([], [piece]);
    expect(telephoneCall(quiet, { ...pieces, begun: () => true }, lessons(quiet, '1998-11-10'))).toEqual({ kind: 'piece', piece: 'little-steps', ringing: false });
    expect(telephoneCall(assigned([]), pieces, lessons(assigned([]), '1998-11-10'))).toBeNull();
  });
});
