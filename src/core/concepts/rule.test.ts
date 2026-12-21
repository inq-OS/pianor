// Covers core_22.AC17, core_22.AC18.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { conceptProblems, describeConcept, judgeConcept, NAMED_CONCEPTS, parseConcept, type Concept } from './index';
import { demandOf, parseLadder } from './index';

const source = { id: 'book', name: 'A teaching book', what: 'its order' };
const ladder = (id: string, kind: string, rules: object[]) =>
  parseLadder({ schemaVersion: 1, id, kind, title: id, status: 'drafted', sources: [source], levels: rules.map((rule, i) => ({ level: i + 1, adds: `level ${i + 1}`, sources: ['book'], rule: { kind, ...rule } })) });
const intervals = ladder('intervals', 'intervals', [{ steps: [0] }, { steps: [1] }, { steps: [2] }, { steps: [3, 4] }]);
const values = ladder('values', 'values', [{ notes: ['quarter'] }, { notes: ['half'] }, { notes: ['eighth'] }, { marks: ['triplet'] }]);
const ladders = [intervals, values];

const holds = (concept: Concept, abc: string, options: Parameters<typeof chartFromAbc>[1] = {}) => judgeConcept(concept, { chart: chartFromAbc(abc, options), ladders }).holds;

describe('a concept is a named yes-or-no property of a passage (core_22.AC17)', () => {
  it('core_22.AC17 holds a ladder thing anywhere in the passage, by the finders\' own keys', () => {
    expect(holds({ holds: 'interval 2' }, 'C E D C |')).toBe(true);
    expect(holds({ holds: 'interval 2' }, 'C D E D |')).toBe(false);
    expect(holds({ holds: 'note half' }, 'C D E2 |')).toBe(true);
    expect(holds({ holds: 'treble E4' }, 'C D E D |')).toBe(true);
  });

  it('core_22.AC17 reads the demand on a ladder between a lowest and a highest level, a thing beyond the ladder above every level', () => {
    expect(holds({ level: { ladder: 'intervals', max: 2 } }, 'C D E D |')).toBe(true);
    expect(holds({ level: { ladder: 'intervals', max: 2 } }, 'C E D C |')).toBe(false);
    expect(holds({ level: { ladder: 'intervals', min: 3 } }, 'C E D C |')).toBe(true);
    expect(holds({ level: { ladder: 'intervals', max: 4 } }, 'C c B c |')).toBe(false);
  });

  it('core_22.AC17 counts the notes a selector picks: letter, scale degree, hand, the things on the note, in a chord, first or last', () => {
    expect(holds({ notes: { letter: 'G', has: ['triplet'] } }, '(3CDG E2 C2 E2 |', { length: '1/8' })).toBe(true);
    expect(holds({ notes: { letter: 'G', has: ['triplet'] } }, '(3CDE G2 C2 E2 |', { length: '1/8' })).toBe(false);
    expect(holds({ notes: { at: 'last', degree: 1 } }, 'E D E C |')).toBe(true);
    expect(holds({ notes: { at: 'last', degree: 1 } }, 'E D E G |', { key: 'C' })).toBe(false);
    expect(holds({ notes: { at: 'last', degree: 1 } }, 'A B c G |', { key: 'G' })).toBe(true);
    expect(holds({ notes: { letter: 'D', chord: true } }, '[DF] E2 C |')).toBe(true);
    expect(holds({ notes: { letter: 'D', chord: true } }, 'D F E C |')).toBe(false);
    expect(holds({ notes: { hand: 'LH' }, min: 2 }, 'V:RH\nC D E C |\nV:LH\nC,4 |')).toBe(false);
    expect(holds({ notes: { step: { min: 2 } }, max: 0 }, 'C D E D |')).toBe(true);
    expect(holds({ notes: { at: 'last', hand: 'RH', degree: 1 } }, 'V:RH\nE D C2 |\nV:LH\nC,2 G,,2 |')).toBe(true);
  });

  it('core_22.AC17 measures a hand\'s reach on the staff: a five-finger position is a reach of four steps', () => {
    expect(holds({ span: { max: 4 } }, 'C D E F | G F E D |')).toBe(true);
    expect(holds({ span: { max: 4 } }, 'C D E F | A F E D |')).toBe(false);
    expect(holds({ span: { hand: 'LH', max: 4 } }, 'V:RH\nC E G c |\nV:LH\nC,4 |')).toBe(true);
  });

  it('core_22.AC17 combines: all, any, not, at least so many of, and inside a run of bars', () => {
    const steps = { level: { ladder: 'intervals', max: 2 } } as const;
    const home = { notes: { at: 'last', degree: 1 } } as const;
    expect(holds({ all: [steps, home] }, 'D E D C |')).toBe(true);
    expect(holds({ all: [steps, home] }, 'D E F G |')).toBe(false);
    expect(holds({ any: [steps, home] }, 'D E F G |')).toBe(true);
    expect(holds({ not: steps }, 'C E D C |')).toBe(true);
    expect(holds({ atLeast: 2, of: [steps, home, { holds: 'note half' }] }, 'D E D C |')).toBe(true);
    expect(holds({ atLeast: 3, of: [steps, home, { holds: 'note half' }] }, 'D E D C |')).toBe(false);
    expect(holds({ bars: { from: 1, to: 1 }, holds: steps }, 'C G C G | C D E D |')).toBe(true);
    expect(holds({ bars: { from: 0, to: 1 }, holds: steps }, 'C G C G | C D E D |')).toBe(false);
    expect(holds({ bars: { from: 0, to: 0 }, holds: home }, 'E D E C | G2 G2 |')).toBe(true);
  });

  it('core_22.AC17 names the concepts every user shares, and a name reads as its expression', () => {
    expect(holds({ name: 'only-steps' }, 'C D E D |')).toBe(true);
    expect(holds({ name: 'only-steps' }, 'C E D C |')).toBe(false);
    expect(holds({ name: 'in-position' }, 'C D E F | G F E D |')).toBe(true);
    expect(holds({ name: 'ends-on-home' }, 'E D E C |')).toBe(true);
    expect(holds({ name: 'one-hand' }, 'E D E C |')).toBe(true);
    expect(holds({ name: 'two-hands' }, 'V:RH\nC D E C |\nV:LH\nC,4 |')).toBe(true);
    for (const name of Object.keys(NAMED_CONCEPTS)) expect(conceptProblems({ name }, ladders)).toEqual([]);
  });
});

