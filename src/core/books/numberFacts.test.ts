// Covers ft_1_59.AC16: what a number holds is read from its notes.
import { describe, expect, it } from 'vitest';
import { chartWith, graceAt } from '../../../tests/helpers/charts';
import { PPQ } from '../chart';
import { numberFacts, type NumberFact } from './numberFacts';

const Q = PPQ, BAR = 4 * Q;
type Note = Parameters<typeof chartWith>[0][number];
/** Notes one after the other, each `dur` long, from the start of `bar`. */
const line = (midis: number[], dur = Q, track = 'rh', bar = 0): Note[] => midis.map((midi, i) => ({ tick: bar * BAR + i * dur, dur, midi, track }));
const together = (midis: number[], tick: number, dur = Q, track = 'rh'): Note[] => midis.map((midi) => ({ tick, dur, midi, track }));
const facts = (notes: Note[], extra = {}) => numberFacts(chartWith(notes, extra));
const has = (notes: Note[], fact: NumberFact, extra = {}) => facts(notes, extra).has(fact);
const minor = { keyMap: [{ tick: 0, fifths: 0, mode: 'minor' }] };

describe('what a book number holds (ft_1_59.AC16)', () => {
  it('ft_1_59.AC16 gives each fact the share of the bars with notes that show it', () => {
    const got = facts([...line([60, 62, 64, 62]), ...line([60, 62, 64, 65, 64, 62, 60, 62], Q / 2, 'rh', 1)]);
    expect([got.get('notes'), got.get('eighths'), got.has('skips')]).toEqual([1, 0.5, false]);
  });

  it('ft_1_59.AC16 tells the Alberti figure from a chord broken one way', () => {
    const alberti = facts(line([48, 55, 52, 55, 48, 55, 52, 55], Q / 2, 'lh'));
    expect([alberti.has('alberti'), alberti.has('brokenChords')]).toEqual([true, false]);
    const broken = facts(line([48, 52, 55, 60], Q, 'lh'));
    expect([broken.has('alberti'), broken.has('brokenChords')]).toEqual([false, true]);
  });

  it('ft_1_59.AC16 takes thirds that climb by step for thirds, not for a broken chord', () => {
    const got = facts(line([60, 64, 62, 65, 64, 67, 65, 69], Q / 2));
    expect([got.has('brokenThirds'), got.has('brokenChords')]).toEqual([true, false]);
  });

  it('ft_1_59.AC16 calls two against three only what sounds so: not three to one, nor six to two', () => {
    const third = Q / 3, sixth = Q / 6;
    const triplet = (tick: number, dur: number, n: number) => Array.from({ length: n }, (_, i) => ({ tick: tick + i * dur, dur, midi: 72 + (i % 2), track: 'rh' }));
    expect(has([...triplet(0, third, 3), ...line([48, 50], Q / 2, 'lh')], 'twoAgainstThree')).toBe(true);
    expect(has([...triplet(0, third, 3), ...line([48], Q, 'lh')], 'twoAgainstThree')).toBe(false);
    expect(has([...triplet(0, sixth, 6), ...line([48, 50], Q / 2, 'lh')], 'twoAgainstThree')).toBe(false);
  });

  it('ft_1_59.AC16 calls a raised seventh with the raised sixth beside it the melodic minor, not the harmonic', () => {
    const melodic = facts(line([76, 78, 80, 81]), minor), harmonic = facts(line([76, 77, 80, 81]), minor);
    expect([melodic.has('melodicMinor'), melodic.has('raisedSeventh')]).toEqual([true, false]);
    // plain on its way down, as the scale is written
    const both = facts(line([76, 78, 80, 81, 79, 77, 76, 74], Q / 2), minor);
    expect([both.has('melodicMinor'), both.has('raisedSeventh')]).toEqual([true, false]);
    expect([harmonic.has('melodicMinor'), harmonic.has('raisedSeventh')]).toEqual([false, true]);
  });

  it('ft_1_59.AC16 takes a finger that reaches one key past the five for no move of the hand', () => {
    const reach = facts(line([60, 67, 69, 67]));
    expect([reach.has('handMoves'), reach.has('fiveFingers')]).toEqual([false, false]);
    expect(has(line([60, 67, 71, 67]), 'handMoves')).toBe(true);
    // a climb by steps moves it too
    expect(has(line([60, 62, 64, 65, 67, 69, 71, 72], Q / 2), 'handMoves')).toBe(true);
  });

  it('ft_1_59.AC16 names a minor scale by its seventh note, and none where it is not played', () => {
    const named = (midis: number[]) => (['minorKey', 'naturalMinor', 'raisedSeventh'] as const).filter((f) => has(line(midis), f, minor));
    expect(named([69, 71, 72, 76])).toEqual(['minorKey']);
    expect(named([69, 67, 69, 72])).toEqual(['naturalMinor']);
    expect(named([69, 68, 69, 72])).toEqual(['raisedSeventh']);
  });

  it('ft_1_59.AC16 says the hands play together only where they do not double each other', () => {
    expect(has([...line([60, 62, 64, 65]), ...line([48, 50, 52, 53], Q, 'lh')], 'handsTogether')).toBe(false);
    expect(has([...line([60, 62, 64, 65]), ...line([52, 50], 2 * Q, 'lh')], 'handsTogether')).toBe(true);
  });

  it('ft_1_59.AC16 says a hand keeps its five keys unless it leaves them or changes finger on one', () => {
    const notes = line([60, 62, 64, 60]);
    expect(has(notes, 'fiveFingers')).toBe(true);
    expect(has(line([60, 62, 64, 72]), 'fiveFingers')).toBe(false);
    const chart = chartWith(notes);
    const fingered = { ...chart, notes: chart.notes.map((n, i) => ({ ...n, finger: [1, 2, 3, 2][i]! })) };
    expect(numberFacts(fingered).has('fiveFingers')).toBe(false);
  });

  it('ft_1_59.AC16 finds a scale run, the crossing it needs, and an octave scale only from the key\'s first note', () => {
    const run = [60, 62, 64, 65, 67, 69, 71, 72];
    const got = facts(line(run, Q / 2));
    expect([got.has('scaleRun'), got.has('crossing'), got.has('octaveScale')]).toEqual([true, true, true]);
    expect(has(line([62, 64, 65, 67, 69, 71, 72, 74], Q / 2), 'octaveScale')).toBe(false);
    expect(has(line(run.slice(0, 5), Q / 2), 'crossing')).toBe(false);
  });

  it('ft_1_59.AC16 leaves the beat of 6/8 and a note that fills its bar out of the dotted notes', () => {
    const dotted = [{ tick: 0, dur: 1.5 * Q, midi: 60 }, { tick: 1.5 * Q, dur: Q / 2, midi: 62 }];
    expect(has(dotted, 'dotted')).toBe(true);
    expect(has(line([60, 62], 1.5 * Q), 'dotted', { meterMap: [{ tick: 0, num: 6, den: 8 }] })).toBe(false);
    expect(has(line([60, 62], 3 * Q), 'dottedHalf', { meterMap: [{ tick: 0, num: 3, den: 4 }] })).toBe(false);
  });

  it('ft_1_59.AC16 reads triads by their lowest note, thirds in a row and grace notes', () => {
    expect(has(together([60, 64, 67], 0), 'triads')).toBe(true);
    const turned = facts(together([64, 67, 72], 0));
    expect([turned.has('inversions'), turned.has('triads')]).toEqual([true, false]);
    expect(has([...together([60, 64], 0), ...together([62, 65], Q), ...together([64, 67], 2 * Q)], 'thirdsRun')).toBe(true);
    expect(has(line([60, 62]), 'graces', { graces: [graceAt(Q, 64)] })).toBe(true);
  });
});
