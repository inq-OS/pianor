import { describe, expect, it } from 'vitest';
import raw from '../../../content/solo/jazz-cells.json';
import { pitchClass } from '../chart/pitch';
import { Random } from '../random';
import { loadCells, type Colour } from './cells';
import { makeRiffs, riffLengths, spells } from './riffTrade';
import { rhythmOf, type SoloChord, type SoloNote } from './solo';

const BAR = 1920;
const cells = loadCells(raw).filter((c) => c.role !== 'line' && riffLengths(c) !== null);
const over = (...bars: [number, Colour][]): SoloChord[] => bars.map(([root, colour], b) => ({ tick: b * BAR, ticks: BAR, root, colour }));
const major = over([0, 'maj'], [5, 'maj'], [7, 'dom'], [0, 'maj']), minor = over([9, 'm6'], [2, 'm'], [4, 'dark'], [9, 'm6']);
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const make = (chords: SoloChord[], seed: string, more = {}) =>
  makeRiffs({ chords, cells, range: { low: 60, high: 76 }, home: chords[0]!.root, key: WHITE, heard: [], reads: () => true, ...more }, new Random(seed));
const every = [major, minor].flatMap((chords) => Array.from({ length: 60 }, (_, i) => ({ chords, made: make(chords, `r${i}`)! })));
const inBar = (notes: readonly SoloNote[], bar: number) => notes.filter((n) => Math.floor(n.tick / BAR) === bar);

describe('the riffs a saxophone trades (ft_1_81 rule 20)', () => {
  it('ft_1_81.AC20 says a riff, says it again over the third chord, and ends open with room for the answer', () => {
    for (const { chords, made } of every) {
      const from = (bar: number) => inBar(made.notes, bar).map((n) => ({ ...n, tick: n.tick - bar * BAR }));
      expect(rhythmOf(from(0))).toBe(made.rhythm);
      expect(rhythmOf(from(2))).toBe(made.rhythm);
      const last = made.notes.at(-1)!;
      expect(pitchClass(last.midi)).not.toBe(chords[0]!.root);
      expect(last.dur).toBeGreaterThanOrEqual(480);
      expect(last.tick).toBeGreaterThanOrEqual(3 * BAR);
      expect(last.tick + last.dur).toBeLessThanOrEqual(3 * BAR + 3 * 480);
    }
  });

  it('sounds one note at a time in the range it is given, and spells each chord it moves to', () => {
    for (const { chords, made: { notes } } of every) {
      notes.forEach((n, i) => {
        expect(n.midi >= 60 && n.midi <= 76).toBe(true);
        expect(n.tick + n.dur).toBeLessThanOrEqual(notes[i + 1]?.tick ?? 4 * BAR);
      });
      expect(spells(inBar(notes, 2), chords, WHITE)).toBe(true);
    }
  });

  it('takes another rhythm than those heard lately, and is silent where the student reads none of it', () => {
    const { rhythm } = make(major, 'a')!;
    for (let i = 0; i < 20; i++) expect(make(major, `b${i}`, { heard: [rhythm] })!.rhythm).not.toBe(rhythm);
    expect(make(major, 'a', { reads: () => false })).toBeNull();
    expect(make(major, 'a', { cells: [] })).toBeNull();
  });

  it('hears that a riff moved off its chord does not spell it', () => {
    const line = (...midis: number[]): SoloNote[] => midis.map((midi, i) => ({ tick: (i + 1) * 480, dur: 480, midi }));
    expect(spells(line(61, 63, 61), over([4, 'dark']), WHITE)).toBe(false);
    expect(spells(line(64, 65, 64), over([4, 'dark']), WHITE)).toBe(true);
    // F sharp over A minor in C: struck and left by a third, then as a half step into G
    expect(spells(line(69, 66, 69), over([9, 'm']), WHITE)).toBe(false);
    expect(spells(line(69, 66, 67), over([9, 'm']), WHITE)).toBe(true);
  });

  it('writes a riff as one bar of lengths, its rests beat by beat, and none with triplets', () => {
    const cell = (notes: string) => loadCells({ schemaVersion: 1, cells: [{ over: 'm', role: 'riff', notes }] })[0]!;
    expect(riffLengths(cell('r:3 7 10:2'))!.map((l) => (l.rest ? -l.ticks : l.ticks))).toEqual([-480, -240, 240, 480, -480]);
    expect(riffLengths(cell('7:8 5:2'))!.reduce((sum, l) => sum + l.ticks, 0)).toBe(BAR);
    expect(riffLengths(cell('0t 3t 7t'))).toBeNull();
  });
});
