// Covers core_22.AC16 and AC25.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import type { JudgeEvent } from '../judge/types';
import { compilePiece } from '../piece/compile';
import { PieceLadderTally } from './ladderTally';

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
type Answers = readonly { item: string; firstTry: boolean }[];
const marked = (answers: Answers) => answers.map((a) => `${a.item} ${a.firstTry ? '✓' : '✗'}`).sort();
/** The values and steps answered, without what the hands do (AC25). */
const sorted = (answers: Answers) => marked(answers.filter((a) => !a.item.startsWith('hands:')));
const hands = (answers: Answers) => marked(answers.filter((a) => a.item.startsWith('hands:')));

describe('the note values and steps a played piece answers (core_22.AC16)', () => {
  it('core_22.AC16 a step is asked where a note lands after a single note; a value by the gap it fills, a rest by the gap it ends', () => {
    expect(sorted(play([0, 1000, 2000, 5000, 6000]))).toEqual([
      'rest:quarter ✓', 'step:1 ✓', 'step:1 ✓', 'step:2 ✓', 'step:4 ✓', 'value:quarter ✓', 'value:quarter ✓', 'value:quarter ✓',
    ]);
  });

  it('core_22.AC16 a gap that sounds like another value is a wrong value; a slow but even student is measured against their own beat', () => {
    const slowEven = play([0, 2000, 4000, 10000, 12000]);
    expect(slowEven.every((a) => a.firstTry)).toBe(true);
    // the last quarter held as long as a half
    const late = play([0, 1000, 2000, 5000, 7000]);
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

  it('core_22.AC23 a pick-up stands at the end of its bar: a dotted pair after it is still read as a pair', () => {
    const chart = chartOf('G | C3/2 D/ E2 | C3/2 D/ E |');
    const played = (long: number) => {
      const tally = new PieceLadderTally(chart);
      const beats = [1, long, 2 - long, 2, long, 2 - long];
      const midis = [G4, C4, D4, E4, C4, D4, E4];
      midis.forEach((midi, k) => tally.judged(right(k, midi, 1000 * beats.slice(0, k).reduce((a, b) => a + b, 0))));
      return sorted(tally.take()).filter((a) => a.startsWith('value:dotted'));
    };
    expect(played(1.4)).toEqual(['value:dottedQuarter ✓', 'value:dottedQuarter ✓']);
    expect(played(1)).toEqual(['value:dottedQuarter ✗', 'value:dottedQuarter ✗']);
  });
});

describe('what the hands do in a played piece (core_22.AC25)', () => {
  // C4 to F4 over a held C3: four steps, the left hand's key pressed with the first
  const held = () => new PieceLadderTally(chartFromAbc('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC D E F |\nV:LH\nC,4 |'));
  const F4 = 65;

  it('core_22.AC25 is asked once at each step whose notes hold it, right when the step had no wrong key', () => {
    const tally = held();
    [C4, D4, E4, F4].forEach((midi, k) => {
      if (k === 2) tally.judged(wrong(k, 67, midi, 1900));
      tally.judged(right(k, midi, 1000 * k));
    });
    expect(hands(tally.take())).toEqual([
      'hands:left-hand ✓', 'hands:over-held ✓', 'hands:over-held ✓', 'hands:over-held ✗', 'hands:parallel ✓', 'hands:right-hand ✓', 'hands:right-hand ✓', 'hands:right-hand ✓', 'hands:right-hand ✗',
    ]);
  });

  it('core_22.AC25 a step played with its note names shown is not kept, and two notes at once are one answer', () => {
    const tally = held();
    tally.judged(right(0, C4, 0));
    tally.judged(right(1, D4, 1000, true, true));
    expect(hands(tally.take())).toEqual(['hands:left-hand ✓', 'hands:parallel ✓', 'hands:right-hand ✓']);
    const chord = new PieceLadderTally(chartFromAbc('[CE]4 |'));
    chord.judged(right(0, C4, 0));
    chord.judged(right(0, E4, 0));
    expect(hands(chord.take())).toEqual(['hands:right-hand ✓', 'hands:two-at-once ✓']);
  });
});

describe('a bar known by heart (ft_1_51 rule 1)', () => {
  it('ft_1_51.AC12 answers what the hands do and nothing that is read: no step, no note value', () => {
    const answers = (read: boolean) => {
      const tally = new PieceLadderTally(chartOf(piece));
      [0, 1000, 2000, 5000, 6000].forEach((ms, i) => tally.judged(right(i, 60, ms), read));
      return tally.take().map((a) => a.item.split(':')[0]);
    };
    expect(new Set(answers(true))).toEqual(new Set(['step', 'value', 'rest', 'hands']));
    expect(new Set(answers(false))).toEqual(new Set(['hands']));
  });
});
