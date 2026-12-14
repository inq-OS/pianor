// Covers ft_1_60.AC3 (the time from a note awaited to its right key is kept per note, in Wait mode).
import { describe, expect, it } from 'vitest';
import { JUDGE_EVENT_VERSION, type JudgeEvent } from '../judge/types';
import { PieceReachTally, reachItem } from './reachRecord';

const hints = { noteNames: false, fingers: false };
const right = (stepIndex: number, midi: number, firstTry = true, names = false): JudgeEvent => ({
  v: JUDGE_EVENT_VERSION, type: 'NoteJudged', verdict: 'correct', midi, noteIndex: stepIndex, stepIndex, bar: 0, firstTry, intervalErrorMs: null, hints: { ...hints, noteNames: names }, timeMs: 0,
} as JudgeEvent);
const wrong = (stepIndex: number, expectedMidi: number): JudgeEvent => ({
  v: JUDGE_EVENT_VERSION, type: 'NoteJudged', verdict: 'wrong', midi: expectedMidi + 1, expectedMidi, reason: 'neighbour-key', direction: 'higher', stepIndex, bar: 0, hints, timeMs: 0,
} as JudgeEvent);

describe('time to the right key (ft_1_60 rule 3)', () => {
  it('ft_1_60.AC3 a note played right at once keeps its time from being awaited', () => {
    const tally = new PieceReachTally();
    tally.awaited(0, [60], 1000);
    tally.judged(right(0, 60), 3400);
    expect(tally.take()).toEqual([{ item: reachItem(60), firstTry: true, latencyMs: 2400 }]);
    expect(tally.take()).toEqual([]);
  });

  it('ft_1_60.AC3 a note after a wrong key is a miss with no time', () => {
    const tally = new PieceReachTally();
    tally.awaited(0, [62], 0);
    tally.judged(wrong(0, 62), 500);
    tally.judged(right(0, 62, false), 900);
    expect(tally.take()).toEqual([{ item: reachItem(62), firstTry: false }]);
  });

  it('a chord, a note shown with its name, and a note never told as awaited are not kept', () => {
    const tally = new PieceReachTally();
    tally.awaited(0, [60, 64], 0);
    tally.judged(right(0, 60), 100);
    tally.awaited(1, [65], 200);
    tally.judged(right(1, 65, true, true), 400);
    tally.judged(right(2, 67), 600);
    expect(tally.take()).toEqual([]);
  });

  it('the same step awaited again keeps its first time', () => {
    const tally = new PieceReachTally();
    tally.awaited(0, [60], 1000);
    tally.awaited(0, [60], 2000);
    tally.judged(right(0, 60), 2500);
    expect(tally.take()).toEqual([{ item: reachItem(60), firstTry: true, latencyMs: 1500 }]);
  });

  it('reachItem names the kind reach, apart from the note trainer\'s notes', () => {
    expect(reachItem(60)).toBe('reach:60');
  });
});
