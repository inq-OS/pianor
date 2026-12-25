import { describe, expect, it } from 'vitest';
import { buildSteps } from '../judge';
import { compilePiece } from '../piece/compile';
import { characterEnds, choiceOf, forkOf, moveDue, moveTurn, openAnswers, type Move, type MovePair } from './moves';

const tune = (id: string, abc: string, key = 'C') => compilePiece({
  abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:${key}\n${abc}`,
  meta: JSON.stringify({ id, title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [{ name: 'a', bars: [1, 4] }], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } }),
}).chart!;
const span = (from: number, to: number) => ({ bars: { from, to } }) as MovePair['pair']['question'];
const pairOf = (id: string, abc: string, key?: string): MovePair => ({ pair: { id, piece: id, question: span(0, 1), answer: span(2, 3) }, chart: tune(id, abc, key) });
const keys = (chart: ReturnType<typeof tune>) => buildSteps(chart).map((s) => chart.notes[s.noteIndices[0]!]!.midi);

const asked = pairOf('a', 'C D E F | G2 G2 | E D C D | C4 |]');
const other = pairOf('b', 'E E F G | G2 D2 | G F E D | C4 |]');
const farKey = pairOf('c', 'D E F G | A2 A2 | A G F E | D4 |]', 'D');
const same = pairOf('d', 'G G G G | G2 G2 | E D C E | C4 |]');

describe('a character\'s own move in the exchange (ft_1_21.AC37)', () => {
  it('ft_1_21.AC37 comes after an answer with no wrong key, never first and never after a wrong key', () => {
    expect(moveDue([])).toBe(false);
    expect(moveDue([{ wrong: 0 }])).toBe(true);
    expect(moveDue([{ wrong: 0 }, { wrong: 1 }])).toBe(false);
  });

  it('ft_1_21.AC37 lead: the student plays the question and the character the answer; whole: the student plays both, the character all of it back', () => {
    const lead = moveTurn('lead', asked, [], 's')!.turn;
    expect(keys(lead.answer)).toEqual([60, 62, 64, 65, 67, 67]);
    expect(keys(lead.question)).toEqual([64, 62, 60, 62, 60]);
    expect(lead.answerInPiece).toEqual({ first: 0, last: 1 });
    const whole = moveTurn('whole', asked, [], 's')!.turn;
    expect(keys(whole.answer)).toEqual([...keys(lead.answer), ...keys(lead.question)]);
    expect(whole.answerOnStaff).toHaveLength(11);
    expect(whole.questionOnStaff).toHaveLength(11);
  });

  it('ft_1_21.AC37 onward: the character breaks off after the question\'s first bar and the student plays on to the answer\'s end; a question of one bar is asked plainly', () => {
    const onward = moveTurn('onward', asked, [], 's')!.turn;
    expect(keys(onward.question)).toEqual([60, 62, 64, 65]);
    expect(keys(onward.answer)).toEqual([67, 67, 64, 62, 60, 62, 60]);
    expect(onward.answerBars).toEqual({ from: 1, to: 3 });
    expect(onward.answerInPiece).toEqual({ first: 1, last: 3 });
    const short: MovePair = { ...asked, pair: { ...asked.pair, question: span(0, 0), answer: span(1, 1) } };
    expect(moveTurn('onward', short, [], 's')).toBeNull();
  });

  it('ft_1_21.AC37 closing: the student plays up to the last bar and the character plays that one; a pair of two bars is asked plainly', () => {
    const closing = moveTurn('closing', asked, [], 's')!.turn;
    expect(keys(closing.answer)).toEqual([60, 62, 64, 65, 67, 67, 64, 62, 60, 62]);
    expect(keys(closing.question)).toEqual([60]);
    expect(closing.answerInPiece).toEqual({ first: 0, last: 2 });
    const short: MovePair = { ...asked, pair: { ...asked.pair, question: span(0, 0), answer: span(1, 1) } };
    expect(moveTurn('closing', short, [], 's')).toBeNull();
    expect([undefined, 'lead', 'closing', 'whole', 'onward'].map((m) => characterEnds(m as Move | undefined))).toEqual([false, true, true, false, false]);
  });

  it('ft_1_21.AC37 two answers: the second is another pair\'s that parts from the right one at the beginning, in the same key before others; none in the book, the question is asked plainly', () => {
    for (const move of ['known', 'heard'] as const) {
      const turn = moveTurn(move, asked, [asked, farKey, other, same], 's')!;
      expect(keys(turn.turn.answer)).toEqual([64, 62, 60, 62, 60]);
      expect(keys(turn.other!.chart)).toEqual([67, 65, 64, 62, 60]);
      expect(turn.other!.fork).toEqual({ step: 0, right: [64], other: [67] });
      expect(moveTurn(move, asked, [asked, same], 's')).toBeNull();
    }
    // two pairs that ask the same question both answer it: only an answer told by ear can part them
    const twin = pairOf('e', 'C D E F | G2 G2 | G F E D | C4 |]');
    expect(moveTurn('known', asked, [twin], 's')).toBeNull();
    expect(moveTurn('heard', asked, [twin], 's')).not.toBeNull();
    // the same day draws the same sides
    expect(moveTurn('known', asked, [other], 's')).toEqual(moveTurn('known', asked, [other], 's'));
  });

  it('ft_1_21.AC37 the first key only one answer has chooses it; one both have, or none, chooses nothing yet', () => {
    const fork = forkOf(tune('x', 'C E G2 | C4 | C4 | C4 |]'), tune('y', 'C G E2 | C4 | C4 | C4 |]'))!;
    expect(fork.step).toBe(1);
    expect(choiceOf(fork, 0, 60)).toBeNull();
    expect(choiceOf(fork, 1, 62)).toBeNull();
    expect(choiceOf(fork, 1, 67)).toBe('other');
    expect(choiceOf(fork, 1, 64)).toBe('right');
    // past the fork the right one was found, whichever keys it took
    expect(choiceOf(fork, 2, 67)).toBe('right');
  });

  it('ft_1_21.AC37 while the choice is open both answers show the same: a chord begun shows on neither, a step done on both', () => {
    const right = tune('x', '[CE] [CE] G2 | C4 | C4 | C4 |]'), other = tune('y', '[CE] [CG] G2 | C4 | C4 | C4 |]');
    const progress = right.notes.map((_, i) => (i < 3 ? 'correct' as const : 'pending' as const));
    const shown = openAnswers(right, other, 1, { progress, retried: right.notes.map((_, i) => i === 1) });
    expect(shown.right.progress.slice(0, 4)).toEqual(['correct', 'correct', 'pending', 'pending']);
    expect(shown.right).toEqual(shown.other);
    expect(shown.right.retried.slice(0, 4)).toEqual([false, true, false, false]);
    expect(shown.right.awaiting).toEqual([2, 3]);
  });
});
