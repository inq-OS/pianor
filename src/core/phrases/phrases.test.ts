import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { pairsForPlay, pairsOf, phrasesOf } from './index';

const meta = (parts: [number, number][], hands = ['RH']) =>
  JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: parts.map((bars, i) => ({ name: `p${i}`, bars })), source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const chartOf = (abc: string, { meter = '4/4', key = 'C', parts = [[1, 1]] as [number, number][] } = {}) => {
  const r = compilePiece({ abc: `X:1\nT:T\nM:${meter}\nL:1/4\nK:${key}\n${abc}`, meta: meta(parts) });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
};
const spans = (abc: string, options?: Parameters<typeof chartOf>[1]) => phrasesOf(chartOf(abc, options), 't').map((p) => [p.bars.from, p.bars.to]);
/** Au clair de la lune, the worked example of program-difficulty 4.6: bars 1-2 ask, bars 3-4 answer. */
const AU_CLAIR = 'C C C D | E2 D2 | C E D D | C4 |]';

describe('cutting a piece into phrases (core_18 rule 1)', () => {
  it('core_18.AC1 cuts after a long note and after a rest, into phrases of two bars', () => {
    expect(spans(AU_CLAIR)).toEqual([[0, 1], [2, 3]]);
    expect(spans('C D E F | G z z z | E D C D | C4 |]')).toEqual([[0, 1], [2, 3]]);
  });

  it('core_18.AC1 cuts at the end of a marked part, even after short notes', () => {
    expect(spans('C D E F | G A B c | c B A G | F E D C | C4 |]', { parts: [[1, 2], [3, 5]] })).toEqual([[0, 1]]);
    expect(spans('C D E F | G A B c | c B A G | F E D C |]', { parts: [[1, 2], [3, 4]] })).toEqual([[0, 1], [2, 3]]);
  });

  it('core_18.AC1 follows the melody to the other hand in a bar where the right hand rests throughout (the hands take turns)', () => {
    const abc = 'V:RH clef=treble\nV:LH clef=bass\nV:RH\nE F G E | F2 D2 | Z | Z |]\nV:LH\nZ | Z | D, E, F, D, | E,2 C,2 |]';
    const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta: meta([[1, 4]], ['RH', 'LH']) });
    const phrases = phrasesOf(r.chart!, 't');
    expect(phrases.map((p) => [p.bars.from, p.bars.to, p.endsHome])).toEqual([[0, 1, false], [2, 3, true]]);
    expect(pairsOf(r.chart!, 't')).toHaveLength(1);
  });

  it('core_18.AC1 never cuts inside a tie', () => {
    expect(spans('C D E F | G4 | G2 E2 | C4 |]')).toEqual([[0, 1], [2, 3]]);
    expect(spans('C D E F | G4- | G2 E2 | C4 |]')).toEqual([[0, 3]]);
  });

  it('core_18.AC1 never cuts inside a two-bar phrase: a stretch of one or three bars joins the next one', () => {
    expect(spans('C D E2 | F G A2 | G F E2 | D E C2 |]')).toEqual([[0, 1], [2, 3]]);
  });

  it('core_18.AC1 makes a phrase of four bars when no cut falls after its second bar', () => {
    expect(spans('E E F G | G F E D | C C D E | E3/2 D/2 D2 | E E F G | G F E D | C C D E | D3/2 C/2 C2 |]')).toEqual([[0, 3], [4, 7]]);
  });

  it('core_18.AC1 joins a pick-up to the first phrase and counts the bars after it', () => {
    expect(spans('G, | C C C D | E2 D2 | C E D D | C3 |]', { parts: [[0, 4]] })).toEqual([[0, 2], [3, 4]]);
  });

  it('core_18.AC1 leaves out a stretch that is not two or four bars long', () => {
    expect(spans('C D E F | G A B c | c4 |]')).toEqual([]);
  });

  it('core_18.AC1 counts a long note as two beats of the meter: in 6/8 a dotted half is long, a dotted quarter is not', () => {
    expect(spans('C/2 D/2 E/2 F3/2 | G3 | E/2 D/2 C/2 D3/2 | C3 |]', { meter: '6/8' })).toEqual([[0, 1], [2, 3]]);
  });
});

