import { describe, expect, it } from 'vitest';
import { missedPieces, helperProposals } from '../../core/plans/helper';
import type { PracticeLog } from '../../core/progression/practiceLog';
import { draftFromPractice, draftFromProposal, helperAskOf, newHelperDraft, pickHelperBar, stepHelper } from './helperForm';

const draft = newHelperDraft('twinkle', 12, ['both', 'left', 'right']);

describe('the teacher writes a helper (ft_1_55.AC8)', () => {
  it('two taps mark 2 to 4 bars, a longer span is cut, one bar is not enough', () => {
    expect(helperAskOf(pickHelperBar(draft, 4))).toBeNull();
    expect(helperAskOf(pickHelperBar(pickHelperBar(draft, 4), 4))).toBeNull();
    expect(helperAskOf(pickHelperBar(pickHelperBar(draft, 5), 4))).toMatchObject({ from: 5, to: 6 });
    expect(helperAskOf(pickHelperBar(pickHelperBar(draft, 2), 9))).toMatchObject({ from: 3, to: 6 });
    expect(pickHelperBar(pickHelperBar(pickHelperBar(draft, 2), 3), 8).bars).toEqual({ first: 8, last: null });
  });
  it('the plays and days stay within their limits and the hand turns', () => {
    expect(stepHelper(draft, 'plays', 99).plays).toBe(10);
    expect(stepHelper(draft, 'plays', -99).plays).toBe(1);
    expect(stepHelper(draft, 'days', 99).days).toBe(14);
    expect(stepHelper(draft, 'hand', 1).hand).toBe('left');
    expect(stepHelper(draft, 'hand', -1).hand).toBe('right');
  });
  it('a proposal fills the card in, and the ask carries the hand only when one is picked', () => {
    const card = draftFromProposal({ piece: 'twinkle', from: 5, to: 6, hand: 'right' }, 12, ['both', 'left', 'right']);
    expect(helperAskOf(card)).toEqual({ piece: 'twinkle', from: 5, to: 6, hand: 'right', plays: 3, days: 7 });
    expect(helperAskOf(stepHelper(card, 'hand', 1))).not.toHaveProperty('hand');
    // a piece for one hand keeps its own hand whatever the proposal says
    expect(draftFromProposal({ piece: 'x', from: 1, to: 2, hand: 'left' }, 8, ['right']).hand).toBe('right');
  });
  it('proposals come from the practice log: the bars missed most, by hand', () => {
    const play = (bar: number, lh: [number, number], rh: [number, number]) => ({
      at: '2000-01-02T10:00:00Z', pieceId: 'twinkle', bar, notes: lh[0] + rh[0], firstTry: lh[1] + rh[1], timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [],
      hands: { LH: { notes: lh[0], firstTry: lh[1] }, RH: { notes: rh[0], firstTry: rh[1] } },
    });
    const log: PracticeLog = { bars: [play(4, [2, 2], [4, 1]), play(5, [2, 2], [4, 2]), play(4, [2, 2], [4, 3]), play(0, [2, 2], [4, 4])] };
    const got = missedPieces(log, ['ode', 'twinkle']);
    expect(got.map((m) => m.piece)).toEqual(['twinkle']);
    expect(got[0]!.bars).toEqual([{ bar: 5, left: 0, right: 4, other: 0 }, { bar: 6, left: 0, right: 2, other: 0 }]);
    expect(helperProposals(got)).toEqual([{ piece: 'twinkle', from: 5, to: 6, hand: 'right' }]);
  });
});

describe('homework from the bars being practised (ft_1_55.AC17)', () => {
  const hands = ['both', 'left', 'right'] as const;
  const ask = (first: number, last: number, hand?: 'left' | 'right', barCount = 12) => helperAskOf(draftFromPractice('twinkle', barCount, { first, last }, hand, hands));

  it('the marked bars and the hand practised are the ask, with the usual plays and days', () => {
    expect(ask(4, 6, 'left')).toEqual({ piece: 'twinkle', from: 5, to: 7, hand: 'left', plays: 3, days: 7 });
    expect(ask(4, 6)).toEqual({ piece: 'twinkle', from: 5, to: 7, plays: 3, days: 7 });
  });
  it('one bar takes the bar after it, the last bar the one before', () => {
    expect(ask(4, 4)).toMatchObject({ from: 5, to: 6 });
    expect(ask(11, 11)).toMatchObject({ from: 11, to: 12 });
  });
  it('more bars than a helper asks for: the first ones', () => {
    expect(ask(2, 11)).toMatchObject({ from: 3, to: 6 });
  });
  it('a long section begins where the practised hand has something to play', () => {
    const plays = (first: number, last: number) => first <= 7 && last >= 6;
    const from = (first: number, last: number) => helperAskOf(draftFromPractice('twinkle', 12, { first, last }, 'left', hands, plays));
    expect(from(0, 11)).toMatchObject({ from: 4, to: 7, hand: 'left' });
    expect(from(6, 11)).toMatchObject({ from: 7, to: 10 });
    // nothing to play anywhere: the bars as marked
    expect(from(8, 11)).toMatchObject({ from: 9, to: 12 });
  });
  it('a piece of one bar gives no homework', () => {
    expect(ask(0, 0, undefined, 1)).toBeNull();
  });
});
