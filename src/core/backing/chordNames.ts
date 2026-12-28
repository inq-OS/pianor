/**
 * Chords a person wrote for a song (ft_1_81 rule 7, `chords` in a piece's meta file): names as a song book prints them, bar by
 * bar in the text form of a track's bars, `C | Dm7 G7 | C:3 F:1 | %`, read as degrees of the song's key. Pure.
 */
import { chordSymbols, NO_CHORD } from '../chart/chordSymbols.ts';
import type { Chart } from '../chart/schema.ts';
import { firstPrintedBar, pulsesPerBar, pulseTicks, ticksPerBar } from '../chart/time.ts';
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

/** `AX-3 provisional:` the chord the band plays for a printed one it does not know, by its suffix. */
const PLAYED_AS: Readonly<Record<string, ChordSuffix>> = {
  '7+': '7', sus4: '', sus2: '', '7sus4': '7', 5: '', 9: '7', maj9: 'maj7', m9: 'm7', add9: '', mmaj7: 'm', '7b9': '7', '7#9': '7', 11: '7', m11: 'm7', 13: '7', m13: 'm7', '6/9': '6',
};

/**
 * The song's chords in text form from the symbols printed over it (core_09.AC104), each on the beat nearest to its place, so the
 * band can play a lead sheet; undefined where it has none, begins without one, says there is no chord, or its meter changes.
 */
export function chordsOfSymbols(chart: Pick<Chart, 'bars' | 'meterMap' | 'directions'>): string | undefined {
  const symbols = chordSymbols(chart), meter = chart.meterMap[0]!;
  if (symbols.length === 0 || chart.meterMap.length > 1 || meter.groups || symbols.some((s) => s.name === NO_CHORD)) return undefined;
  // the band plays no piece with a bar cut in two (`firstBar` in songBacking.ts)
  if (chart.bars.slice(1, -1).some((b) => b.endTick - b.startTick < ticksPerBar(meter))) return undefined;
  const pulse = pulseTicks(meter), beats = pulsesPerBar(meter), first = firstPrintedBar(chart) === 0 ? 1 : 0;
  const bars = chart.bars.slice(first).map(({ startTick }) => {
    const names = Array.from({ length: beats }, (_, b) => symbols.filter((s) => s.tick < startTick + (b + 0.5) * pulse).at(-1)?.name);
    if (names.includes(undefined)) return undefined;
    const runs: { name: string; beats: number }[] = [];
    for (const name of names as string[]) {
      if (runs.at(-1)?.name === name) runs.at(-1)!.beats++;
      else runs.push({ name, beats: 1 });
    }
    return runs.map((r) => `${bandName(r.name)}:${r.beats}`).join(' ');
  });
  return bars.length === 0 || bars.includes(undefined) ? undefined : bars.join(' | ');
}

const bandName = (name: string): string => {
  const [, root, suffix, bass] = /^([A-G][b#]?)(.*?)(\/[A-G][b#]?)?$/.exec(name)!;
  return `${root!}${PLAYED_AS[suffix!] ?? suffix!}${bass ?? ''}`;
};
