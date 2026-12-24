// Covers ft_1_83.AC1: the chords the accordionist asks for, a key more each round.
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import { danceRound } from './danceRound';

const STEP = { 47: ['B', 2], 48: ['C', 3], 50: ['D', 3], 52: ['E', 3], 53: ['F', 3], 55: ['G', 3] } as const;
type Midi = keyof typeof STEP;
const BAR = 1440;
const note = (bar: number, midi: Midi, more: object = {}) => ({ tick: bar * BAR, dur: BAR, midi, spelling: { step: STEP[midi][0], alter: 0 as const, octave: STEP[midi][1] }, track: 'chords', voice: 1, bar, ...more });
/** Four bars of chords, each given by its keys. */
const chart = (notes: ReturnType<typeof note>[]): Chart => chartSchema.parse({
  schemaVersion: 2, contentVersion: 1, level: 4, id: 'dance-chords', title: 'A dance', composer: 'Anon.', ppq: 480,
  tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ tick: 0, num: 3, den: 4 }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
  tracks: [{ id: 'chords', hand: 'LH', role: 'play', clef: 'bass' }],
  notes, rests: [], bars: [0, 1, 2, 3].map((i) => ({ index: i, startTick: i * BAR, endTick: (i + 1) * BAR })), phrases: [], range: { low: 47, high: 55 },
});
const chord = (bar: number, ...midis: Midi[]) => midis.map((midi) => note(bar, midi));
const DANCE = chart([...chord(0, 48, 52, 55), ...chord(1, 47, 50, 53, 55), ...chord(2, 47, 53, 55), ...chord(3, 48, 52, 55)]);
const round = (n: number, of = DANCE) => danceRound({ chords: of, tune: DANCE }, n);
const keys = (n: number) => round(n).chords.notes.map(({ bar, midi }) => [bar, midi]);

describe('the chords under a dance', () => {
  it('ft_1_83.AC1 begins with the lowest key of each chord under the first half, then the two outer ones under the second, then all of it', () => {
    expect(keys(0)).toEqual([[0, 48], [1, 47]]);
    expect(keys(1)).toEqual([[0, 47], [0, 55], [1, 48], [1, 55]]);
    expect(keys(2)).toEqual(DANCE.notes.map((n) => [n.bar, n.midi]));
    expect(keys(7)).toEqual(keys(2));
  });

  it('ft_1_83.AC1 the tune goes over the same bars, and a thinned part is a chart of its own, so it is no play of that piece', () => {
    for (const n of [0, 1, 2]) {
      const { chords, tune } = round(n);
      expect(tune.bars).toEqual(chords.bars);
      expect(chartSchema.parse(chords)).toEqual(chords);
      expect(chords.id).not.toBe(DANCE.id);
    }
    expect(round(0).chords.range).toEqual({ low: 47, high: 48 });
  });

  it('ft_1_83.AC1 a tie into a key left out is let go, one into a key kept is held', () => {
    const tied = chart([...chord(0, 48), ...chord(1, 48), note(2, 47), note(2, 52, { tieNext: true }), note(2, 55, { tieNext: true }), ...chord(3, 48, 52, 55)]);
    expect(round(1, tied).chords.notes.map((n) => n.tieNext)).toEqual([undefined, true, undefined, undefined]);
    const lowest = chart([note(0, 52, { tieNext: true }), ...chord(1, 48, 52), ...chord(2, 48), ...chord(3, 48)]);
    expect(round(0, lowest).chords.notes.map((n) => n.tieNext)).toEqual([undefined, undefined]);
  });
});
