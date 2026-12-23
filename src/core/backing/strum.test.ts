import { describe, expect, it } from 'vitest';
import progressionsJson from '../../../content/backing/progressions.json';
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

  it('ft_1_81.AC5 keeps every note inside the round, in every way of playing, slow and fast', () => {
    for (const feel of FEELS) for (const bpm of [40, 240]) {
      const round = roundOf({ ...swing, feel, bpm });
      for (const n of round.notes) {
        expect(n.startMs).toBeGreaterThanOrEqual(0);
        expect(n.endMs).toBeGreaterThan(n.startMs);
        expect(n.endMs).toBeLessThanOrEqual(round.bars * round.barMs + 1e-6);
        expect(Number.isInteger(n.velocity) && n.velocity >= 1 && n.velocity <= 127).toBe(true);
      }
    }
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
