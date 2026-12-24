/**
 * Chords a person wrote for a song (ft_1_81 rule 7, `chords` in a piece's meta file): names as a song book prints them, bar by
 * bar in the text form of a track's bars, `C | Dm7 G7 | C:3 F:1 | %`, read as degrees of the song's key. Pure.
 */
import { STEP_SEMITONES, type Step } from '../chart/pitch.ts';
import { scaleSpellings } from '../trainer/scaleChart.ts';
import { CHORD_TONES, chordInKey, degreeIn, type BackingKey, type ChordSuffix, type DegreeChord } from './degree.ts';
import { readBars, type BackingBar } from './track.ts';
import { noteLabel, type NoteNaming } from '../text/noteName.ts';

const SIGNS: Readonly<Record<string, number>> = { b: -1, '#': 1 };

/** The chord a name means in a key, on the scale step of its own letter, or null when it is none. `AX-3 provisional:` a bass note after a slash is read and not played. */
export function parseChordName(key: BackingKey, name: string): DegreeChord | null {
  const found = /^([A-G])([b#]?)([^/]*)(?:\/[A-G][b#]?)?$/.exec(name);
  if (!found || !Object.hasOwn(CHORD_TONES, found[3]!)) return null;
  const [step, sign, suffix] = [found[1] as Step, SIGNS[found[2]!] ?? 0, found[3] as ChordSuffix];
  const scale = scaleSpellings(key.fifths, key.mode).slice(0, 7);
  const at = scale.findIndex((s) => s.step === step);
  const alter = sign - scale[at]!.alter;
  // a letter two half steps off its place in the key (C# in a key of many flats): by its sound
  return Math.abs(alter) > 1 ? degreeIn(key, STEP_SEMITONES[step] + sign, suffix) : { degree: at + 1, alter, suffix };
}

/** The chord as a song book writes it, in the letters the player reads; a diminished one with its ring, for `C♯dim7` is too long for a cell. */
export function chordText(key: BackingKey, chord: DegreeChord, naming: NoteNaming): string {
  const { root, suffix } = chordInKey(key, chord);
  return noteLabel({ ...root, octave: 4 }, naming).replace('b', '♭') + suffix.replace('b', '♭').replace('dim', '°');
}

/** The bars of a song's written chords, `beats` to a bar, or null when they cannot be read. */
export const writtenBars = (key: BackingKey, text: string, beats: number): BackingBar[] | null => readBars(text, beats, (name) => parseChordName(key, name));
