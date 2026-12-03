// Covers ft_1_49.AC4: the measures after a passage, from the judge's events alone.
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { TempoMode, type JudgeEvent, type NoteEvent } from '../judge';
import { Transport } from '../transport';
import { sightMeasures } from './measures';

/** Two bars of quarters in 4/4 at 60 BPM: a second a beat. C D E F | G F E D */
const abc = 'X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\nC D E F | G F E D |]\n';
const meta = JSON.stringify({ id: 't', title: 't', level: 1, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'test' } });
const chart = compilePiece({ abc, meta, abcFile: 'a', metaFile: 'm' }).chart!;
const MIDI = [60, 62, 64, 65, 67, 65, 64, 62];

const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
const off = (midi: number, timeMs: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs, source: 'test' });

/** Plays the passage on the strict clock: `keys[i]` is what is pressed for note i (null: nothing), at its time plus `late` ms. */
function play(keys: readonly ({ midi: number; late?: number; before?: number } | null)[]): JudgeEvent[] {
  const transport = new Transport(chart, { tempoPercent: 100 });
  const mode = new TempoMode(chart, transport, { gradeHold: false });
  mode.handle(on(0, 0));
  const at = (i: number) => transport.timeOfTick(chart.notes[i]!.tick)!;
  const events: JudgeEvent[] = [];
  keys.forEach((key, i) => {
    if (key === null) return;
    if (key.before !== undefined) events.push(...mode.handle(on(key.before, at(i) - 30)), ...mode.handle(off(key.before, at(i) - 20)));
    const t = at(i) + (key.late ?? 0);
    events.push(...mode.advance(t), ...mode.handle(on(key.midi, t)), ...mode.handle(off(key.midi, t + 400)));
  });
  events.push(...mode.advance(at(7) + 5000));
  return events;
}

describe('sightMeasures', () => {
  it('a clean run: every note right on time, every beat kept, nothing to recover from', () => {
    const m = sightMeasures(chart, play(MIDI.map((midi) => ({ midi }))));
    expect(m).toMatchObject({ notes: 8, rightOnTime: 8, beats: 8, beatsKept: 8, slips: 0, recovered: 0, wrongKeys: 0, shapeRead: 0 });
    expect(m.bars).toEqual([{ bar: 0, notes: 4, rightOnTime: 4 }, { bar: 1, notes: 4, rightOnTime: 4 }]);
  });

  it('a stop of two beats: the pulse loses those beats, and the note after the stop counts as recovered', () => {
    const keys = MIDI.map((midi) => ({ midi })) as ({ midi: number } | null)[];
    keys[2] = null;
    keys[3] = null;
    const m = sightMeasures(chart, play(keys));
    expect(m).toMatchObject({ notes: 8, rightOnTime: 6, beats: 8, beatsKept: 6, slips: 2, recovered: 1 });
    expect(m.bars[0]).toEqual({ bar: 0, notes: 4, rightOnTime: 2 });
  });

  it('a wrong note followed by a right one: the beat is kept, the slip recovered', () => {
    const keys = MIDI.map((midi) => ({ midi }));
    keys[1] = { midi: 63 }; // D# for D
    const m = sightMeasures(chart, play(keys));
    expect(m).toMatchObject({ rightOnTime: 7, beatsKept: 8, slips: 1, recovered: 1, wrongKeys: 1 });
  });

  it('a wrong key a step off in the right direction is the shape read; the wrong way is not', () => {
    const right = MIDI.map((midi) => ({ midi }));
    right[4] = { midi: 69 }; // F up to A where G was written: up, a step too far
    expect(sightMeasures(chart, play(right))).toMatchObject({ wrongKeys: 1, shapeRead: 1 });
    const wrong = MIDI.map((midi) => ({ midi }));
    wrong[4] = { midi: 64 }; // F down to E where G was written: the wrong direction
    expect(sightMeasures(chart, play(wrong))).toMatchObject({ wrongKeys: 1, shapeRead: 0 });
  });

  it('a late note is right but not on time', () => {
    const keys: { midi: number; late?: number }[] = MIDI.map((midi) => ({ midi }));
    keys[5] = { midi: 65, late: 260 };
    const m = sightMeasures(chart, play(keys));
    expect(m.rightOnTime).toBe(7);
    expect(m.beatsKept).toBe(8);
  });
});
