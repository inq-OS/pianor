/**
 * The notes that fit a chord (ft_1_81): the key's scale from home to home, with the chord's own notes marked. A chord with a
 * note off the scale puts its note in place of the scale's of the same letter (the C sharp of an A7 in C major). Pure.
 */
import type { Chart } from '../chart/schema.ts';
import { STEPS, pitchClass, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { scaleChart } from '../trainer/scaleChart.ts';
import { chordInKey, type BackingKey, type DegreeChord } from './degree.ts';

export interface FittingNotes {
  /** Eight notes on a treble staff in the key, as `scaleChart`. */
  readonly chart: Chart;
  /** The chart's notes that are the chord's. */
  readonly chord: readonly number[];
}

/**
 * A chord's notes as they are written: a third apart, a sixth chord's last a step over the fifth. A note that would need
 * three flats or sharps, which no staff writes, takes the letter beside it.
 */
export function chordSpellings(key: BackingKey, chord: DegreeChord): Pick<Spelling, 'step' | 'alter'>[] {
  const { root, tones, suffix } = chordInKey(key, chord);
  const letters = [0, 2, 4, suffix === '6' || suffix === 'm6' ? 5 : 6];
  return tones.map((pc, i) => {
    const written = (letter: number) => {
      const step = STEPS[(letter + STEPS.length) % STEPS.length]!;
      const off = pitchClass(pc - spellingToMidi({ step, alter: 0, octave: 4 }));
      return { step, alter: off > 6 ? off - 12 : off };
    };
    const letter = STEPS.indexOf(root.step) + letters[i]!;
    const own = written(letter);
    return Math.abs(own.alter) > 2 ? written(letter + Math.sign(own.alter)) : own;
  });
}

export function fittingNotes(key: BackingKey, chord: DegreeChord): FittingNotes {
  const scale = scaleChart(key.fifths, key.mode);
  const own = new Map(chordSpellings(key, chord).map((s) => [s.step, s.alter]));
  const notes = scale.notes.map((n) => {
    const spelling = { ...n.spelling, alter: own.get(n.spelling.step) ?? n.spelling.alter };
    return { ...n, spelling, midi: spellingToMidi(spelling) };
  });
  const midis = notes.map((n) => n.midi);
  return {
    chart: { ...scale, id: 'backing-notes', notes, range: { low: Math.min(...midis), high: Math.max(...midis) } },
    chord: notes.flatMap((n, i) => (own.has(n.spelling.step) ? [i] : [])),
  };
}
