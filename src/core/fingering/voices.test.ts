// Covers ft_1_30.AC18: two voices in one hand.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../../tests/helpers/charts';
import { costlyFingers } from './chart';
import { bestFingering } from './search';
import { planFingers } from './marks';
import { handShifts } from './shifts';
import { handSlices, type HandNote } from './slices';

const Q = 480;
const note = (midi: number, start: number, length = 1, more: Partial<HandNote> = {}): HandNote => ({ midi, start: start * Q, end: (start + length) * Q, ...more });
const fingersOf = (hand: 'RH' | 'LH', notes: HandNote[]) => {
  const { slices, places } = handSlices(hand, notes);
  const { fingers } = bestFingering(hand, slices);
  return places.map((p) => fingers[p.slice]?.[p.key]);
};
/** Pairs of keys down at one moment that are asked of one finger, or cross the order the hand lies in. */
const impossible = (hand: 'RH' | 'LH', notes: HandNote[]) => {
  const fingers = fingersOf(hand, notes);
  return notes.flatMap((a, i) => notes.filter((b, j) => {
    if (b.start <= a.start || b.start >= a.end || a.midi === b.midi) return false;
    const up = Math.sign(b.midi - a.midi) * (hand === 'RH' ? 1 : -1);
    return Math.sign(fingers[j]! - fingers[i]!) !== up;
  }));
};

describe('two voices in one hand (ft_1_30.AC18)', () => {
  it('a finger that holds a key is not asked for another one', () => {
    // the left hand holds C under F A F D: the D may not take the 5 that is on the C
    const held = [note(48, 0, 4), note(53, 0), note(57, 1), note(53, 2), note(50, 3)];
    expect(impossible('LH', held)).toEqual([]);
    // the right hand holds the top C over a chord climbing to the A
    expect(impossible('RH', [note(72, 0, 4), note(60, 0), note(64, 1), note(67, 2), note(69, 3)])).toEqual([]);
  });

  it('in any two voices that lie within an octave (property)', async () => {
    const voice = (low: number, lengths: number[]) => fc.tuple(
      fc.array(fc.integer({ min: low, max: low + 5 }), { minLength: 8, maxLength: 8 }),
      fc.array(fc.constantFrom(...lengths), { minLength: 8, maxLength: 8 }),
    ).map(([pitches, sizes]) => {
      let at = 0;
      return pitches.map((midi, i) => {
        at += i === 0 ? 0 : sizes[i - 1]!;
        return note(midi, at, sizes[i]);
      });
    });
    await fc.assert(fc.property(fc.constantFrom('RH' as const, 'LH' as const), voice(55, [1, 2, 4]), voice(61, [0.5, 1, 2]), (hand, low, high) => {
      expect(impossible(hand, [...low, ...high])).toEqual([]);
    }), { numRuns: 60 });
  });

  it('a key tied on under the moving voice keeps its finger to the end', () => {
    const tied = [note(60, 0, 2, { tieNext: true }), note(60, 2, 2), note(62, 0), note(65, 1), note(65, 2), note(72, 2), note(62, 3)];
    const fingers = fingersOf('RH', tied);
    expect(fingers[1]).toBe(fingers[0]);
  });

  it('a key both voices strike takes one finger and one number', () => {
    const { slices, places } = handSlices('RH', [note(60, 0), note(60, 0, 4), note(67, 0)]);
    expect(slices[0]!.pitches).toEqual([60, 67]);
    expect(places).toEqual([{ slice: 0, key: 0 }, { slice: 0, key: 0 }, { slice: 0, key: 1 }]);
    const chart = chartWith([{ tick: 0, dur: Q, midi: 60 }, { tick: 0, dur: 4 * Q, midi: 60 }, { tick: Q, dur: Q, midi: 64 }]);
    chart.notes[1]!.voice = 2;
    const plan = planFingers(chart);
    expect([0, 1].map((i) => plan.fingers.get(i))).toEqual([1, 1]);
    expect([0, 1].filter((i) => plan.marks.has(i))).toHaveLength(1);
  });

  it('a key only held on gets no number and no arrow of its own', () => {
    const chart = chartFromAbc('E F G F & C4 |]');
    expect(planFingers(chart).fingers.size).toBe(chart.notes.length);
    expect(handShifts(chart)).toEqual([]);
  });

  it('a note the pedal holds, too far for the hand, does not bind it', () => {
    const { slices } = handSlices('LH', [note(36, 0, 4), note(60, 1), note(64, 2)]);
    expect(slices.map((s) => s.pitches)).toEqual([[36], [60], [64]]);
  });

  it('a far pedal note does not release a nearer key', () => {
    const { slices } = handSlices('LH', [note(36, 0, 4), note(48, 0, 4), note(50, 1), note(52, 2)]);
    expect(slices.map((s) => s.pitches)).toEqual([[36, 48], [48, 50], [48, 52]]);
  });

  it('a key the hand has let go does not come back under it', () => {
    const { slices } = handSlices('LH', [note(36, 0, 4), note(52, 1), note(55, 2), note(48, 3)]);
    expect(slices.map((s) => s.pitches)).toEqual([[36], [52], [55], [48]]);
  });

  it('a finger holds its key though another on it would suit the notes above better', () => {
    const notes = [note(53, 0, 2), note(45, 2, 4), note(58, 0, 0.5), note(54, 0.5), note(49, 1.5), note(41, 2.5, 0.5), note(38, 3, 0.5), note(39, 3.5)];
    const { slices } = handSlices('LH', notes);
    const { fingers } = bestFingering('LH', slices);
    const on53 = slices.flatMap((s, i) => (s.pitches.includes(53) ? [fingers[i]![s.pitches.indexOf(53)]] : []));
    expect(on53.length).toBeGreaterThan(1);
    expect(new Set(on53).size).toBe(1);
  });

  it('a held key gives way to a written finger that needs its place, so every note keeps a finger', () => {
    const clash = [note(60, 0, 4), note(64, 0), note(65, 1, 1, { finger: 1 }), note(69, 1), note(67, 2)];
    const fingers = fingersOf('RH', clash);
    expect(fingers).not.toContain(undefined);
    expect(fingers[2]).toBe(1);
  });

  it('a costly finger on a key two voices share is told of the note that has the number', () => {
    const chart = chartWith([60, 62, 64, 64, 65, 67].map((midi, i) => ({ tick: [0, 1, 2, 2, 3, 4][i]! * Q, dur: Q, midi })));
    chart.notes[3]!.voice = 2;
    chart.notes[3]!.finger = 5;
    expect(costlyFingers(chart).map((c) => [c.note, c.written])).toEqual([[3, 5]]);
  });
});
