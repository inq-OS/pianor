// Covers core_03.AC8 (the last marked bars of a piece are kept with their tempo and ramp).
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { DEFAULT_RAMP } from '../transport';
import { markedBars, markedBarsSchema, marksToOffer, sameMarkedBars } from './markedBars';
import { emptyProfile, profileSchema } from './profile';

/** A synthetic piece of four bars: a note in the first and the third. */
const bars = [0, 1, 2, 3].map((i) => ({ startTick: i * 1920, numerator: 4, denominator: 4 }));
const note = (bar: number) => ({ bar, tick: bar * 1920, durationTicks: 480, midi: 60, pitch: { step: 'C', alter: 0, octave: 4 }, track: 'RH' });
const piece = { id: 'p', bars, tracks: [{ id: 'RH', role: 'play' }], notes: [note(0), note(2)], tempoMap: [{ tick: 0, bpm: 80 }] } as unknown as Chart;

describe('core_03.AC8 the marked bars kept with a piece', () => {
  it('keeps the bars, the tempo within what a section plays at, and a ramp only once one was set', () => {
    expect(markedBars({ first: 1, last: 2 }, 70, undefined)).toEqual({ first: 1, last: 2, percent: 70 });
    expect(markedBars({ first: 1, last: 2 }, 260, DEFAULT_RAMP)).toEqual({ first: 1, last: 2, percent: 200, ramp: DEFAULT_RAMP });
    // a ramp in BPM plays at a fraction; a save keeps whole percents
    expect(markedBars({ first: 1, last: 2 }, 79.17, undefined).percent).toBe(79);
    expect(markedBarsSchema.safeParse(markedBars({ first: 0, last: 0 }, 87.5, { ...DEFAULT_RAMP, step: 3 })).success).toBe(true);
  });

  it('sees a change of the bars, the tempo or one value of the ramp, and nothing else', () => {
    const kept = markedBars({ first: 1, last: 2 }, 70, DEFAULT_RAMP);
    expect(sameMarkedBars(kept, markedBars({ first: 1, last: 2 }, 70, { ...DEFAULT_RAMP }))).toBe(true);
    expect(sameMarkedBars(undefined, kept)).toBe(false);
    expect(sameMarkedBars(kept, { ...kept, last: 3 })).toBe(false);
    expect(sameMarkedBars(kept, { ...kept, percent: 75 })).toBe(false);
    expect(sameMarkedBars(kept, markedBars({ first: 1, last: 2 }, 70, { ...DEFAULT_RAMP, every: 2 }))).toBe(false);
    expect(sameMarkedBars(kept, markedBars({ first: 1, last: 2 }, 70, undefined))).toBe(false);
  });

  it('offers them only while the piece still has those bars with a note in them', () => {
    const at = (first: number, last: number) => marksToOffer({ first, last, percent: 100 }, piece);
    expect(at(0, 1)).toEqual({ first: 0, last: 1, percent: 100 });
    expect(at(1, 1)).toBeNull(); // rests only
    expect(at(2, 4)).toBeNull(); // the piece got shorter
    expect(marksToOffer(undefined, piece)).toBeNull();
  });

  it('is an optional field of the profile: a save without it reads as before, one with it reads back the same', () => {
    const before = emptyProfile('p', 'P', '2000-01-01T10:00:00.000Z');
    expect(profileSchema.parse(before)).not.toHaveProperty('markedBars');
    const kept = { ...before, markedBars: { p: markedBars({ first: 1, last: 2 }, 70, DEFAULT_RAMP) } };
    expect(profileSchema.parse(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
  });
});
