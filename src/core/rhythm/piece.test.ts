// Covers ft_1_78.AC13: a round made of the rhythms of a piece: each hand's own, whole and nothing cut, played with the piece's notes.
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../../tests/helpers/charts';
import { askOf, RHYTHM_BARS } from '../../../tests/helpers/rhythm';
import { chartSchema } from '../chart';
import { afterRhythmRound, hasRhythms, pieceHands, rhythmItem, RhythmRound, roundStep, START_RHYTHM, type RhythmAsk, type RhythmQuestion } from './index';

const TWO = chartFromAbc('V:RH\nC2 D E | F/2G/2 A z G | E3 D | [CE]2 [CE]2 |\nV:LH\nC,4 | C,2 C,2 | z2 C,2 | C,4 |');
const round = (chart: typeof TWO, over: Partial<RhythmAsk> = {}) => new RhythmRound(RHYTHM_BARS, askOf(1, { piece: chart, bars: 1, ...over }));
const lengths = ({ bar }: RhythmQuestion) => bar.lengths.map((l) => `${l.ticks / 480}${l.rest ? 'r' : l.tie ? 't' : ''}`).join(' ');
const allOf = (chart: typeof TWO, over: Partial<RhythmAsk> = {}) => Array.from({ length: 30 }, (_, i) => round(chart, { seed: `${i}`, ...over }).questions).flat();

