import progressionsJson from '../../../content/backing/progressions.json';
import { describe, expect, it } from 'vitest';
import { pulseTicks, pulsesPerBar } from '../chart/time';
import { barsOf, inStyle, trackFrom } from './edit';
import { backingChart } from './feel';
import { FIGURES, FIGURE_NAMES, bassHits, chordHits, stepsPerBar, type FigureName } from './figures';
import { roundOf } from './round';
import { backingTrackSchema, barsText, loadProgressions, playedBars, type BackingTrack } from './track';

const library = loadProgressions(progressionsJson);
const first = trackFrom(library[0]!);
const styled = (name: FigureName) => inStyle(first, name, library);
/** The places of a bar's strokes, in steps, counted over the whole turn. */
const strokes = (name: FigureName, sign: string) => chordHits(FIGURES[name], FIGURES[name].chords.replaceAll('|', '').length).filter((h) => h.sign === sign).map((h) => h.step);

describe('styles written as rows of signs (ft_1_94)', () => {
  it('ft_1_94.AC1 every row fills whole bars, and bass and chords turn round together', () => {
    for (const name of FIGURE_NAMES) {
      const { chords, bass } = FIGURES[name];
      for (const bar of [...chords.split('|'), ...bass.split('|')]) expect(bar.length, name).toBe(stepsPerBar(FIGURES[name]));
      expect(chords, name).toMatch(/^[Xxulon.|]+$/);
      expect(bass, name).toMatch(/^[rtfs.|-]+$/);
      const [a, b] = [chords.split('|').length, bass.split('|').length];
      expect(Math.max(a, b) % Math.min(a, b), name).toBe(0);
    }
  });

  it('ft_1_94.AC1 the rumba is struck in three, three and two, the solea on 3, 6, 8, 10 and 12, the bossa on its two-bar pattern', () => {
    expect(strokes('rumba', 'X')).toEqual([0, 3, 6]);
    expect(strokes('solea', 'X').map((step) => step / 2 + 1)).toEqual([3, 6, 8, 10, 12]);
    expect(strokes('bossa', 'x')).toEqual([0, 3, 6, 10, 13]);
  });

  it('ft_1_94.AC2 every style plays its own chords as a track the schema takes, on its own chords\' notes', () => {
    for (const name of FIGURE_NAMES) {
      const track = styled(name);
      expect(backingTrackSchema.safeParse(track).error, name).toBeUndefined();
      expect(track, name).toMatchObject({ meter: FIGURES[name].meter, bpm: FIGURES[name].bpm, feel: name });
      expect(track.sections[0]!.from, name).toBe(`style-${name}`);
      const round = roundOf(track);
      for (const part of ['bass', 'chords'] as const) expect(round.notes.filter((n) => n.part === part).length, name).toBeGreaterThan(track.sections[0]!.bars.split('|').length / 2);
      for (const n of round.notes) expect(n.endMs, name).toBeLessThanOrEqual(round.bars * round.barMs + 1e-6);
    }
  });

  it('ft_1_94.AC2 a new chord begins on its root, and a chord that stays goes on to the fifth', () => {
    const bass = (bars: string) => backingChart({ ...styled('musette'), sections: [{ name: 'A', bars }] }).notes.filter((n) => n.track === 'bass').map((n) => n.midi % 12);
    // C minor's relative: the track is in A minor here
    expect(bass('i | i | i | V7')).toEqual([9, 4, 9, 4]);
    expect(bass('i | iv | V7 | i')).toEqual([9, 2, 4, 9]);
  });

  it('ft_1_94.AC2 every style is told from every other by its strokes', () => {
    const rows = FIGURE_NAMES.map((name) => `${FIGURES[name].meter.num}/${FIGURES[name].meter.den} ${FIGURES[name].chords} ${FIGURES[name].bass}`);
    expect(new Set(rows).size).toBe(rows.length);
  });

  it('ft_1_94.AC3 chords set by hand stay under a new style, in its meter', () => {
    const own: BackingTrack = { ...first, sections: [{ name: 'A', bars: 'I | IV V | ii V I IV' }] };
    const waltz = inStyle(own, 'musette', library);
    expect(waltz.meter).toEqual({ num: 3, den: 4 });
    expect(barsText(barsOf(waltz, 'A'))).toBe('I | IV V | ii V I | IV');
    const choro = inStyle(own, 'choro', library);
    expect(barsText(barsOf(choro, 'A'))).toBe('I | IV V | ii V | I IV');
    // the same meter leaves the bars as they were written
    expect(inStyle(own, 'rumba', library).sections).toEqual(own.sections);
    for (const t of [waltz, choro]) expect(playedBars(t).every((b) => b.chords.reduce((sum, c) => sum + c.beats, 0) === pulsesPerBar(t.meter))).toBe(true);
  });

  it('a style in a meter not its own falls back to bass and chord in turn', () => {
    const waltz = { ...first, meter: { num: 3, den: 4 }, sections: [{ name: 'A', bars: 'I | V' }] };
    expect(backingChart({ ...waltz, feel: 'rumba' }).notes).toEqual(backingChart({ ...waltz, feel: 'turns' }).notes);
  });

  it('a held bass note ends where its chord does', () => {
    const chart = backingChart({ ...styled('noir'), sections: [{ name: 'A', bars: 'i7 V7' }] });
    const [bass] = chart.notes.filter((n) => n.track === 'bass');
    expect(bass!.dur).toBe(2 * pulseTicks({ num: 4, den: 4 }));
    expect(bassHits(FIGURES.noir, 8)[0]!.length).toBe(8);
  });
});
