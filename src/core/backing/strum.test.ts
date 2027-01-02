import { describe, expect, it } from 'vitest';
import progressionsJson from '../../../content/backing/progressions.json';
import { METERS, PIECE_BPM, pulsesPerBar } from '../chart/time';
import { trackFrom } from './edit';
import { roundOf, type RoundNote } from './round';
import { strum, type Stroke } from './strum';
import { FEELS, loadProgressions, type BackingTrack } from './track';

const swing: BackingTrack = { ...trackFrom(loadProgressions(progressionsJson).find((p) => p.id === 'minor-swing')!), feel: 'pompe', swing: true, bpm: 160, sound: 'guitar' };
const chordsOf = (track: BackingTrack) => roundOf(track).notes.filter((n) => n.part === 'chords');
const written = (at: number): RoundNote[] => [52, 55, 60].map((midi) => ({ part: 'chords', midi, velocity: 72, startMs: at, endMs: at + 300 }));

describe('the guitar\'s hand (ft_1_81 rule 5)', () => {
  it('ft_1_81.AC13 crosses the strings one after another, from the lowest down and from the highest up', () => {
    const order = (stroke: Stroke) => strum(written(0), () => stroke, 400, 's').sort((a, b) => a.startMs - b.startMs);
    expect(order('down').map((n) => n.midi)).toEqual([52, 55, 60]);
    expect(order('up').map((n) => n.midi)).toEqual([60, 55, 52]);
    const starts = order('down').map((n) => n.startMs);
    for (const gap of [starts[1]! - starts[0]!, starts[2]! - starts[1]!]) {
      expect(gap).toBeGreaterThan(5);
      expect(gap).toBeLessThan(20);
    }
  });

  it('ft_1_81.AC13 stops the pump\'s second and fourth beat sooner than its first and third, all strings at once', () => {
    const [down, back] = (['down', 'back'] as const).map((stroke) => strum(written(0), () => stroke, 400, 's').map((n) => n.endMs));
    expect(new Set(down).size).toBe(1);
    expect(down![0]).toBeGreaterThan(back![0]! + 40);
    // a quick tempo: lifted before the next stroke
    expect(Math.max(...strum(written(0), () => 'down', 150, 's').map((n) => n.endMs))).toBeLessThan(150);
  });

  it('ft_1_81.AC13 plays no two strokes alike, and a round the same each time it is made', () => {
    const strokes = strum([...written(0), ...written(400), ...written(800)], () => 'down', 1200, 's');
    const shape = (from: number) => strokes.filter((n) => n.startMs >= from && n.startMs < from + 200).map((n) => [n.startMs - from, n.velocity]);
    expect(shape(0)).not.toEqual(shape(400));
    expect(shape(400)).not.toEqual(shape(800));
    expect(chordsOf(swing)).toEqual(chordsOf(swing));
  });

  it('ft_1_81.AC5 keeps every note inside the round, in every way of playing, in every meter, at every tempo, each string with time to sound', () => {
    for (const meter of METERS) for (const feel of FEELS) for (const bpm of [PIECE_BPM.min, 90, 240, PIECE_BPM.max]) {
      // a chord on every beat: the least time a stroke gets
      const beats = pulsesPerBar(meter);
      const bars = Array.from({ length: beats }, (_, i) => (i % 2 ? 'V7:1' : 'iiø7:1')).join(' ');
      const round = roundOf({ ...swing, meter, feel, bpm, swing: false, sections: [{ name: 'A', bars }], form: ['A'] });
      const strokes = round.notes.filter((n) => n.part === 'chords');
      // the ways with a bass on the beat have no room left for a chord there
      if (feel === 'held' || feel === 'broken') expect(strokes.length).toBeGreaterThan(0);
      for (const n of strokes) expect(n.endMs - n.startMs).toBeGreaterThan(bpm > 240 || (bpm === 240 && meter.den === 16) ? 19 : 25);
      for (const n of round.notes) {
        expect(n.startMs).toBeGreaterThanOrEqual(0);
        expect(n.endMs).toBeGreaterThan(n.startMs);
        expect(n.endMs).toBeLessThanOrEqual(round.bars * round.barMs + 1e-6);
        expect(Number.isInteger(n.velocity) && n.velocity >= 1 && n.velocity <= 127).toBe(true);
      }
    }
  });

  it('the pump in three-time beats is a bass and two short chords, not a row of light up-strokes', () => {
    const track: BackingTrack = { ...swing, meter: { num: 6, den: 8 }, swing: false, bpm: 90, sections: [{ name: 'A', bars: 'I' }], form: ['A'] };
    const first = chordsOf(track).slice(0, 3);
    expect(first.map((n) => n.midi)).toEqual([...first].map((n) => n.midi).sort((a, b) => a - b));
    expect(first.every((n) => n.velocity > 50)).toBe(true);
  });

  it('a piano\'s keys go down together', () => {
    const notes = chordsOf({ ...swing, sound: 'piano' });
    expect(notes.filter((n) => n.startMs === notes[0]!.startMs)).toHaveLength(3);
  });

  it('a string plucked rings on until it is plucked again or the chord changes', () => {
    const track = { ...trackFrom(loadProgressions(progressionsJson).find((p) => p.id === 'round-of-four')!), feel: 'broken' as const, sound: 'piano' as const };
    const round = roundOf(track);
    const first = round.notes.filter((n) => n.part === 'chords' && n.startMs < round.barMs - 1);
    const lowest = first.filter((n) => n.midi === first[0]!.midi);
    expect(lowest[0]!.endMs).toBeCloseTo(lowest[1]!.startMs);
    expect(Math.max(...first.map((n) => n.endMs))).toBeCloseTo(round.barMs);
  });
});
