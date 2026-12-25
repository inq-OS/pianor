// Covers ft_1_83.AC12 over the band's own tunes: the tune and its chords as one piece, as written and with the student's own chords.
import { describe, expect, it } from 'vitest';
import { chordChoices, chordInKey } from '../../src/core/backing/degree';
import { handOf, handsApart } from '../../src/core/band/bothHands';
import { sounding } from '../../src/core/band/fit';
import { chordPlaces, withOwnChords } from '../../src/core/band/ownChords';
import { BOTH, BOTHS, partPieceId, type BothId, type PartId } from '../../src/core/band/tune';
import type { Chart } from '../../src/core/chart';
import { pitchClass, spellingToMidi } from '../../src/core/chart/pitch';
import { BAND_DIR, checkBandTune, listBandTunes } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const tunes = listBandTunes().map((id) => {
  const { pieces } = checkBandTune(BAND_DIR, id, levels);
  return { id, piece: (part: PartId | BothId) => pieces.find((p) => p.meta.id === partPieceId(id, part))! };
});

const keysOf = (chart: Chart, hand: 'RH' | 'LH') => handOf(chart, hand).map(({ tick, midi, dur }) => ({ tick, midi, dur }));
/** The keys of the left hand that are not under the tune sounding over them. */
function crossed(chart: Chart): string[] {
  const tune = sounding({ ...chart, notes: handOf(chart, 'RH') });
  return handOf(chart, 'LH').filter((n) => tune.some((t) => t.from < n.tick + n.dur && t.to > n.tick && t.midi <= n.midi)).map((n) => `${n.tick}:${n.midi}`);
}

describe('the tune and its chords with both hands (ft_1_83 rule 7, step 5)', () => {
  it.each(tunes)('ft_1_83.AC12 $id: the tune whole over chords that stay under it, none of them lost, on no easier level than either part', ({ piece }) => {
    for (const both of BOTHS) {
      const [tune, chords] = BOTH[both], { chart, meta } = piece(both), written = piece(chords).chart;
      expect(chart.tracks.map((t) => t.hand).sort()).toEqual(['LH', 'RH']);
      expect(keysOf(chart, 'RH')).toEqual(keysOf(piece(tune).chart, 'RH'));
      expect(crossed(chart)).toEqual([]);
      expect([...new Set(keysOf(chart, 'LH').map((n) => n.tick))]).toEqual([...new Set(keysOf(written, 'LH').map((n) => n.tick))]);
      expect(meta.level).toBeGreaterThanOrEqual(Math.max(piece(tune).meta.level, piece(chords).meta.level));
    }
  });

  it.each(tunes)("ft_1_83.AC12 $id: with the student's own chords the left hand plays those, under the tune, and none is lost", ({ piece }) => {
    const tune = piece('tune').chart, key = tune.keyMap[0]!, places = chordPlaces(tune, tune.chords ?? '')!;
    for (const both of BOTHS) {
      const [, part] = BOTH[both], { chart } = piece(both), parts = { tune, chords: piece(part).chart, part };
      for (const degree of chordChoices(key.mode)[0]!) {
        const { tones } = chordInKey(key, degree), own = withOwnChords(chart, parts, places.map(() => tones.map((pc) => 48 + pc)));
        expect(keysOf(own, 'RH')).toEqual(keysOf(chart, 'RH'));
        expect(crossed(own)).toEqual([]);
        expect([...new Set(keysOf(own, 'LH').map((n) => n.tick))]).toEqual([...new Set(keysOf(chart, 'LH').map((n) => n.tick))]);
        for (const n of handOf(own, 'LH')) {
          expect(spellingToMidi(n.spelling)).toBe(n.midi);
          const place = places.find((p) => n.tick >= p.from && n.tick < p.to);
          if (place && [...place.chord.tones].sort().join() !== [...tones].sort().join()) expect(tones).toContain(pitchClass(n.midi));
        }
      }
      // where none was given the piece is as written
      expect(keysOf(withOwnChords(chart, parts, []), 'LH')).toEqual(keysOf(chart, 'LH'));
    }
  });

  it('ft_1_83.AC12 a chord that reaches into the tune loses only the keys that do, and one wholly over it goes an octave down', () => {
    const { chart } = tunes[0]!.piece('both'), [right] = handOf(chart, 'RH'), left = chart.tracks.find((t) => t.hand === 'LH')!.id;
    const under = (...midis: number[]) => {
      const notes = [right!, ...midis.map((midi) => ({ ...right!, track: left, midi, spelling: { step: 'C' as const, alter: 0 as const, octave: 4 } }))];
      return handOf(handsApart({ ...chart, notes }), 'LH').map((n) => n.midi);
    };
    expect(under(right!.midi - 12, right!.midi)).toEqual([right!.midi - 12]);
    expect(under(right!.midi, right!.midi + 4)).toEqual([right!.midi - 12, right!.midi - 8]);
  });

  it('ft_1_83.AC12 the left hand takes no key the tune has just let go or strikes within half a beat, and a figure stays on its octave for the bar', () => {
    const { chart } = tunes[0]!.piece('both'), [first] = handOf(chart, 'RH'), left = chart.tracks.find((t) => t.hand === 'LH')!.id;
    const beat = 480, note = (tick: number, midi: number, dur = beat / 2, track = first!.track) => ({ ...first!, tick, midi, dur, track });
    const lows = (tune: [number, number][], chords: [number, number][]) => handOf(handsApart({
      ...chart, notes: [...tune.map(([at, midi]) => note(at * beat, midi)), ...chords.map(([at, midi]) => note(at * beat, midi, beat / 2, left))],
    }), 'LH').map((n) => n.midi);
    // let go as the chord comes, or struck half a beat after it
    expect(lows([[0, 62], [0.5, 64]], [[0.5, 62], [0.5, 57]])).toEqual([57]);
    expect(lows([[0, 64], [0.5, 60]], [[0, 60], [0, 55]])).toEqual([55]);
    expect(lows([[0, 64], [1, 60]], [[0, 60], [0, 55]])).toEqual([60, 55]);
    // a key alone goes down, there and in the rest of the bar
    expect(lows([[0, 60], [0.5, 64], [1, 64], [1.5, 64]], [[0.5, 60], [1, 55], [1.5, 60]])).toEqual([48, 55, 48]);
  });
});
