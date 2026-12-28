// Covers ft_1_83.AC1: the old tune the oak spirit asks for from memory, a line read first and then found with its notes gone.
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import { midiToSpelling } from '../chart/pitch';
import { memoryRound } from './memoryRound';

const BAR = 1440;
/** A pick-up, then two lines of four bars and a third, two notes a bar, the last note of the first line tied over from the one before. */
const bars = Array.from({ length: 13 }, (_, i) => (i === 0 ? { startTick: 0, endTick: 480 } : { startTick: 480 + (i - 1) * BAR, endTick: 480 + i * BAR }));
const tune: Chart = chartSchema.parse({
  schemaVersion: 2, contentVersion: 1, level: 5, id: 'old-tune', title: 'An old tune', composer: 'Anon.', ppq: 480,
  tempoMap: [{ tick: 0, bpm: 84 }], meterMap: [{ tick: 0, num: 3, den: 4 }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
  tracks: [{ id: 'rh', hand: 'RH', role: 'play', clef: 'treble' }],
  notes: bars.flatMap(({ startTick }, bar) => (bar === 0 ? [{ tick: 0, dur: 480, at: 0 }] : [{ tick: startTick, dur: 960, at: 0 }, { tick: startTick + 960, dur: 480, at: 1 }]).map(({ tick, dur, at }) => {
    const midi = bar === 4 ? 67 : 60 + bar + at;
    return { tick, dur, midi, spelling: midiToSpelling(midi), track: 'rh', voice: 1, bar, ...(bar === 4 && at === 0 ? { tieNext: true } : {}) };
  })),
  rests: [], bars: bars.map((b, index) => ({ index, ...b })), range: { low: 60, high: 74 },
  phrases: [{ name: 'one', startBar: 0, endBar: 4 }, { name: 'two', startBar: 5, endBar: 8 }, { name: 'three', startBar: 9, endBar: 12 }],
});
const goneBars = (round: number) => { const { written, missing } = memoryRound(tune, round)!; return [...new Set(missing.map((i) => written.notes[i]!.bar))]; };

describe('an old tune from memory', () => {
  it('ft_1_83.AC1 loses every other bar of its first line, then the whole line, then two lines', () => {
    expect(goneBars(0)).toEqual([2, 4]);
    expect(goneBars(1)).toEqual([0, 1, 2, 3, 4]);
    expect(goneBars(2)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(goneBars(9)).toEqual(goneBars(2));
    expect([0, 1, 2].map((n) => memoryRound(tune, n)!.bars)).toEqual([{ from: 0, to: 4 }, { from: 0, to: 4 }, { from: 0, to: 8 }]);
  });

  it('ft_1_83.AC1 asks for no note that is only held on', () => {
    const { written, missing } = memoryRound(tune, 1)!;
    expect(written.notes).toHaveLength(9);
    expect(missing).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('ft_1_83.AC1 is not asked of a tune with no lines', () => {
    expect(memoryRound({ ...tune, phrases: [] }, 0)).toBeNull();
  });
});
