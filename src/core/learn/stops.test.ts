// Covers core_10.AC10: a stop is kept with the note that was waited for, in Wait mode and with the following clock.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { TempoMode } from '../judge/tempo';
import { DEFAULT_FOLLOW_RULES } from '../judge/timing';
import type { JudgeEvent, PlayMode } from '../judge/types';
import { WaitMode } from '../judge/wait';
import { Transport } from '../transport';
import { stopsInBar } from './stops';

// four bars of quarter notes going up and down
const midis = [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60, 62];
const chart = chartWith(midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })));

/** Key times: a quarter every `beatMs`, `extra[i]` ms more before note i. */
const times = (beatMs: number, extra: Readonly<Record<number, number>> = {}) => {
  let at = 1000;
  return midis.map((_, i) => (at += (i === 0 ? 0 : beatMs) + (extra[i] ?? 0)));
};
const on = (midi: number, timeMs: number) => ({ kind: 'on' as const, midi, velocity: 80, timeMs, source: 'test' });
/** Play in `mode`, with frames between the keys as the screen gives them; `wrongAt` slips a wrong key just before that note. */
function play(mode: PlayMode, at: readonly number[], wrongAt?: number): JudgeEvent[] {
  let now = at[0]!;
  return midis.flatMap((midi, i) => {
    const out: JudgeEvent[] = [];
    for (; now < at[i]!; now += 16) out.push(...(mode.advance?.(now) ?? []));
    if (i === wrongAt) out.push(...mode.handle(on(midi + 1, at[i]! - 20)));
    return [...out, ...mode.handle(on(midi, at[i]!)), ...mode.handle({ ...on(midi, at[i]! + 100), kind: 'off' })];
  });
}
const follow = () => new TempoMode(chart, new Transport(chart, { countInBars: 0 }), { start: 'firstNote', follow: DEFAULT_FOLLOW_RULES });
const all = (events: readonly JudgeEvent[]) => chart.bars.map((_, bar) => stopsInBar(chart, events, bar));
const beat = 60_000 / chart.tempoMap[0]!.bpm;

describe('stopsInBar (core_10.AC10)', () => {
  it.each([['Wait mode', () => new WaitMode(chart)], ['the following clock', follow]])('core_10.AC10 in %s a long wait is a stop at the note waited for, in that note\'s bar', (_, mode) => {
    // before the third note of bar 2 (from 1) and before the first note of bar 3
    expect(all(play(mode(), times(beat, { 6: 4 * beat, 8: 4 * beat })))).toEqual([[], [960], [0], []]);
  });

  it('core_10.AC10 measures against the student\'s own pace: a slow even play has no stop', () => {
    expect(all(play(new WaitMode(chart), times(beat * 4)))).toEqual([[], [], [], []]);
  });

  it('core_10.AC10 a wait with a wrong key in it is a slip, not a stop', () => {
    expect(all(play(new WaitMode(chart), times(beat, { 6: 4 * beat }), 6))).toEqual([[], [], [], []]);
  });

  it('core_10.AC10 the time away at Kiur\'s door, or over a minute, is no stop', () => {
    const mode = new WaitMode(chart);
    const at = times(beat, { 6: 9000 });
    const events = midis.flatMap((midi, i) => {
      if (i === 6) mode.resumed();
      return mode.handle(on(midi, at[i]!));
    });
    expect(all(events)).toEqual([[], [], [], []]);
    expect(all(play(new WaitMode(chart), times(beat, { 6: 70_000 })))).toEqual([[], [], [], []]);
  });

  it('core_10.AC10 a chord whose other hand is looked for is itself the stop, not the note after it', () => {
    const two = chartWith(midis.flatMap((midi, i) => [{ tick: i * 480, dur: 480, midi }, ...(i === 7 ? [{ tick: i * 480, dur: 480, midi: 48 }] : [])]));
    const mode = new WaitMode(two);
    const at = times(beat, { 8: 5 * beat });
    const events = midis.flatMap((midi, i) => [...mode.handle(on(midi, at[i]!)), ...(i === 7 ? mode.handle(on(48, at[i]! + 5 * beat)) : [])]);
    expect(two.bars.map((_, bar) => stopsInBar(two, events, bar))).toEqual([[], [1440], [], []]);
  });

  it('core_10.AC10 a note held under a fermata is no stop', () => {
    const held = { ...chart, notes: chart.notes.map((n, i) => (i === 5 ? { ...n, articulations: ['fermata' as const] } : n)) };
    const events = play(new WaitMode(held), times(beat, { 6: 4 * beat, 10: 4 * beat }));
    expect(held.bars.map((_, bar) => stopsInBar(held, events, bar))).toEqual([[], [], [960], []]);
  });

  it('core_10.AC10 says nothing before the play has a pace', () => {
    const events = play(new WaitMode(chart), times(beat, { 2: 4 * beat }));
    expect(stopsInBar(chart, events.slice(0, 3), 0)).toEqual([]);
  });

  it('core_10.AC10 finds exactly the planted stops in a beginner\'s uneven play, at any pace', () => {
    void fc.assert(fc.property(
      fc.integer({ min: 350, max: 2500 }), fc.array(fc.double({ min: 0.7, max: 1.4, noNaN: true }), { minLength: 16, maxLength: 16 }),
      fc.uniqueArray(fc.integer({ min: 4, max: 15 }), { maxLength: 4 }), fc.boolean(),
      (beatMs, wobble, stops, following) => {
        let at = 1000;
        const pressed = midis.map((_, i) => (at += i === 0 ? 0 : beatMs * wobble[i]! * (stops.includes(i) ? 7 : 1)));
        const found = all(play(following ? follow() : new WaitMode(chart), pressed)).flatMap((ticks, bar) => ticks.map((tick) => bar * 4 + tick / 480));
        expect(found).toEqual([...stops].sort((a, b) => a - b));
      },
    ));
  });
});
