/**
 * How a lesson's questions write notes, chords and keys (ft_1_39 slice 4): a note so many letters and half steps over another,
 * a chord of a key by its numeral, a key's letter. What the generators (`lesson.ts`, `keyQuestions.ts`) share. Pure.
 */
import { isWhiteKey, naturalAtPosition, spellingToMidi, staffPosition, type Spelling } from '../chart/pitch';
import { noteLabel, type NoteNaming } from '../text/noteName';
import type { ChordKind, NumeralKind, TriadKind } from './parts';

/** Semitones of the major scale from its tonic, one octave up. */
export const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12] as const;
/** How many letters over a chord's root its other notes lie where they are no thirds on thirds: a fourth or a second for the third, a sixth or a ninth added, and in the chords that go past the seventh. */
export const OTHER_LETTERS: Readonly<Partial<Record<ChordKind, readonly number[]>>> = { suspendedFourth: [3, 4], suspendedSecond: [1, 4], addedSixth: [2, 4, 5], minorAddedSixth: [2, 4, 5], addedNinth: [2, 4, 8], dominantNinth: [2, 4, 6, 8], majorNinth: [2, 4, 6, 8], minorNinth: [2, 4, 6, 8], dominantEleventh: [6, 8, 10], dominantThirteenth: [6, 9, 12] };
export const chordLetters = (kind: ChordKind): readonly number[] => OTHER_LETTERS[kind] ?? [2, 4, 6];
/** Half steps from a chord's root to its third, its fifth and its seventh, by its mark. */
export const CHORDS = { major: [4, 7], minor: [3, 7], diminished: [3, 6], augmented: [4, 8], suspendedFourth: [5, 7], suspendedSecond: [2, 7], dominantSeventh: [4, 7, 10], majorSeventh: [4, 7, 11], minorSeventh: [3, 7, 10], halfDiminishedSeventh: [3, 6, 10], diminishedSeventh: [3, 6, 9], addedSixth: [4, 7, 9], minorAddedSixth: [3, 7, 9], addedNinth: [4, 7, 14], dominantNinth: [4, 7, 10, 14], majorNinth: [4, 7, 11, 14], minorNinth: [3, 7, 10, 14], dominantEleventh: [10, 14, 17], dominantThirteenth: [10, 16, 21] } as const satisfies Record<ChordKind, readonly number[]>;
/** How many letters on and half steps up from a major key's first note the root of each of its chords lies, and the chord's kind. */
export const NUMERAL_CHORDS: Readonly<Record<NumeralKind, readonly [number, number, TriadKind]>> = {
  one: [0, 0, 'major'], two: [1, 2, 'minor'], three: [2, 4, 'minor'], four: [3, 5, 'major'], five: [4, 7, 'major'], six: [5, 9, 'minor'], seven: [6, 11, 'diminished'],
};
export const letterOf = (note: Spelling, naming: NoteNaming = 'B'): string => noteLabel(note, naming).replace('b', '♭').replace('#', '♯');
export const sameName = (a: Spelling, b: Spelling): boolean => a.step === b.step && a.alter === b.alter;
/** `AX-3 provisional:` the major keys asked by name and signature: up to three signs, but not B flat, whose name waits on the B or H setting. */
export const KEYS_NAMED = [-3, -1, 0, 1, 2, 3] as const;
/** C6, the highest note a chord of a key is written on. */
export const HIGHEST_READ = 84;
/** Whether a sharp or a flat is a white key (C flat), or there are two of them: no lesson has taught either. */
export const signOnWhite = (note: Spelling): boolean => note.alter !== 0 && isWhiteKey(spellingToMidi(note));

/** The note `letters` letters over `root`, `keys` half steps up. */
export function above(root: Spelling, letters: number, keys: number): Spelling {
  const natural = naturalAtPosition(staffPosition(root, 'treble') + letters, 'treble');
  return { ...natural, alter: (spellingToMidi(root) + keys - spellingToMidi({ ...natural, alter: 0 })) };
}
/** The chord a numeral names in the key of `tonic`, its root lowest. */
export function chordOfKey(tonic: Spelling, numeral: NumeralKind): Spelling[] {
  const [letters, keys, kind] = NUMERAL_CHORDS[numeral], [third, fifth] = CHORDS[kind], root = above(tonic, letters, keys);
  return [root, above(root, 2, third), above(root, 4, fifth)];
}
