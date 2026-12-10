// Covers core_22.AC16.
import { describe, expect, it } from 'vitest';
import type { JudgeEvent } from '../judge/types';
import { compilePiece } from '../piece/compile';
import { PieceLadderTally, RHYTHM_RULES } from './ladderTally';

const chartOf = (abc: string) => {
  const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
};

const hints = { noteNames: false, fingers: false };
const right = (stepIndex: number, midi: number, timeMs: number, firstTry = true, noteNames = false): JudgeEvent => ({
  type: 'NoteJudged', v: 2, timeMs, verdict: 'correct', midi, noteIndex: stepIndex, stepIndex, bar: 0, firstTry, intervalErrorMs: 0, hints: { ...hints, noteNames },
});
const wrong = (stepIndex: number, midi: number, expectedMidi: number, timeMs: number): JudgeEvent => ({
  type: 'NoteJudged', v: 2, timeMs, verdict: 'wrong', midi, expectedMidi, reason: 'wrong-letter', direction: 'higher', stepIndex, bar: 0, hints,
});

// C4 D4 E4(half) | rest G4 C4(half): a quarter is 1000 ms at 60
const piece = 'C D E2 | z G C2 |';
const C4 = 60, D4 = 62, E4 = 64, G4 = 67;
const play = (times: number[], extra: (tally: PieceLadderTally) => void = () => {}) => {
  const tally = new PieceLadderTally(chartOf(piece));
  [C4, D4, E4, G4, C4].forEach((midi, k) => {
    if (k === 3) extra(tally);
    tally.judged(right(k, midi, times[k]!));
  });
  return tally.take();
};
const sorted = (answers: { item: string; firstTry: boolean }[]) => answers.map((a) => `${a.item} ${a.firstTry ? '✓' : '✗'}`).sort();

describe('the note values and steps a played piece answers (core_22.AC16)', () => {
  it('core_22.AC16 a step is asked where a note lands after a single note; a value by the gap it fills, a rest by the gap it ends', () => {
    expect(sorted(play([0, 1000, 2000, 5000, 6000]))).toEqual([
      'rest:quarter ✓', 'step:1 ✓', 'step:1 ✓', 'step:2 ✓', 'step:4 ✓', 'value:quarter ✓', 'value:quarter ✓', 'value:quarter ✓',
    ]);
  });

  it('core_22.AC16 a gap off the run\'s own pace is a wrong value; a slow but even student is measured against their own beat', () => {
    const slowEven = play([0, 2000, 4000, 10000, 12000]);
    expect(slowEven.every((a) => a.firstTry)).toBe(true);
    const late = play([0, 1000, 2000, 5000, 6000 + 1000 * (1 + RHYTHM_RULES.tolerance)]);
    expect(sorted(late).filter((a) => a.startsWith('value'))).toEqual(['value:quarter ✓', 'value:quarter ✓', 'value:quarter ✗']);
  });

  it('core_22.AC16 a wrong key misses the step that lands there, and the gaps around it are no rhythm answer', () => {
    const answers = play([0, 1000, 2000, 5000, 6000], (tally) => tally.judged(wrong(3, 65, G4, 4900)));
    // the gaps into and out of the wrong step leave two clean gaps, too few to judge the run's rhythm
    expect(sorted(answers)).toEqual(['step:1 ✓', 'step:1 ✓', 'step:2 ✗', 'step:4 ✓']);
  });

  it('core_22.AC16 too few gaps judge no rhythm; a step read off its shown name is not kept; each pass is asked again', () => {
    const tally = new PieceLadderTally(chartOf(piece));
    tally.judged(right(0, C4, 0));
    tally.judged(right(1, D4, 1000, true, true));
    tally.judged(right(2, E4, 2000));
    expect(sorted(tally.take())).toEqual(['step:1 ✓']);
    tally.judged(right(0, C4, 9000));
    tally.judged(right(1, D4, 10000));
    tally.judged(right(0, C4, 20000));
    tally.judged(right(1, D4, 21000));
    expect(sorted(tally.take())).toEqual(['step:1 ✓', 'step:1 ✓']);
  });
});
