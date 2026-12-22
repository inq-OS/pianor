import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { WaitMode, type JudgeEvent } from '../judge';
import type { Spot } from '../learn/spots';
import { compilePiece } from '../piece/compile';
import { turnCharts } from './exchangePlay';
import { notesMistakes, spotsAfterAnswer } from './mistakeSpots';

function chartOf(abc: string): Chart {
  const hands = abc.includes('V:LH') ? ['RH', 'LH'] : ['RH'];
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta: JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } }) });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const span = (from: number, to: number) => ({ bars: { from, to } });
const pair = { piece: 't', question: span(2, 3), answer: span(4, 5) } as unknown as Parameters<typeof turnCharts>[1];
const piece = chartOf('C D E F | G A B c | C D C E | D4 | E D E C | C4 |]');
const turn = turnCharts(piece, pair);
/** A spot at beat `beat` (from 0) of written bar `bar`. */
const spot = (bar: number, beat: number, stage: Spot['stage'] = 'notes', count = 1): Spot => ({ bar, tick: (bar * 4 + beat) * 480, stage, count });

/** The answer played in Wait mode, a wrong key first at each step of `wrong`, up to step `until`. */
function played(wrong: readonly number[], until = Infinity): JudgeEvent[] {
  const mode = new WaitMode(turn.answer);
  return turn.answer.notes.slice(0, until).flatMap((n, i) => [...(wrong.includes(i) ? [n.midi + 1] : []), n.midi].flatMap((midi, k) => [...mode.handle({ kind: 'on', midi, velocity: 80, timeMs: i * 1000 + k * 100, source: 'virtual' })]));
}

describe('the mistake spots in an exchange (ft_1_52 rule 10)', () => {
  it('ft_1_52.AC9 counts the wrong notes at the spots of the answer, not the question\'s, another bar\'s or another cause\'s', () => {
    expect(notesMistakes(piece, turn, [spot(4, 1, 'notes', 3), spot(5, 0, 'notes', 2), spot(2, 0), spot(0, 0), spot(4, 1, 'pulse', 7)])).toBe(5);
    expect(notesMistakes(piece, turn, [])).toBe(0);
  });

  it('ft_1_52.AC9 a spot answered right at the first key is cleared; one with a wrong key, one not reached and another cause\'s stay', () => {
    const spots = [spot(4, 1, 'notes', 3), spot(4, 2, 'notes', 2), spot(4, 1, 'pulse'), spot(2, 0), spot(5, 0)];
    expect(spotsAfterAnswer(piece, turn, spots, played([2]))).toEqual([spots[1], spots[2], spots[3]]);
    expect(spotsAfterAnswer(piece, turn, spots, played([], 2))).toEqual(spots.slice(1));
  });

  it('ft_1_52.AC9 an answer with one hand of a piece for two neither counts nor clears a spot', () => {
    const two = chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC D C E | D4 | E D E C | C4 |]\nV:LH\nC,4 | G,,4 | C,4 | C,4 |]');
    const both = { piece: 't', question: span(0, 1), answer: span(2, 3) } as unknown as Parameters<typeof turnCharts>[1];
    const spots = [spot(2, 1)];
    expect(notesMistakes(two, turnCharts(two, both), spots)).toBe(1);
    expect(notesMistakes(two, turnCharts(two, both, 'RH'), spots)).toBe(0);
    expect(spotsAfterAnswer(two, turnCharts(two, both, 'RH'), spots, [])).toEqual(spots);
  });
});
