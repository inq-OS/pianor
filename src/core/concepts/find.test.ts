// Covers core_22.AC4, core_22.AC5, core_22.AC6, core_22.AC7.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { demandOf, parseLadder } from './index';

const source = { id: 'book', name: 'A teaching book', what: 'its order' };
const ladder = (id: string, kind: string, rules: object[]) =>
  parseLadder({ schemaVersion: 1, id, kind, title: id, status: 'drafted', sources: [source], levels: rules.map((rule, i) => ({ level: i + 1, adds: `level ${i + 1}`, sources: ['book'], rule: { kind, ...rule } })) });

const reading = ladder('reading', 'reading', [{ clef: 'treble', notes: ['C4', 'D4'] }, { clef: 'treble', notes: ['E4'] }, { clef: 'bass', notes: ['C4', 'B3'] }, { bothStaves: true }, { clef: 'treble', notes: ['F#4'] }]);
const values = ladder('values', 'values', [{ notes: ['quarter'] }, { notes: ['half'] }, { rests: ['quarter'] }, { notes: ['eighth'] }, { marks: ['tie'] }, { marks: ['syncopation'] }, { marks: ['triplet'] }, { rests: ['whole'] }]);
const intervals = ladder('intervals', 'intervals', [{ steps: [0] }, { steps: [1] }, { steps: [2] }, { steps: [4] }]);
const of = (abc: string, options: Parameters<typeof chartFromAbc>[1] = {}) => demandOf(chartFromAbc(abc, options), [reading, values, intervals]);

describe('the demand of a passage on each ladder (core_22.AC4)', () => {
  it('core_22.AC4 is the highest level whose new thing the passage holds, with the thing and the bar that set it', () => {
    const d = of('C D C D | C D E D |');
    expect(d.demand.reading).toBe(2);
    expect(d.why.reading).toEqual({ level: 2, thing: 'treble E4', bar: 1 });
    expect(d.beyond).toEqual([]);
  });

  it('core_22.AC4 is 0 on a ladder the passage holds nothing of, and every ladder given gets a number', () => {
    const empty = ladder('empty', 'reading', [{ clef: 'treble', notes: ['A4'] }]);
    const d = demandOf(chartFromAbc('C D C D |'), [reading, empty]);
    expect(d.demand).toEqual({ reading: 1, empty: 0 });
    expect(d.why.empty).toBeUndefined();
  });

  it('core_22.AC4 reports what no level of a ladder holds, never guesses its level', () => {
    const d = of('C D G D |');
    expect(d.demand.reading).toBe(1);
    expect(d.beyond).toContainEqual({ ladder: 'reading', thing: 'treble G4', bar: 0 });
  });
});

describe('the reading ladder finds notes by staff (core_22.AC5)', () => {
  it('core_22.AC5 reads a note on the staff it is written on, and both staves when both hands play', () => {
    expect(of('V:RH\nC D C D |\nV:LH\nC2 B,2 |').demand.reading).toBe(4);
    expect(of('V:LH\nC2 B,2 |', { hands: ['LH'] }).demand.reading).toBe(3);
    expect(of('C ^F D C |').demand.reading).toBe(5);
  });

  it('core_22.AC5 a note spelled another way is another thing to read', () => {
    expect(of('C _G D C |').beyond).toContainEqual({ ladder: 'reading', thing: 'treble Gb4', bar: 0 });
  });
});

describe('the values ladder finds note values, rests, ties, syncopation and triplets (core_22.AC6)', () => {
  it('core_22.AC6 finds each written length of a note and of a rest', () => {
    expect(of('C D E D |').demand.values).toBe(1);
    expect(of('C2 D2 |').demand.values).toBe(2);
    expect(of('C z D2 |').demand.values).toBe(3);
    expect(of('C D E/2 F/2 D |').demand.values).toBe(4);
  });

  it('core_22.AC6 a rest of a whole bar is a whole rest in any meter, but the rest of a short bar is named by its length', () => {
    expect(of('C D E | z3 |', { meter: '3/4' }).why.values).toEqual({ level: 8, thing: 'rest whole', bar: 1 });
    expect(of('z | C D E F | G A B |').why.values).toEqual({ level: 3, thing: 'rest quarter', bar: 0 });
  });

  it('core_22.AC6 finds a tie, and a note that starts off the beat and sounds past the next one as syncopation', () => {
    expect(of('C D E F- | F D E2 |').demand.values).toBe(5);
    expect(of('C D2 E F2 G2 |', { length: '1/8' }).why.values).toEqual({ level: 6, thing: 'syncopation', bar: 0 });
    const dotted = of('C3 D E2 F2 |', { length: '1/8' });
    expect(dotted.beyond).toContainEqual({ ladder: 'values', thing: 'note dottedQuarter', bar: 0 });
    expect(dotted.beyond.map((b) => b.thing)).not.toContain('syncopation');
  });

  it('core_22.AC6 finds a triplet as one thing, not as odd lengths', () => {
    const d = of('(3CDE F2 G4 |', { length: '1/8' });
    expect(d.why.values).toEqual({ level: 7, thing: 'triplet', bar: 0 });
    expect(d.beyond.filter((b) => b.ladder === 'values')).toEqual([]);
  });
});

describe('the intervals ladder finds the melodic step from note to note in each hand (core_22.AC7)', () => {
  it('core_22.AC7 counts the distance on the staff between one note and the next', () => {
    expect(of('C C C C |').demand.intervals).toBe(1);
    expect(of('C D E D |').demand.intervals).toBe(2);
    expect(of('C E D C |').demand.intervals).toBe(3);
    expect(of('C G E C |').demand.intervals).toBe(4);
    expect(of('C A G C |').beyond).toContainEqual({ ladder: 'intervals', thing: 'interval 5', bar: 0 });
  });

  it('core_22.AC7 a chord is no melodic step, and the hands are never joined into one line', () => {
    expect(of('[CEG]2 c2 |').demand.intervals).toBe(0);
    expect(of('V:RH\nc4 |\nV:LH\nC,4 |').demand.intervals).toBe(0);
  });

  it('core_22.AC7 the step across a bar line counts in the bar it lands in', () => {
    expect(of('C C C C | E C C C |').why.intervals).toEqual({ level: 3, thing: 'interval 2', bar: 1 });
  });
});