describe('the rhythm of the piece in hand (ft_1_78 rule 14)', () => {
  it('ft_1_78.AC13 asks what each hand has in a bar, a chord as one sound, and nothing the piece lacks', () => {
    const asked = (hand: 'RH' | 'LH') => new Set(allOf(TWO, { hands: hand }).map(lengths));
    expect(asked('RH')).toEqual(new Set(['2 1 1', '0.5 0.5 1 1r 1', '3 1', '2 2']));
    expect(asked('LH')).toEqual(new Set(['4', '2 2', '2r 2']));
  });

  it('ft_1_78.AC13 a round has two rhythms of each step, the same for the same seed; one is asked twice only when the piece has too few', () => {
    const { questions } = round(TWO, { hands: 'RH' });
    expect(questions.map((q) => q.step)).toEqual(['hear', 'hear', 'read', 'read', 'play', 'play']);
    expect(round(TWO, { hands: 'RH' }).questions).toEqual(questions);
    expect(new Set(questions.slice(0, 4).map(lengths)).size).toBe(4);
  });

  it('ft_1_78.AC13 played, they are the piece\'s own notes as written there: key, clef and spelling', () => {
    const chart = chartFromAbc('_B, C D2 | E3 C | D _B, _B,2 | C4 |', { key: 'F' });
    for (const q of allOf(chart, { hands: 'RH' }).filter((x) => x.step === 'play')) {
      const from = chart.bars.find((b) => {
        const own = chart.notes.filter((n) => n.bar === b.index);
        return own.map((n) => n.midi).join() === q.chart.notes.map((n) => n.midi).join() && own.map((n) => n.tick - b.startTick).join() === q.chart.notes.map((n) => n.tick).join();
      });
      expect(from, lengths(q)).toBeDefined();
      expect(q.chart.notes.map((n) => n.spelling)).toEqual(chart.notes.filter((n) => n.bar === from!.index).map((n) => n.spelling));
      expect([q.chart.keyMap[0]!.fifths, q.chart.tracks[0]!.clef]).toEqual([-1, chart.tracks[0]!.clef]);
    }
  });

  it('ft_1_78.AC13 both hands are the piece\'s own two in the same bars; a piece for one hand is asked in that hand', () => {
    const pairs = new Set(allOf(TWO, { hands: 'both' }).map((q) => `${lengths(q.hands!.RH)} / ${lengths(q.hands!.LH)}`));
    expect(pairs).toEqual(new Set(['2 1 1 / 4', '0.5 0.5 1 1r 1 / 2 2', '3 1 / 2r 2', '2 2 / 4']));
    const right = chartFromAbc('C2 D E | E3 D |');
    for (const hands of ['LH', 'turns', 'both'] as const) expect(new Set(allOf(right, { hands }).map((q) => [q.hand, q.hands === undefined].join()))).toEqual(new Set(['RH,true']));
  });

  it('ft_1_78.AC13 the hands a round asks are told beforehand, so the button shows them', () => {
    const right = chartFromAbc('C2 D E | E3 D |'), hands = ['RH', 'LH', 'turns', 'both'] as const;
    expect([hands.map((h) => pieceHands(TWO, h)), hands.map((h) => pieceHands(right, h))]).toEqual([[...hands], ['RH', 'RH', 'RH', 'RH']]);
  });

  it('ft_1_78.AC13 by itself a step\'s second rhythm is two bars in a row of the piece', () => {
    expect(round(TWO, { hands: 'RH', bars: undefined }).questions.map((q) => q.chart.bars.length)).toEqual([1, 2, 1, 2, 1, 2]);
    expect(new Set(allOf(TWO, { hands: 'RH', bars: 2 }).map(lengths))).toEqual(new Set(['2 1 1 0.5 0.5 1 1r 1', '3 1 2 2']));
    expect(allOf(TWO, { hands: 'RH', bars: 4 }).every((q) => q.chart.bars.length === 4)).toBe(true);
  });

  it('ft_1_78.AC13 in a meter of two beats, whose bars say little, a step has two bars and four', () => {
    const chart = chartFromAbc('C2 | D E | F G/2A/2 | G2 | E D | C2 | D/2E/2 F | E2 |', { meter: '2/4' });
    expect(round(chart, { hands: 'RH', bars: undefined }).questions.map((q) => q.chart.bars.length)).toEqual([2, 4, 2, 4, 2, 4]);
  });

  it('ft_1_78.AC13 a bar whose sound comes from the one before or goes on into the next is left out, and so is a pick-up', () => {
    const tied = chartFromAbc('D | C2 D E | C D E2- | E2 C2 | C3 D | C2 C |');
    expect(new Set(allOf(tied, { hands: 'RH' }).map(lengths))).toEqual(new Set(['2 1 1', '3 1']));
  });

  it('core_09.AC124 a bar held by one dotted whole note can be asked', () => {
    const held = chartFromAbc('V:RH\nC6 | C2 D2 E2 |\nV:LH\nC,6 | C,6 |', { meter: '3/2' });
    expect(new Set(allOf(held).map(lengths))).toContain('6');
  });

  it('ft_1_78.AC13 a piece of one rhythm, or a swung one, has nothing to ask', () => {
    const beat = chartFromAbc('C D E F | G F E D |');
    expect([hasRhythms(beat), hasRhythms(TWO), hasRhythms({ ...TWO, swing: true })]).toEqual([false, true, false]);
    expect(() => round(beat)).toThrow('no rhythms');
    // a chord whose keys are not all as long is no single line
    expect(hasRhythms(chartWith([{ tick: 0, dur: 1920, midi: 60 }, { tick: 0, dur: 960, midi: 64 }]))).toBe(false);
  });

  it('ft_1_78.AC13 it is paid and kept by the piece, and tells the student\'s level nothing', () => {
    const made = round(TWO, { hands: 'both' }), { ask } = made;
    expect([roundStep(ask), rhythmItem(ask)]).toEqual(['piece:test', 'rhythm:piece:test:both']);
    // asked for both, a piece of one hand is that hand's exercise
    expect(rhythmItem({ level: 1, hands: 'both', piece: chartFromAbc('C2 D E | E3 D |') })).toBe('rhythm:piece:test');
    for (const hands of ['RH', 'both'] as const) expect(afterRhythmRound({ ...START_RHYTHM, level: 9 }, { ...ask, hands, clean: true, counted: true, own: true })).toEqual({ ...START_RHYTHM, level: 9, rounds: 1, clean: { 'piece:test': 1 } });
    while (!made.over) { made.keep(); made.next(60); }
    expect(made.takeAnswers()).toEqual([]);
    expect(made.logged()).toMatchObject({ kind: 'rhythm', step: 'piece:test', piece: 'test' });
    for (const q of made.questions) expect(chartSchema.safeParse(q.chart).error?.issues).toBeUndefined();
  });
});
