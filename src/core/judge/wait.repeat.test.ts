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

  it('ft_0_08.AC4 a fast repeated note written closer than a key sent twice still counts each time, in Wait and Tempo mode', () => {
    // a repeated-note study: D5 as sixteenth triplets (80 ticks, 69 ms at 144 bpm) over a left-hand quarter
    const fast = chartWith([...[0, 80, 160, 240, 320, 400].map((tick) => ({ tick, dur: 80, midi: 74 })), { tick: 0, dur: 480, midi: 50, track: 'lh' }, { tick: 480, dur: 480, midi: 72 }], { tempoMap: [{ tick: 0, bpm: 144 }] });
    const presses = [0, 69, 139, 208, 278, 347].map((at): [number, number] => [74, at]);
    const wait = new WaitMode(fast);
    const waited: JudgeEvent[] = [];
    for (const [midi, at] of [...presses, [50, 5] as [number, number], [72, 417] as [number, number]].sort((a, b) => a[1] - b[1])) {
      waited.push(...wait.handle({ kind: 'on', midi, velocity: 80, timeMs: at, source: 'test' }), ...wait.handle({ kind: 'off', midi, velocity: 0, timeMs: at + 40, source: 'test' }));
    }
    expect(waited.filter((e) => e.type === 'NoteJudged').map((e) => (e as NoteJudged).verdict)).toEqual(Array(8).fill('correct'));
    const transport = new Transport(fast, { countInBars: 0 });
    transport.start(0);
    const tempo = new TempoMode(fast, transport);
    const keys = [...presses, [50, 5] as [number, number], [72, 417] as [number, number]].flatMap(([midi, at]) => [{ kind: 'on' as const, midi, at }, { kind: 'off' as const, midi, at: at + 40 }]);
    for (const { kind, midi, at } of keys.sort((a, b) => a.at - b.at)) {
      tempo.advance(at);
      tempo.handle({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs: at, source: 'test' });
    }
    tempo.advance(5000);
    expect(tempo.getState().noteProgress).toEqual(Array(8).fill('correct'));
    // the left hand's key comes in late: the second D5 is played before the first step is done and is kept for the next step
    const late = new WaitMode(fast);
    const lateVerdicts: JudgeEvent[] = [];
    for (const [midi, at] of [[74, 0], [74, 69], [50, 100], [74, 139], [74, 208], [74, 278], [74, 347], [72, 417]] as [number, number][]) {
      lateVerdicts.push(...late.handle({ kind: 'on', midi, velocity: 80, timeMs: at, source: 'test' }), ...late.handle({ kind: 'off', midi, velocity: 0, timeMs: at + 30, source: 'test' }));
    }
    expect(lateVerdicts.filter((e) => e.type === 'NoteJudged').map((e) => (e as NoteJudged).verdict)).toEqual(Array(8).fill('correct'));
    // at 150% the Tempo clock's gaps are shorter still: 46 ms apart
    const quick = new Transport(fast, { countInBars: 0, tempoPercent: 150 });
    quick.start(0);
    const quicker = new TempoMode(fast, quick);
    const quickKeys = [...[0, 46, 93, 139, 185, 231].map((at): [number, number] => [74, at]), [50, 3] as [number, number], [72, 278] as [number, number]].flatMap(([midi, at]) => [{ kind: 'on' as const, midi, at }, { kind: 'off' as const, midi, at: at + 25 }]);
    for (const { kind, midi, at } of quickKeys.sort((a, b) => a.at - b.at)) {
      quicker.advance(at);
      quicker.handle({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs: at, source: 'test' });
    }
    quicker.advance(5000);
    expect(quicker.getState().noteProgress).toEqual(Array(8).fill('correct'));
    // a bounce a few ms after a press is still one press
    const bounced = new WaitMode(fast);
    bounced.handle({ kind: 'on', midi: 74, velocity: 80, timeMs: 0, source: 'test' });
    bounced.handle({ kind: 'on', midi: 50, velocity: 80, timeMs: 5, source: 'test' });
    expect(bounced.handle({ kind: 'on', midi: 74, velocity: 80, timeMs: 20, source: 'test' })).toEqual([]);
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