describe('pairing phrases as question and answer (core_18 rule 2)', () => {
  it('core_18.AC2 pairs a phrase that ends away from the home note with the next one that ends on it', () => {
    const pairs = pairsOf(chartOf(AU_CLAIR), 't');
    expect(pairs.map((p) => [p.question.bars, p.answer.bars])).toEqual([[{ from: 0, to: 1 }, { from: 2, to: 3 }]]);
    expect(pairs[0]!.question.endsHome).toBe(false);
    expect(pairs[0]!.answer.endsHome).toBe(true);
    expect(pairs[0]!.piece).toBe('t');
  });

  it('core_18.AC2 gives no pair when the question ends on the home note or the answer away from it', () => {
    expect(pairsOf(chartOf('C D E F | C2 z2 | C E D D | C4 |]'), 't')).toEqual([]);
    expect(pairsOf(chartOf('C C C D | E2 D2 | C E D D | E4 |]'), 't')).toEqual([]);
  });

  it('core_18.AC2 reads the home note from the key and its mode', () => {
    expect(pairsOf(chartOf('G G G A | B2 A2 | G B A A | G4 |]', { key: 'G' }), 't')).toHaveLength(1);
    expect(pairsOf(chartOf('A A A B | c2 B2 | A c B B | A4 |]', { key: 'Am' }), 't')).toHaveLength(1);
    expect(pairsOf(chartOf('C C C D | E2 D2 | C E D D | C4 |]', { key: 'Am' }), 't')).toEqual([]);
  });

  it('core_18.AC2 gives no pair for phrases of unequal length', () => {
    expect(pairsOf(chartOf('C C C D | E2 D2 | C E D D | E F G A | B c d e | c4 |]', { parts: [[1, 2], [3, 6]] }), 't')).toEqual([]);
  });

  it('core_18.AC2 reads a phrase end from the last bar that has a note when its last bar is all rest', () => {
    expect(pairsOf(chartOf('C C C D | z4 | C E D C | z4 |]'), 't')).toMatchObject([{ because: ['rest', 'rest'] }]);
  });

  it('core_18.AC2 reads a phrase end as the top note of its last onset', () => {
    expect(pairsOf(chartOf('C C C D | E2 [DG]2 | C E D D | [Ec]4 |]'), 't')).toHaveLength(1);
  });
});

describe('letters of equal phrases (core_18 rule 3)', () => {
  it('core_18.AC3 gives equal phrases one letter, first come first lettered', () => {
    const phrases = phrasesOf(chartOf(`${AU_CLAIR.replace(' |]', ' |')} E E E D | E2 D2 | C E D D | C4 |]`), 't');
    expect(phrases.map((p) => p.letter)).toEqual(['A', 'B', 'C', 'B']);
  });

  it('core_18.AC3 lists a pair repeated in a piece once', () => {
    const pairs = pairsOf(chartOf(`${AU_CLAIR.replace(' |]', ' |')} ${AU_CLAIR}`), 't');
    expect(pairs).toHaveLength(1);
    expect([pairs[0]!.question.letter, pairs[0]!.answer.letter]).toEqual(['A', 'B']);
  });
});

describe('the confidence of a pair (core_18 rule 4)', () => {
  it('core_18.AC4 holds a pair sure when its cuts fall at a rest, a part or a long note on a strong beat, with the reasons', () => {
    const [pair] = pairsOf(chartOf('C C C D | E D z2 | C E D D | C z z z |]'), 't');
    expect(pair).toMatchObject({ confidence: 'sure', because: ['rest', 'rest'] });
    expect(pairsOf(chartOf(AU_CLAIR), 't')[0]).toMatchObject({ confidence: 'sure', because: ['longNote', 'longNote'] });
  });

  it('core_18.AC4 holds a pair unsure when a cut is a long note off the strong beat, and play lists sure pairs only', () => {
    const chart = chartOf('C C D | E D2 | C E D | C3 |]', { meter: '3/4' });
    const pairs = pairsOf(chart, 't');
    expect(pairs).toHaveLength(1);
    expect(pairs[0]).toMatchObject({ confidence: 'unsure', because: ['longNote', 'longNote'] });
    expect(pairsForPlay(chart, 't')).toEqual([]);
    expect(pairsForPlay(chartOf(AU_CLAIR), 't')).toHaveLength(1);
  });

  it('core_18.AC4 gives each pair an id from its piece and bars', () => {
    expect(pairsOf(chartOf(AU_CLAIR), 'au-clair')[0]!.id).toBe('au-clair@0-1+2-3');
  });
});
