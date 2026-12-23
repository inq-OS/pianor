import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { chartSchema } from '../chart/schema';
import { compilePiece } from '../piece/compile';
import { roundOf } from './round';
import { FEELS, backingTrackSchema } from './track';
import { backingChart } from './feel';
import { SURE_FROM, songBacking } from './songBacking';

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
});
