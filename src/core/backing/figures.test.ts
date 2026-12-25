import progressionsJson from '../../../content/backing/progressions.json';
import { describe, expect, it } from 'vitest';
import { pulseTicks, pulsesPerBar } from '../chart/time';
import { chordInKey, numeralOf, parseNumeral } from './degree';
import { barsOf, inStyle, trackFrom } from './edit';
import { backingChart } from './feel';
import { FIGURES, FIGURE_NAMES, TAP_SOUNDS, bassHits, chordHits, stepsPerBar, type Figure, type FigureName } from './figures';
import { roundOf } from './round';
import { backingTrackSchema, barsText, loadProgressions, playedBars, type BackingTrack } from './track';

const library = loadProgressions(progressionsJson);
const first = trackFrom(library[0]!);
const styled = (name: FigureName) => inStyle(first, name, library)!;
/** The places of a bar's strokes, in steps, counted over the whole turn. */
const strokes = (name: FigureName, sign: string) => chordHits(FIGURES[name], FIGURES[name].chords.replaceAll('|', '').length).filter((h) => h.sign === sign).map((h) => h.step);

describe('styles written as rows of signs (ft_1_94)', () => {
  it('ft_1_94.AC1 every row fills whole bars, and bass and chords turn round together', () => {
    for (const name of FIGURE_NAMES) {
      const { chords, bass } = FIGURES[name];
      for (const bar of [...chords.split('|'), ...bass.split('|')]) expect(bar.length, name).toBe(stepsPerBar(FIGURES[name]));
      expect(chords, name).toMatch(/^[Xxulo.|]+$/);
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

  it('ft_1_94.AC2 every chord is heard while it lasts, struck and with its root the first bass note, wherever in the bar it enters', () => {
    const halves = { 2: 'I IV | V7 I', 3: 'I IV | V7 I | ii V7 | I V7', 4: 'I IV | V7 I | ii V7 | I V7' } as const;
    for (const name of FIGURE_NAMES) for (const track of [styled(name), { ...styled(name), mode: 'major' as const, sections: [{ name: 'A', bars: halves[pulsesPerBar(FIGURES[name].meter) as 2 | 3 | 4] }] }]) {
      const beat = pulseTicks(track.meter);
      const notes = backingChart(track).notes;
      let at = 0, before = '';
      for (const bar of playedBars(track)) for (const { chord, beats } of bar.chords) {
        const { tones } = chordInKey(track, chord);
        const [from, until] = [at, at + beats * beat];
        at = until;
        if (tones.join() === before) continue;
        before = tones.join();
        const inside = notes.filter((n) => n.tick >= from && n.tick < until);
        const where = `${name} ${numeralOf(chord)} at ${from}`;
        expect(inside.some((n) => n.track === 'chords'), where).toBe(true);
        expect(inside.filter((n) => n.track === 'bass').map((n) => n.midi % 12)[0], where).toBe(tones[0]);
      }
      // the guitar's strokes are found for every note
      expect(() => roundOf({ ...track, sound: 'guitar' }), name).not.toThrow();
    }
  });

  it('ft_1_94.AC2 the blues bass goes up from root to sixth in every key, under the chords', () => {
    for (let fifths = -7; fifths <= 7; fifths++) {
      const chart = backingChart({ ...styled('blues'), fifths, sections: [{ name: 'A', bars: 'I7' }] });
      const bass = chart.notes.filter((n) => n.track === 'bass').map((n) => n.midi);
      expect(bass.map((m) => m - bass[0]!), `${fifths}`).toEqual([0, 0, 4, 4, 7, 7, 9, 9]);
      expect(bass[0]! % 12).toBe(chordInKey({ fifths, mode: 'major' }, parseNumeral('I7')!).tones[0]);
      expect(Math.max(...bass)).toBeLessThan(50);
    }
  });

  it('ft_1_94.AC3 a style whose meter would make the track too long to keep is refused', () => {
    const long: BackingTrack = { ...first, sections: [{ name: 'A', bars: Array(40).fill('I IV V I').join(' | ') }] };
    for (const name of FIGURE_NAMES) {
      const made = inStyle(long, name, library);
      if (made) expect(backingTrackSchema.safeParse(made).success, name).toBe(true);
    }
    expect(inStyle(long, 'musette', library)).toBeNull();
    expect(inStyle(long, 'rumba', library)).not.toBeNull();
  });

  it('ft_1_94.AC2 every style is told from every other by its strokes', () => {
    const rows = FIGURE_NAMES.map((name) => `${FIGURES[name].meter.num}/${FIGURES[name].meter.den} ${FIGURES[name].chords} ${FIGURES[name].bass}`);
    expect(new Set(rows).size).toBe(rows.length);
  });

  it('ft_1_94.AC3 chords set by hand stay under a new style, in its meter', () => {
    const own: BackingTrack = { ...first, sections: [{ name: 'A', bars: 'I | IV V | ii V I IV' }] };
    const waltz = inStyle(own, 'musette', library)!;
    expect(waltz.meter).toEqual({ num: 3, den: 4 });
    expect(barsText(barsOf(waltz, 'A'))).toBe('I | IV V | ii V I | IV');
    const choro = inStyle(own, 'choro', library)!;
    expect(barsText(barsOf(choro, 'A'))).toBe('I | IV V | ii V | I IV');
    // the same meter leaves the bars as they were written
    expect(inStyle(own, 'rumba', library)!.sections).toEqual(own.sections);
    for (const t of [waltz, choro]) expect(playedBars(t).every((b) => b.chords.reduce((sum, c) => sum + c.beats, 0) === pulsesPerBar(t.meter))).toBe(true);
  });

  it('ft_1_94.AC5 the hands beat whole bars that turn round with the chords, inside the round, and only where the style has them', () => {
    for (const name of FIGURE_NAMES) {
      const { chords, taps = {} } = FIGURES[name] as Figure;
      for (const sound of TAP_SOUNDS) {
        const bars = taps[sound]?.split('|') ?? [];
        for (const bar of bars) expect(bar, `${name} ${sound}`).toMatch(new RegExp(`^[Xx.]{${stepsPerBar(FIGURES[name])}}$`));
        if (bars.length > 0) expect(chords.split('|').length % bars.length, `${name} ${sound}`).toBe(0);
      }
      const round = roundOf(styled(name));
      expect(round.taps !== undefined, name).toBe(Object.keys(taps).length > 0);
      for (const tap of round.taps ?? []) expect(tap.startMs, name).toBeLessThan(round.bars * round.barMs);
    }
    const waltz = { ...first, meter: { num: 3, den: 4 }, sections: [{ name: 'A', bars: 'I | V' }] };
    expect(roundOf({ ...waltz, feel: 'rumba' }).taps).toBeUndefined();
  });

  it('ft_1_94.AC5 the solea is clapped hard on 3, 6, 8, 10 and 12', () => {
    const { taps, barMs } = roundOf(styled('solea'));
    const loud = taps!.filter((t) => t.velocity > 78 && t.startMs < 4 * barMs).map((t) => Math.round(t.startMs / (barMs / 3) + 0.5) );
    expect([...new Set(loud)]).toEqual([3, 6, 8, 10, 12]);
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
