import { describe, expect, it } from 'vitest';
import type { Chart, ChartNote } from '../chart';
import { pitchClass } from '../chart/pitch';
import { homeOf, leadIn, LEAD_IN, type Home } from './leadIn';

const piece = (fifths: number, mode: 'major' | 'minor', last: readonly number[], more: Chart['keyMap'] = []): Chart =>
  ({ keyMap: [{ tick: 0, fifths, mode }, ...more], notes: [{ midi: 38, tick: 0, dur: 480 }, ...last.map((midi) => ({ midi, tick: 480, dur: 480 }))] as ChartNote[] }) as unknown as Chart;

describe('the music leads into the key of the piece to come (ft_1_41.AC9)', () => {
  it('ft_1_41.AC9 hears where a piece is at home from its key and its last low note, and says nothing where they differ or the key changes', () => {
    expect(homeOf(piece(0, 'major', [48, 64]))).toEqual({ tonic: 0, mode: 'major' });
    expect(homeOf(piece(2, 'major', [62]))).toEqual({ tonic: 2, mode: 'major' });
    expect(homeOf(piece(-1, 'major', [53]))).toEqual({ tonic: 5, mode: 'major' });
    expect(homeOf(piece(1, 'minor', [52, 67]))).toEqual({ tonic: 4, mode: 'minor' });
    // called major, but its thirds are minor
    expect(homeOf(piece(0, 'major', [48, 63]))).toBeNull();
    // an old mode: D is home, no sharps or flats say so
    expect(homeOf(piece(0, 'major', [62]))).toBeNull();
    expect(homeOf(piece(0, 'major', [60], [{ tick: 480, fifths: 1, mode: 'major' }]))).toBeNull();
  });

  it('ft_1_41.AC9 the chord before home and home, in every key, each note a step from where it goes or staying', () => {
    for (let tonic = 0; tonic < 12; tonic++) for (const mode of ['major', 'minor'] as const) {
      const home: Home = { tonic, mode }, events = leadIn(home, 10), notes = events.filter((e) => e.kind === 'note'), hums = events.filter((e) => e.kind === 'hum');
      const on = (late: boolean) => notes.filter((n) => n.at >= 10 + LEAD_IN.home === late).map((n) => n.midi);
      expect(hums.map((h) => pitchClass(h.midi - tonic))).toEqual([7, 0]);
      expect(on(false).map((m) => pitchClass(m - tonic))).toEqual([7, 11, 2, 5]);
      expect(on(true).map((m) => pitchClass(m - tonic))).toEqual([7, 0, mode === 'major' ? 4 : 3, 0]);
      // under the piano's top and over the lowest sample there is, the hum where the tunes hum
      expect(Math.min(...notes.map((n) => n.midi))).toBeGreaterThanOrEqual(48);
      expect(Math.max(...notes.map((n) => n.midi))).toBeLessThanOrEqual(77);
      for (const { midi } of hums) expect(midi >= 36 && midi <= 49).toBe(true);
      // over within three and a half seconds
      expect(Math.max(...hums.map((h) => h.at + h.length))).toBeLessThanOrEqual(13.5);
    }
  });
});
