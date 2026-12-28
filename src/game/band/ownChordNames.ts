import { chordText } from '../../core/backing/chordNames';
import { chordOf, chordPlaces, givenChords } from '../../core/band/ownChords';
import type { Chart } from '../../core/chart';
import { pitchClass } from '../../core/chart/pitch';
import type { NamedChord } from '../../core/layout/chordLine';
import type { OwnKeys } from './musiciansUnder';

/** The names of the chords the band plays where it goes by the student's `keys`: theirs, the written one where they gave none, and none for keys that make no chord known. */
export function ownChordNames(tune: Chart, keys: OwnKeys, naming: Parameters<typeof chordText>[2]): NamedChord[] {
  const key = tune.keyMap[0]!, places = chordPlaces(tune, tune.chords ?? '') ?? [];
  return givenChords(tune, places, keys).flatMap((chord, i) => {
    const { name } = chord ?? chordOf(key, places[i]!.chord.tones.map((pc, _, [root]) => 48 + root! + pitchClass(pc - root!)), places[i]!.leans)!;
    return name ? [{ tick: places[i]!.from, name: chordText(key, name, naming) }] : [];
  });
}
