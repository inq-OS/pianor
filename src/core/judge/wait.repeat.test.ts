// Covers ft_0_08.AC4: a repeated note played before the other hand's key of its step came in, a key sent twice, and a
// key written for both hands at once.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { JudgeEvent, NoteJudged } from './types';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { DOUBLE_PRESS_MS, WaitMode } from './wait';

// RH: B4 B4 G4(8th) G4(8th) F4; LH: C3 half, E3 quarter under the first eighth
const chart = chartWith([
  { tick: 0, dur: 480, midi: 71 }, { tick: 480, dur: 480, midi: 71 }, { tick: 960, dur: 240, midi: 67 }, { tick: 1200, dur: 240, midi: 67 }, { tick: 1440, dur: 480, midi: 65 },
  { tick: 0, dur: 960, midi: 48, track: 'lh' }, { tick: 960, dur: 480, midi: 52, track: 'lh' },
]);

function play(keys: readonly [number, number][]): NoteJudged[] {
  const judge = new WaitMode(chart);
  const events: JudgeEvent[] = [];
  for (const [midi, at] of keys) {
    events.push(...judge.handle({ kind: 'on', midi, velocity: 80, timeMs: at, source: 'test' }));
    events.push(...judge.handle({ kind: 'off', midi, velocity: 0, timeMs: at + 60, source: 'test' }));
  }
  return events.filter((e): e is NoteJudged => e.type === 'NoteJudged');
}

describe('Wait mode: a repeated note before the other hand', () => {
  it('ft_0_08.AC4 both eighths count when the left hand\'s key comes in after the second', () => {
    const verdicts = play([[71, 0], [48, 10], [71, 500], [67, 1000], [67, 1200], [52, 1250], [65, 1500]]);
    expect(verdicts.map((v) => `${v.midi}:${v.verdict}`)).toEqual(['71:correct', '48:correct', '71:correct', '67:correct', '52:correct', '67:correct', '65:correct']);
    // the second eighth is judged at the time it was pressed, not when the left hand came in
    expect(verdicts[5]!.timeMs).toBe(1200);
  });

  it('ft_0_08.AC4 a key sent twice within a moment is still one press', () => {
    const verdicts = play([[71, 0], [48, 10], [71, 500], [67, 1000], [67, 1000 + DOUBLE_PRESS_MS - 1], [52, 1100], [67, 1300], [65, 1500]]);
    expect(verdicts.every((v) => v.verdict === 'correct')).toBe(true);
    expect(verdicts.map((v) => v.midi)).toEqual([71, 48, 71, 67, 52, 67, 65]);
  });

  it('ft_0_08.AC4 a repeat is kept only for a next step that has its key', () => {
    // B4 pressed again while C3 is awaited: the next step is B4 too, so it is kept; a repeat of C3 is never kept
    const kept = play([[71, 0], [71, 300], [48, 350], [67, 1000], [52, 1010], [67, 1200], [65, 1500]]);
    expect(kept.map((v) => v.verdict)).toEqual(Array(7).fill('correct'));
    const notKept = play([[48, 0], [48, 300], [71, 350], [71, 500], [67, 1000], [52, 1010], [67, 1200], [65, 1500]]);
    expect(notKept.map((v) => v.verdict)).toEqual(Array(7).fill('correct'));
  });
});

describe('one key, one press', () => {
  it('ft_0_08.AC4 a key sent twice within a moment is one press, also when the next note is another key', () => {
    // B4 bounced: before, the second press was judged a wrong key for B4's next step
    const verdicts = play([[71, 0], [48, 10], [71, 20], [71, 500], [67, 1000], [52, 1010], [67, 1200], [65, 1500]]);
    expect(verdicts.map((v) => v.verdict)).toEqual(Array(7).fill('correct'));
  });

  it('ft_0_08.AC4 a key written for both hands at once needs one press, in Wait and Tempo mode', () => {
    const unison = chartWith([{ tick: 0, dur: 480, midi: 65 }, { tick: 0, dur: 480, midi: 65, track: 'lh' }, { tick: 480, dur: 480, midi: 67 }]);
    const wait = new WaitMode(unison);
    const waited = [...wait.handle({ kind: 'on', midi: 65, velocity: 80, timeMs: 0, source: 'test' }), ...wait.handle({ kind: 'on', midi: 67, velocity: 80, timeMs: 500, source: 'test' })];
    expect(waited.some((e) => e.type === 'PieceCompleted')).toBe(true);
    expect(wait.getState().done).toBe(true);
    const transport = new Transport(unison, { tempoPercent: 100, countInBars: 0 });
    transport.start(0);
    const tempo = new TempoMode(unison, transport, { gradeHold: false });
    const timed = [...tempo.handle({ kind: 'on', midi: 65, velocity: 80, timeMs: 0, source: 'test' }), ...tempo.handle({ kind: 'on', midi: 67, velocity: 80, timeMs: transport.timeOfTick(480)!, source: 'test' }), ...tempo.advance(1e9)];
    expect(timed.filter((e) => e.type === 'NoteMissed')).toEqual([]);
    expect(timed.some((e) => e.type === 'PieceCompleted')).toBe(true);
  });
});
