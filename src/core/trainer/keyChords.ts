/**
 * The chords of a key (ft_1_43): a triad on each step of its scale, every note from the key's signature, with its Roman
 * numeral and quality, and the seven as a chart the chord wheel's staff draws and plays. Pure: no DOM, no engine. Never saved.
 */
import type { Chart, ChartNote } from '../chart/schema.ts';
import { spellingToMidi, STEP_SEMITONES, STEPS, type Spelling } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { KeyMode } from '../editor/key.ts';
import { scaleSpellings } from './scaleChart.ts';

export type TriadQuality = 'major' | 'minor' | 'diminished';

export interface KeyChord {
  /** The step of the scale the chord stands on, 1 for the tonic to 7. */
  readonly degree: number;
  /** Its Roman numeral: a capital for a major chord, small for a minor one, small with ° for a diminished one (`V`, `ii`, `vii°`). */
  readonly numeral: string;
  readonly quality: TriadQuality;
  /** Root, third and fifth from the tonic's octave up, spelled with the key's signature. */
  readonly notes: readonly Spelling[];
  readonly midi: readonly number[];
  /** The chord with the scale's next third on top (ft_1_43 rule 7): its notes and its name's suffix after the root. */
  readonly seventh: Seventh;
}

export interface Seventh {
  readonly notes: readonly Spelling[];
  readonly midi: readonly number[];
  /** `maj7`, `7`, `m7`, `m7b5` or `dim7`, as the chord dictionary writes them (`content/trainer/chords.json`). */
  readonly suffix: string;
}

/** A seventh chord's suffix by its semitones over the root (third, fifth, seventh). */
const SEVENTH_SUFFIX: Readonly<Record<string, string>> = { '4 7 11': 'maj7', '4 7 10': '7', '3 7 10': 'm7', '3 6 10': 'm7b5', '3 6 9': 'dim7', '3 7 11': 'mMaj7', '4 8 11': 'maj7#5' };

/** The seventh chord of four notes from `notes` (root up), named by its semitones. */
export function seventhOf(notes: readonly Spelling[]): Seventh {
  const midi = notes.map(spellingToMidi);
  const shape = midi.slice(1).map((m) => m - midi[0]!).join(' ');
  return { notes, midi, suffix: SEVENTH_SUFFIX[shape] ?? '7' };
}

/**
 * A chord on `root` from its semitones over it (`[0, 4, 7]` a major triad, `[0, 4, 7, 10]` a dominant seventh), each note on
 * the next letter but one, its sign whatever the semitones need: D F# A C, E flat G flat B double flat.
 */
export function stackOn(root: Spelling, semitones: readonly number[]): Spelling[] {
  const first = STEPS.indexOf(root.step);
  const rootMidi = spellingToMidi(root);
  return semitones.map((up, k) => {
    const index = first + 2 * k;
    const step = STEPS[index % 7]!;
    const octave = root.octave + Math.floor(index / 7);
    return { step, alter: rootMidi + up - (12 * (octave + 1) + STEP_SEMITONES[step]), octave };
  });
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;
const SEVEN = 7;

/** The quality a stack of two thirds makes, from its semitones over the root. */
function qualityOf(third: number, fifth: number): TriadQuality {
  if (third === 4) return 'major';
  return fifth === 6 ? 'diminished' : 'minor';
}

function numeralOf(degree: number, quality: TriadQuality): string {
  const numeral = NUMERALS[degree - 1]!;
  if (quality === 'major') return numeral;
  return numeral.toLowerCase() + (quality === 'diminished' ? '°' : '');
}

/** The scale's note `index` steps above the tonic, past the octave too. */
function scaleNote(scale: readonly Spelling[], index: number): Spelling {
  const note = scale[index % SEVEN]!;
  return { ...note, octave: note.octave + Math.floor(index / SEVEN) };
}

/** The triad on the scale's note `index` (0 the tonic): it, the third above and the fifth above. */
function triadAt(scale: readonly Spelling[], index: number): Spelling[] {
  return [index, index + 2, index + 4].map((i) => scaleNote(scale, i));
}

/**
 * The seven triads of a key, tonic first: the major scale's for a major key (I ii iii IV V vi vii°), the natural minor's for
 * a minor key (i ii° III iv v VI VII). AX-3 provisional: the natural minor, as the circle shows it (ft_1_28 rule 7).
 */
export function keyChords(fifths: number, mode: KeyMode): KeyChord[] {
  const scale = scaleSpellings(fifths, mode);
  return Array.from({ length: SEVEN }, (_, index) => {
    const notes = triadAt(scale, index);
    const midi = notes.map(spellingToMidi);
    const quality = qualityOf(midi[1]! - midi[0]!, midi[2]! - midi[0]!);
    const seventh = seventhOf([...notes, scaleNote(scale, index + 6)]);
    return { degree: index + 1, numeral: numeralOf(index + 1, quality), quality, notes, midi, seventh };
  });
}

/** Chords in the chart: the seven and the tonic's an octave up, so the row ends at home as the scale does. */
export const KEY_CHORD_COUNT = 8;
const BEATS_PER_BAR = 4;

/** The key's chords as a chart in 4/4: eight quarter-note triads in two bars on the treble staff (I to vii°, then I). */
export function keyChordChart(fifths: number, mode: KeyMode): Chart {
  const scale = scaleSpellings(fifths, mode);
  const notes: ChartNote[] = Array.from({ length: KEY_CHORD_COUNT }, (_, k) => triadAt(scale, k).map((spelling) => ({
    tick: k * PPQ, dur: PPQ, midi: spellingToMidi(spelling), spelling, track: 'play', voice: 1, bar: Math.floor(k / BEATS_PER_BAR),
  }))).flat();
  const midis = notes.map((n) => n.midi);
  const bars = KEY_CHORD_COUNT / BEATS_PER_BAR;
  return {
    schemaVersion: 2,
    id: 'circle-chords',
    contentVersion: 1,
    title: 'Chords',
    level: 1,
    ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: 90 }],
    meterMap: [{ tick: 0, num: BEATS_PER_BAR, den: 4 }],
    keyMap: [{ tick: 0, fifths, mode }],
    tracks: [{ id: 'play', role: 'play', hand: null, clef: 'treble' }],
    notes,
    rests: [],
    bars: Array.from({ length: bars }, (_, index) => ({ index, startTick: index * BEATS_PER_BAR * PPQ, endTick: (index + 1) * BEATS_PER_BAR * PPQ })),
    phrases: [{ name: 'chords', startBar: 0, endBar: bars - 1 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}