describe('concepts are content: plain data, checked, and explained (core_22.AC18)', () => {
  it('core_22.AC18 parses a concept from JSON and refuses an unknown shape', () => {
    const json: unknown = JSON.parse('{"all":[{"name":"only-steps"},{"notes":{"letter":"G","has":["triplet"]}}]}');
    expect(parseConcept(json)).toEqual({ all: [{ name: 'only-steps' }, { notes: { letter: 'G', has: ['triplet'] } }] });
    expect(() => parseConcept({ some: 1 })).toThrow();
    expect(() => parseConcept({ notes: { letter: 'H' } })).toThrow();
  });

  it('core_22.AC18 lists what a concept names that does not exist: a ladder, a name', () => {
    expect(conceptProblems({ all: [{ level: { ladder: 'keys', max: 1 } }, { name: 'nowhere' }] }, ladders)).toEqual(['no ladder keys', 'no concept named nowhere']);
    expect(conceptProblems({ level: { ladder: 'values', min: 3, max: 2 } }, ladders)).toEqual(['level values 3-2']);
  });

  it('core_22.AC18 says which parts of an all failed, so a judge can show the missing rule', () => {
    const concept: Concept = { all: [{ name: 'only-steps' }, { notes: { at: 'last', degree: 1 } }] };
    const verdict = judgeConcept(concept, { chart: chartFromAbc('C E D G |'), ladders });
    expect(verdict.holds).toBe(false);
    expect(verdict.misses).toEqual([describeConcept({ name: 'only-steps' }), describeConcept({ notes: { at: 'last', degree: 1 } })]);
    expect(describeConcept({ notes: { at: 'last', degree: 1 } })).toBe('notes(last, degree 1) >= 1');
  });

  it('core_22.AC17 agrees with the demand finders: a level concept holds at the passage\'s own demand and not one below', () => {
    for (const abc of ['C D E D |', 'C E D C |', 'C G E C |', 'C2 D2 E4 | (3CDE G2 C4 |']) {
      const chart = chartFromAbc(abc, { length: abc.includes('(3') ? '1/8' : '1/4' });
      for (const l of ladders) {
        const top = demandOf(chart, ladders).demand[l.id] ?? 0;
        expect(judgeConcept({ level: { ladder: l.id, max: top } }, { chart, ladders }).holds).toBe(true);
        if (top > 0) expect(judgeConcept({ level: { ladder: l.id, max: top - 1 } }, { chart, ladders }).holds).toBe(false);
      }
    }
  });
});
