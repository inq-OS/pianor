import { describe, expect, it } from 'vitest';
import { spellingToMidi } from '../chart/pitch';
import { noteLabel } from '../text/noteName';
import { keyChordChart, keyChords, stackOn } from './keyChords';
import { scaleSpellings } from './scaleChart';

const names = (fifths: number, mode: 'major' | 'minor') =>
  keyChords(fifths, mode).map((chord) => chord.notes.map((s) => noteLabel(s, 'B')).join(' '));

describe('keyChords (ft_1_48.AC2)', () => {
  it('builds a triad on each of the seven steps of C major: I ii iii IV V vi vii°', () => {
    const chords = keyChords(0, 'major');
    expect(chords.map((c) => c.numeral)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(chords.map((c) => c.quality)).toEqual(['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished']);
    expect(names(0, 'major')).toEqual(['C E G', 'D F A', 'E G B', 'F A C', 'G B D', 'A C E', 'B D F']);
  });

  it('spells every chord with the key signature: D major has F sharp and C sharp', () => {
    expect(names(2, 'major')).toEqual(['D F# A', 'E G B', 'F# A C#', 'G B D', 'A C# E', 'B D F#', 'C# E G']);
    expect(names(-3, 'major')[0]).toBe('Eb G Bb');
  });

  it('gives a minor key the chords of its natural minor: i ii° III iv v VI VII (AX-3 provisional)', () => {
    const chords = keyChords(0, 'minor');
    expect(chords.map((c) => c.numeral)).toEqual(['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']);
    expect(names(0, 'minor')).toEqual(['A C E', 'B D F', 'C E G', 'D F A', 'E G B', 'F A C', 'G B D']);
  });

  it('names a chord by its quality from the semitones, in every one of the thirty keys', () => {
    for (let fifths = -7; fifths <= 7; fifths++) {
      for (const mode of ['major', 'minor'] as const) {
        for (const chord of keyChords(fifths, mode)) {
          const [root, third, fifth] = chord.notes.map(spellingToMidi) as [number, number, number];
          const shape = `${third - root} ${fifth - root}`;
          expect(shape).toBe({ major: '4 7', minor: '3 7', diminished: '3 6' }[chord.quality]);
          expect(chord.midi).toEqual(chord.notes.map(spellingToMidi));
        }
      }
    }
  });
});

describe('the seventh of each chord of a key (ft_1_48.AC5)', () => {
  it('stacks a third more from the scale: Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7b5 in C major', () => {
    const sevenths = keyChords(0, 'major').map((c) => `${noteLabel(c.notes[0]!, 'B')}${c.seventh.suffix}`);
    expect(sevenths).toEqual(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7b5']);
    expect(keyChords(0, 'major')[4]!.seventh.notes.map((s) => noteLabel(s, 'B'))).toEqual(['G', 'B', 'D', 'F']);
    expect(keyChords(0, 'minor').map((c) => c.seventh.suffix)).toEqual(['m7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7', '7']);
  });

  it('builds a chord on any root from its semitones, each note on the next letter but one', () => {
    expect(stackOn({ step: 'D', alter: 0, octave: 4 }, [0, 4, 7, 10]).map((s) => noteLabel(s, 'B'))).toEqual(['D', 'F#', 'A', 'C']);
    expect(stackOn({ step: 'E', alter: -1, octave: 4 }, [0, 3, 6]).map((s) => noteLabel(s, 'B'))).toEqual(['Eb', 'Gb', 'Bbb']);
  });
});

describe('every chord of the thirty keys is spelled with the key signature (ft_1_48.AC2)', () => {
  it('writes every note with the letter and sign of the key\'s scale', () => {
    for (let fifths = -7; fifths <= 7; fifths++) {
      for (const mode of ['major', 'minor'] as const) {
        const scale = new Map(scaleSpellings(fifths, mode).map((s) => [s.step, s.alter]));
        for (const chord of keyChords(fifths, mode)) {
          for (const note of [...chord.notes, ...chord.seventh.notes]) expect(note.alter, `${fifths} ${mode} ${note.step}`).toBe(scale.get(note.step));
        }
      }
    }
  });
});

describe('keyChordChart (ft_1_48.AC3)', () => {
  it('writes the seven chords and the tonic chord an octave up as quarter-note triads in two bars of 4/4, in the key', () => {
    const chart = keyChordChart(2, 'major');
    expect(chart.keyMap).toEqual([{ tick: 0, fifths: 2, mode: 'major' }]);
    expect(chart.bars).toHaveLength(2);
    expect(chart.notes).toHaveLength(8 * 3);
    const ticks = [...new Set(chart.notes.map((n) => n.tick))];
    expect(ticks).toHaveLength(8);
    const last = chart.notes.filter((n) => n.tick === ticks[7]).map((n) => n.midi);
    const first = chart.notes.filter((n) => n.tick === 0).map((n) => n.midi);
    expect(last).toEqual(first.map((m) => m + 12));
  });
});
