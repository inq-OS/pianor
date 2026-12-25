import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { pitchClass } from '../chart/pitch';
import { chartSchema } from '../chart/schema';
import { PPQ, pickupTicks, ticksPerBar } from '../chart/time';
import { compilePiece } from '../piece/compile';
import { chordInKey, parseNumeral } from './degree';
import { toKey } from './edit';
import { roundOf } from './round';
import { FEELS, backingTrackSchema, playedBars } from './track';
import { backingChart } from './feel';
import { SURE_FROM, openSong, shapeOf, songBacking } from './songBacking';

const bars = (abc: string, options: Parameters<typeof chartFromAbc>[1] = {}, extra = {}) => songBacking({ ...chartFromAbc(abc, options), ...extra })!;

describe('a song\'s chords (ft_1_81 rule 7)', () => {
  it('ft_1_81.AC7 reads the chords both hands spell, and is surer of them than of a tune alone', () => {
    const { track, sure } = bars('V:RH\nc e g e | c f a f | B d g d | c4 |]\nV:LH\nC4 | F,4 | G,4 | C4 |]');
    expect(track.sections).toEqual([{ name: 'A', bars: 'I | IV | V | I' }]);
    expect(track).toMatchObject({ fifths: 0, mode: 'major', bpm: 80, feel: 'turns', swing: false, form: ['A'] });
    expect(sure['A']!.flat().every((s) => s >= SURE_FROM)).toBe(true);
  });

  it('ft_1_81.AC7 finds chords for a tune alone, home at both ends, each with how sure it is', () => {
    const { track, sure } = bars('C E G E | F A F A | G B d B | c4 |]');
    expect(track.sections[0]!.bars).toBe('I | IV | V | I');
    for (const s of sure['A']!.flat()) {
      expect(s).toBeGreaterThan(0);
      expect(s).toBeLessThanOrEqual(1);
    }
  });

  it('ft_1_81.AC7 a tune in D Dorian is backed from its own home note, D, and not from A', () => {
    const { track } = bars('V:RH\nd f a f | g b d\' b | d f a f | d4 |]\nV:LH\nD4 | G,4 | D4 | D4 |]', {}, { keyMap: [{ tick: 0, fifths: 0, mode: 'minor', colour: 'dorian' }] });
    expect(track).toMatchObject({ fifths: -1, mode: 'minor' });
    expect(track.sections[0]!.bars).toBe('i | IV | i | i');
  });

  it('ft_1_81.AC12 takes the chords a person wrote over the ones it reads, all sure, from the first whole bar', () => {
    const { track, sure } = bars('G | C E G E | F A F A | G B d B | c3 |]', {}, { chords: 'C Am | Dm7 | G7 | C' });
    expect(track.sections[0]!.bars).toBe('I vi | ii7 | V7 | I');
    expect(sure['A']).toEqual([[1, 1], [1], [1], [1]]);
    // text that does not fit the song: read as if nobody had written any
    expect(bars('C E G E | c4 |]', {}, { chords: 'C' }).track.sections[0]!.bars).toBe('I | I');
  });

  it('ft_1_81.AC12 a song kept with the chords the game read takes the written ones and stays in the player\'s key and tempo', () => {
    const before = chartFromAbc('C E G E | F A F A | G B d B | c4 |]');
    const chart = { ...before, phrases: [0, 2].map((startBar, i) => ({ name: String(i), startBar, endBar: startBar + 1 })), chords: 'C | Dm7 | C | Dm7' };
    const read = songBacking({ ...chart, chords: undefined })!.track;
    const opened = openSong(chart, { ...read, fifths: 2, bpm: 60, sound: 'piano' })!;
    expect(opened.track).toMatchObject({ fifths: 2, bpm: 60, sound: 'piano', form: ['A', 'A'], sections: [{ name: 'A', bars: 'I | ii7' }] });
    expect(opened.read).toBe(opened.own);
    // the other mode is the player's choice too: the written chords follow into it
    const minor = openSong(chart, toKey(read, { fifths: 0, mode: 'minor' }))!.track;
    expect(minor).toMatchObject({ mode: 'minor', sections: [{ name: 'A', bars: 'i | iiø7' }] });
    // a chord the player set: the track stays theirs, with the tune and the doubts of the reading it came from
    const theirs = { ...read, sections: read.sections.map((s, i) => (i === 0 ? { ...s, bars: s.bars.replace('IV', 'ii') } : s)) };
    const kept = openSong(chart, theirs)!;
    expect(kept.track).toEqual(theirs);
    expect(shapeOf(kept.read.track)).toBe(shapeOf(theirs));
    expect(kept.own.track.form).toEqual(['A', 'A']);
    expect(openSong(chart, null)!.track).toEqual(opened.own.track);
  });

  it('ft_1_81.AC7 makes a song\'s phrases its sections, equal ones one letter', () => {
    const phrase = 'C E G E | G B d B', other = 'F A c A | c4';
    const chart = chartFromAbc(`${phrase} | ${other} | ${phrase} |]`);
    const { track } = songBacking({ ...chart, phrases: [0, 2, 4].map((startBar, i) => ({ name: String(i), startBar, endBar: startBar + 1 })) })!;
    expect(track.form).toEqual(['A', 'B', 'A']);
  });

  it('ft_1_81.AC7 puts a pick-up at the round\'s end, before the bar it leads to', () => {
    const { track, tune } = bars('G | c2 e2 | g3 |]');
    expect(track.sections[0]!.bars.split('|')).toHaveLength(2);
    expect(tune.map((n) => [n.tick, n.midi]).sort((a, b) => a[0]! - b[0]!)).toEqual([[0, 72], [960, 76], [1920, 79], [1920 + 1440, 67]]);
  });

  it('a swing song starts as swing guitars, and has no backing when its meter changes', () => {
    const chart = chartFromAbc('C E G E | C4 |]');
    expect(songBacking({ ...chart, swing: true })!.track).toMatchObject({ feel: 'pompe', swing: true });
    expect(songBacking({ ...chart, meterMap: [...chart.meterMap, { tick: 1920, num: 3, den: 4 }] })).toBeNull();
  });

  it('gives a track the schema takes and a chart that plays, in 3/4, 6/8 and 2/2 too', () => {
    for (const [meter, abc] of [['3/4', 'C E G | c3 |]'], ['6/8', 'C E G | c3 |]'], ['2/2', 'C E G E | c4 |]']] as const) {
      const read = bars(abc, { meter });
      expect(backingTrackSchema.safeParse(read.track).success).toBe(true);
      expect(chartSchema.safeParse(backingChart(read.track)).success).toBe(true);
    }
  });

  it('a tempo no track may have is brought into the bounds, so the kept track loads again', () => {
    const chart = chartFromAbc('C E G E | C4 |]');
    expect(backingTrackSchema.safeParse(songBacking({ ...chart, tempoMap: [{ tick: 0, bpm: 12 }] })!.track).success).toBe(true);
  });

  it('ft_1_81.AC7 every shipped piece in one meter has a track the schema takes, that plays in every way', () => {
    const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
    const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
    for (const [path, abc] of Object.entries(abcs)) {
      const chart = compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart!;
      const read = songBacking(chart);
      expect(read !== null, path).toBe(chart.meterMap.length === 1);
      if (!read) continue;
      expect(backingTrackSchema.safeParse(read.track).success, path).toBe(true);
      for (const feel of FEELS) expect(roundOf({ ...read.track, feel }, { key: read.track, notes: read.tune }).notes.length, path).toBeGreaterThan(0);
    }
  });

  it('ft_1_81.AC12 no written chord leaves the tune outside it for half a bar where the key\'s I, IV or V7 would hold more of it, unless the left hand plays that chord', () => {
    const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
    const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
    let written = 0;
    for (const [path, abc] of Object.entries(abcs)) {
      const chart = compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart!;
      if (!chart.chords) continue;
      written++;
      const { track, tune } = songBacking(chart)!;
      const full = ticksPerBar(track.meter, PPQ);
      const pickup = pickupTicks(chart.bars, chart.meterMap);
      const left = chart.notes.filter((n) => n.track === 'lh');
      playedBars(track).forEach(({ chords }, bar) => {
        const beat = full / chords.reduce((sum, c) => sum + c.beats, 0);
        let from = bar * full;
        for (const { chord, beats } of chords) {
          const to = from + beats * beat;
          const inside = (c: typeof chord) => tune.reduce((sum, n) => sum + (chordInKey(track, c).tones.includes(pitchClass(n.midi)) ? Math.max(0, Math.min(to, n.end) - Math.max(from, n.tick)) : 0), 0);
          const all = tune.reduce((sum, n) => sum + Math.max(0, Math.min(to, n.end) - Math.max(from, n.tick)), 0);
          const plain = (track.mode === 'major' ? ['I', 'IV', 'V7'] : ['i', 'iv', 'V7']).map((n) => inside(parseNumeral(n)!));
          // a jazz tune rests on the notes above the chord, the ninth or the sixth; there the arrangement's own left hand tells the chord
          const under = left.filter((n) => n.tick - pickup < to && n.tick + n.dur - pickup > from).map((n) => pitchClass(n.midi));
          const { tones } = chordInKey(track, chord);
          const played = (under.length > 1 || under[0] === tones[0]) && under.every((pc) => tones.includes(pc));
          if (!played && inside(chord) < all / 2) expect(Math.max(...plain), `${path} bar ${bar + 1}`).toBeLessThanOrEqual(inside(chord));
          from = to;
        }
      });
    }
    expect(written).toBeGreaterThanOrEqual(28);
  });
});
