// Covers ft_1_83.AC1: the second voice the fiddler asks for under their tune, half of it, the other half, then all.
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import { duetRound } from './duetRound';

const BAR = 1920;
const line = (id: string, midis: readonly number[]): Chart => chartSchema.parse({
  schemaVersion: 2, contentVersion: 1, level: 5, id, title: 'A dance', composer: 'Anon.', ppq: 480,
  tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ tick: 0, num: 4, den: 4 }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
  tracks: [{ id: 'rh', hand: 'RH', role: 'play', clef: 'treble' }],
  notes: midis.map((midi, bar) => ({ tick: bar * BAR, dur: BAR, midi, spelling: { step: 'C', alter: 0, octave: midi / 12 - 1 }, track: 'rh', voice: 1, bar })),
  rests: [], bars: midis.map((_, index) => ({ index, startTick: index * BAR, endTick: (index + 1) * BAR })), phrases: [], range: { low: Math.min(...midis), high: Math.max(...midis) },
});
const second = line('branle-second', [48, 60, 48, 60]), tune = line('branle-tune', [60, 72, 72, 60]);
const round = (n: number) => duetRound({ second, tune }, n);

describe('the second voice under a tune', () => {
  it('ft_1_83.AC1 is asked for the first half, then the second, then whole, every note of it', () => {
    expect([0, 1, 2, 7].map((n) => round(n).second.notes.map((x) => x.midi))).toEqual([[48, 60], [48, 60], [48, 60, 48, 60], [48, 60, 48, 60]]);
    expect(round(1).second.notes[0]!.tick).toBe(0);
  });

  it('ft_1_83.AC1 the tune goes over the same bars, and what is asked is a chart of its own, so it is no play of that piece', () => {
    for (const n of [0, 1, 2]) {
      const asked = round(n);
      expect(asked.tune.bars).toEqual(asked.second.bars);
      expect(chartSchema.parse(asked.second)).toEqual(asked.second);
      expect(asked.second.id).not.toBe(second.id);
    }
    expect(round(1).tune.notes.map((x) => x.midi)).toEqual([72, 60]);
  });
});
