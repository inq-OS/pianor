// Covers core_26.AC9: the scale and the chords a piece asks of the trainers, read from the notes alone.
import { describe, expect, it } from 'vitest';
import type { Chart, ChartNote } from '../chart/schema';
import { spellingToMidi, type Spelling } from '../chart/pitch';
import chordsJson from '../../../content/trainer/chords.json';
import { loadChordContent } from '../trainer/chordTrainer';
import { shapeChart } from '../trainer/shapeTrainer';
import { chordStepOf, pieceAsks } from './pieceAsks';

const content = loadChordContent(chordsJson);
const BAR = 1920;
/** A piece of one hand in C, each bar the chords or notes of `bars`: a list in it sounds together. */
function piece(bars: readonly (readonly (string | readonly string[])[])[], over: Partial<Chart> = {}): Chart {
  const spell = (name: string): Spelling => ({ step: name[0] as Spelling['step'], alter: name.includes('#') ? 1 : 0, octave: Number(name.at(-1)) });
  const notes = bars.flatMap((bar, b) => bar.flatMap((at, i) => (typeof at === 'string' ? [at] : at).map((name): ChartNote => {
    const spelling = spell(name);
    return { tick: b * BAR + i * 480, dur: 480, midi: spellingToMidi(spelling), spelling, track: 'play', voice: 1, bar: b };
  })));
  return { ...shapeChart({ fifths: 0, mode: 'major', shape: 'triad', hand: 'RH' }), notes, ...over };
}

describe('what a piece asks of the scales and the chords trainer', () => {
  it('core_26.AC9 a hand that goes through every note of its key asks that key\'s scale, one that leaves a note out does not', () => {
    expect(pieceAsks(shapeChart({ fifths: -1, mode: 'minor', shape: 'scale', hand: 'LH' }), content).shape).toEqual(['shape:-1_minor_scale_LH']);
    expect(pieceAsks(piece([['C4', 'D4', 'E4', 'F4'], ['G4', 'A4']]), content).shape).toEqual([]);
    // the trainer has no scale of an old mode: D Dorian is not the A minor of its signature
    expect(pieceAsks(piece([['C4', 'D4', 'E4', 'F4'], ['G4', 'A4', 'B4']], { keyMap: [{ tick: 0, fifths: 0, mode: 'minor', colour: 'dorian' }] }), content).shape).toEqual([]);
    // a sharp in the note's place is another note: D E F# G A B C# is not the scale of C
    expect(pieceAsks(piece([['C4', 'D4', 'E4', 'F#4'], ['G4', 'A4', 'B4']]), content).shape).toEqual([]);
  });

  it('core_26.AC9 a chord struck together or broken over a bar is asked from two bars on, the most frequent first', () => {
    const c = [['C4', 'E4', 'G4']], g = ['G3', 'B3', 'D4', 'B3'];
    expect(pieceAsks(piece([c, g, c, g, c]), content).chord).toEqual(['chord:C-major', 'chord:G-major']);
    expect(pieceAsks(piece([c, g, g]), content).chord).toEqual(['chord:G-major']);
  });

  it('core_26.AC9 a tune through other notes is no broken chord, and a chord no step asks is left out', () => {
    expect(pieceAsks(piece([['C4', 'D4', 'E4', 'G4'], ['C4', 'D4', 'E4', 'G4']]), content).chord).toEqual([]);
    const dim = [['B3', 'D4', 'F4']];
    expect(pieceAsks(piece([dim, dim]), content).chord).toEqual([]);
  });

  it('core_26.AC9 a chord opens the first step that asks for it, never one of two chords in a row', () => {
    const id = (item: string) => content.steps[chordStepOf(content, item)]?.id;
    expect([id('chord:C-major'), id('chord:Bb-major'), id('chord:G-dominant-seventh'), id('chord:B-diminished')]).toEqual(['c1', 'c2', 'c3', undefined]);
  });
});
