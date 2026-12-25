// Covers ft_1_83.AC9 and AC10 over the band's own tunes: whatever chords the student gives, the parts under the tune go with them.
import { describe, expect, it } from 'vitest';
import { chordChoices, chordInKey } from '../../src/core/backing/degree';
import { chordPlaces, chordOf, fitOf, movedPart, ownChordsChart, writtenChord } from '../../src/core/band/ownChords';
import { JOB_PLACE, jobOf, partPieceId, type PartId } from '../../src/core/band/tune';
import { pitchClass, spellingToMidi } from '../../src/core/chart/pitch';
import { BAND_DIR, checkBandTune, listBandTunes } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const tunes = listBandTunes().map((id) => {
  const { pieces } = checkBandTune(BAND_DIR, id, levels);
  const chart = (part: PartId) => pieces.find((p) => p.meta.id === partPieceId(id, part))!.chart;
  return { id, chart, chords: pieces[0]!.meta.chords! };
});
const UNDER: readonly PartId[] = ['second', 'second-full', 'chords', 'chords-full', 'bass', 'bass-full'];

describe("the student's chords under the tunes of the band", () => {
  it.each(tunes)('ft_1_83.AC10 the written chords of $id never rub, and with them every part is as written', ({ chart, chords }) => {
    const tune = chart('tune'), places = chordPlaces(tune, chords)!, own = places.map(writtenChord);
    places.forEach((place, i) => expect(fitOf(own[i]!, place.leans), `place ${i}`).not.toBe('rubs'));
    for (const part of UNDER) expect(movedPart(chart(part), tune, places, own, part).notes).toEqual(chart(part).notes);
  });

  it.each(tunes)("ft_1_83.AC9 under $id each part goes to the chord given, whichever of the key's it is, inside its own keys and off the tune's half steps", ({ chart, chords }) => {
    const tune = chart('tune'), key = tune.keyMap[0]!, places = chordPlaces(tune, chords)!;
    for (const degree of chordChoices(key.mode)[0]!) {
      const { tones } = chordInKey(key, degree), given = places.map((p) => chordOf(key, tones.map((pc) => 48 + pc), p.leans));
      for (const part of UNDER) {
        const { low, high } = JOB_PLACE[jobOf(part)], moved = movedPart(chart(part), tune, places, given, part);
        expect(moved.notes).toHaveLength(chart(part).notes.length);
        for (const n of moved.notes) {
          expect(spellingToMidi(n.spelling)).toBe(n.midi);
          expect(n.midi).toBeGreaterThanOrEqual(low);
          expect(n.midi).toBeLessThanOrEqual(high);
          const at = places.findIndex((p) => n.tick >= p.from && n.tick < p.to);
          // where the written chord is given the part stays as written, its passing notes too
          const other = at >= 0 && [...given[at]!.tones].sort().join() !== [...places[at]!.chord.tones].sort().join();
          if (other) expect(given[at]!.tones, `${part} at ${n.tick}`).toContain(pitchClass(n.midi));
        }
      }
    }
  });

  it.each(tunes)('ft_1_83.AC11 the musician who has the chords of $id plays the whole chord given, no key of it twice at once', ({ chart, chords }) => {
    const tune = chart('tune'), key = tune.keyMap[0]!, places = chordPlaces(tune, chords)!;
    for (const degree of chordChoices(key.mode)[0]!) {
      const { tones } = chordInKey(key, degree), given = places.map((p) => chordOf(key, tones.map((pc) => 48 + pc), p.leans));
      for (const part of ['chords', 'chords-full'] as const) {
        const was = chart(part), moved = movedPart(was, tune, places, given, part);
        places.forEach((place, i) => {
          const there = (c: typeof was) => c.notes.filter((n) => n.tick >= place.from && n.tick < place.to), before = new Set(there(was).map((n) => pitchClass(n.midi)));
          if (before.size >= tones.length) expect(new Set(there(moved).map((n) => pitchClass(n.midi))), `${part}, place ${i}`).toEqual(new Set(given[i]!.tones));
        });
        for (const lone of [given, places.map((p) => chordOf(key, [48, 49], p.leans))]) {
          const struck = movedPart(was, tune, places, lone, part).notes.map((n) => `${n.tick}:${n.midi}`);
          expect(new Set(struck).size).toBe(struck.length);
        }
      }
    }
  });

  it.each(tunes)('ft_1_83.AC9 the chords given to $id stand in their places on the staff, the keys as they were pressed', ({ chart, chords }) => {
    const tune = chart('tune'), places = chordPlaces(tune, chords)!;
    const written = ownChordsChart(tune, places, places.map(() => [48, 52, 55]));
    expect(written.notes.map((n) => n.midi).slice(0, 3)).toEqual([48, 52, 55]);
    expect(new Set(written.notes.map((n) => n.tick)).size).toBeGreaterThanOrEqual(places.length);
    expect(written.bars).toEqual(tune.bars);
    expect(written.notes.at(-1)!.tick + written.notes.at(-1)!.dur).toBe(places.at(-1)!.to);
  });
});
