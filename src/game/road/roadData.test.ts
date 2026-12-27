// Covers core_16.AC4 as the teacher's Plans page reads it: a player's roads on a day other than today, and by the teacher's marks.
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { emptyKnowledge, addEvidence } from '../../core/knowledge/knowledge';
import { teacherMarkEvidence } from '../../core/knowledge/assessment';
import type { PracticeLog } from '../../core/progression';
import { DEFAULT_LEARN_SETTINGS } from '../../core/learn/progress';
import { readRoadInput, roadPiecesDone, roadsOf, type RoadInput } from './roadData';
import { FIRST_STEPS_PLAN } from './shippedPlans';

const input = (assignment: object, over: Partial<RoadInput> = {}): RoadInput => ({
  id: 'p-1', knowledge: emptyKnowledge(), piecesDone: new Set(), today: '1999-01-10',
  curriculum: { schemaVersion: 1, pieces: [], assignments: [{ plan: 'first-steps', players: ['p-1'], ...assignment }] } as unknown as Curriculum, ...over,
});
const stateOf = (roads: ReturnType<typeof roadsOf>, node: string) => roads[0]?.road.nodes.find((n) => n.id === node)?.state;

describe('a player\'s roads on a day (roadsOf)', () => {
  it('a plan that opens later is on no road today and on the road of the day it opens', () => {
    const later = input({ opens: '1999-01-20' });
    expect(roadsOf(later)).toEqual([]);
    expect(roadsOf(later, later.curriculum, '1999-01-20').map((r) => r.plan.id)).toEqual(['first-steps']);
  });

  it('a due day is reached on the day asked, not on today', () => {
    const due = input({ node: 'whole-step', due: '1999-01-15' });
    expect(stateOf(roadsOf(due), 'whole-step')).toBe('open');
    expect(stateOf(roadsOf(due, due.curriculum, '1999-01-15'), 'whole-step')).toBe('due');
  });

  it('a lesson the teacher grades waits for a mark of 3 or 4, whatever its medal', () => {
    const marked = (mark: 2 | 3) => addEvidence({ ...emptyKnowledge(), medals: { 'half-step': 'gold' as const } }, [teacherMarkEvidence({ at: '1999-01-09T10:00:00.000Z', topics: ['D1'], ref: 'touch', mark })]);
    const done = new Set(['pebble-hop', 'chord-steps']);
    expect(stateOf(roadsOf(input({ grading: 'teacher' }, { knowledge: marked(2), piecesDone: done })), 'half-step')).toBe('suggested');
    expect(stateOf(roadsOf(input({ grading: 'teacher' }, { knowledge: marked(3), piecesDone: done })), 'half-step')).toBe('done');
  });
});

describe('a piece of a plan', () => {
  const played = (piece: string) => ['1999-01-07', '1999-01-08', '1999-01-09'].flatMap((day) => [0, 1].map((bar) => ({
    pieceId: piece, bar, at: `${day}T10:00:00Z`, mode: 'wait' as const, tempoPercent: 100, section: null, notes: 4, firstTry: 4, timing: null, misses: [],
  })));
  const done = (curriculum: Curriculum | null, log: object[]) => [...roadPiecesDone(curriculum, { bars: log } as unknown as PracticeLog, () => 2, '1999-01-10', (iso) => iso.slice(0, 10))];

  it('core_16.AC4 is done once the student holds it at its level, though the teacher\'s own list does not name it', () => {
    const given = { ...input({}).curriculum!, base: 85 };
    expect(done(given, played('pebble-hop'))).toEqual(['pebble-hop']);
    expect(done(given, played('pebble-hop').slice(0, 2))).toEqual([]);
    expect(done(null, played('pebble-hop'))).toEqual([]);
  });

  it('core_16.AC4 of the teacher\'s own plan counts the same way', () => {
    const own = { schemaVersion: 1 as const, id: 'mine', nodes: [{ id: 'a', kind: 'piece' as const, ref: 'my-tune' }], links: [] };
    expect(done({ schemaVersion: 1, base: 85, pieces: [], plans: [{ plan: 'mine', own }] } as unknown as Curriculum, played('my-tune'))).toEqual(['my-tune']);
  });
});

describe('a trainer of a plan', () => {
  const beat = async (on: boolean, rounds: number) => {
    const { curriculum } = input({ plan: 'first-weeks' });
    const read = await readRoadInput({
      pieces: { find: () => undefined },
      profiles: {
        curriculumOf: () => Promise.resolve(curriculum), knowledgeOf: () => Promise.resolve(emptyKnowledge()), practiceLogOf: () => Promise.resolve(null),
        trainerRoundsOf: () => Promise.resolve({ sight: 0, ear: 0, rhythm: rounds }), learnSettingsOf: () => Promise.resolve({ ...DEFAULT_LEARN_SETTINGS, rhythm: on }),
      },
    } as never, 'p-1');
    return stateOf(roadsOf(read, curriculum, '1999-01-10'), 'keep-the-beat');
  };

  it('core_16.AC9 the rounds of keeping a beat are done once played, and hold no road up where the teacher switched the trainer off', async () => {
    expect(await beat(true, 2)).toBe('open');
    // week 1 is not done yet: 'ahead' is done before its turn
    expect(await beat(true, 3)).toBe('ahead');
    expect(await beat(false, 0)).toBe('ahead');
  });
});

describe('the first steps\' review', () => {
  it('names the two lessons it reviews, so another lesson in the plan would not hold the compass', () => {
    expect(FIRST_STEPS_PLAN.links.filter((l) => l.to === 'steps-review').map((l) => l.from)).toEqual(['half-step', 'whole-step']);
  });
});
