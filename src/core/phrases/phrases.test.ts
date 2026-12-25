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
    expect(spans('C D E F | G A B c | c B A G | F E D C | C4 |]', { parts: [[1, 2], [3, 5]] })).toEqual([[0, 1], [2, 3]]);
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
    expect(spans('C D E F | G4- | G2 E2 | C4 |]')).toEqual([]);
  });

  it('core_18.AC1 never cuts inside a two-bar phrase: a stretch of one or three bars joins the next one', () => {
    expect(spans('C D E2 | F G A2 | G F E2 | D E C2 |]')).toEqual([[0, 1], [2, 3]]);
  });

  it('core_18.AC1 makes phrases of four bars when the piece supports four-bar steps and not two-bar ones', () => {
    expect(spans('C D E F | G A G F | E C D B, | D2 D2 | E G F A | G B c B | A F D B, | C4 |]')).toEqual([[0, 3], [4, 7]]);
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

  it('core_18.AC2 gives no question and answer when the question ends on the home note or the answer away from it: the pair goes on', () => {
    expect(pairsOf(chartOf('C D E F | C2 z2 | C E D D | C4 |]'), 't').map((p) => p.kind)).toEqual(['goes-on']);
    expect(pairsOf(chartOf('C C C D | E2 D2 | C E D D | E4 |]'), 't').map((p) => p.kind)).toEqual(['goes-on']);
  });

  it('core_18.AC2 reads the home note from the key and its mode', () => {
    const kinds = (abc: string, key: string) => pairsOf(chartOf(abc, { key }), 't').map((p) => p.kind);
    expect(kinds('G G G A | B2 A2 | G B A A | G4 |]', 'G')).toEqual(['question-answer']);
    expect(kinds('A A A B | c2 B2 | A c B B | A4 |]', 'Am')).toEqual(['question-answer']);
    expect(kinds('C C C D | E2 D2 | C E D D | C4 |]', 'Am')).toEqual(['goes-on']);
  });


  it('core_18.AC2 reads a phrase end from the last bar that has a note when its last bar is all rest', () => {
    expect(pairsOf(chartOf('C C C D | z4 | C E D C | z4 |]'), 't')).toMatchObject([{ because: ['rest', 'rest'] }]);
  });

  it('core_18.AC2 reads a phrase end as the top note of its last onset', () => {
    expect(pairsOf(chartOf('C C C D | E2 [DG]2 | C E D D | [Ec]4 |]'), 't')).toHaveLength(1);
  });
});

const pairSpans = (abc: string, options?: Parameters<typeof chartOf>[1]) =>
  pairsOf(chartOf(abc, options), 't').filter((p) => p.confidence === 'sure').map((p) => [`${p.question.bars.from}-${p.question.bars.to}+${p.answer.bars.from}-${p.answer.bars.to}`, p.kind]);

describe('the grid rule (d362)', () => {
  it('core_18.AC2 pairs phrases one and two, three and four, never two and three', () => {
    // six bars breathing every two: 0-1 and 2-3 go on, 2-3 and 4-5 would be a question and answer but sit across the grid
    const abc = 'C D E F | G2 G2 | A G F E | D2 D2 | E D C D | C4 |]';
    expect(pairSpans(abc)).toEqual([['0-1+2-3', 'goes-on']]);
  });

  it('core_18.AC2 pairs on the grid in a fisherman-like tune: bars 3 to 4 never answer bars 1 to 2 of the next step', () => {
    // breaths at bars 1, 3 and 5: the old rule paired bars 2-3 with 4-5 (a question ending away, an answer ending home)
    const pairs = pairsOf(chartOf('E E G G | A2 G2 | F F E E | D2 D2 | E G F D | C4 | C D E F | G4 |]'), 't');
    expect(pairs.every((p) => [0, 4].includes(p.question.bars.from))).toBe(true);
    expect(pairs.map((p) => p.kind)).toEqual(['goes-on', 'goes-on']);
  });

  it('core_18.AC2 marks a pair as a question and answer, or as how it goes on', () => {
    expect(pairsOf(chartOf(AU_CLAIR), 't')[0]!.kind).toBe('question-answer');
    expect(pairsOf(chartOf('C C C D | E2 D2 | C E D D | E4 |]'), 't')[0]!.kind).toBe('goes-on');
  });

  it('core_18.AC1 a tie across a step end leaves that step unsupported', () => {
    expect(pairSpans('C D E F | G4- | G2 E2 | C4 |]')).toEqual([]);
  });

  it('core_18.AC1 a grid with no breath and no likeness gives no sure pair', () => {
    expect(pairSpans('C D E F | G A B c | B G E C | D F A G | F D B, D | E G c B | A F D B, | C E G E |]')).toEqual([]);
  });

  it('core_18.AC1 phrases that begin alike support the grid with no breath', () => {
    // every second phrase begins as the first, rising quarters; no step ends on a long note or a rest
    expect(pairSpans('C D E F | G F E D | D E F G | A G F E | C D E F | G F E D | D E F G | F E D C |]')).toEqual([['0-1+2-3', 'goes-on'], ['4-5+6-7', 'question-answer']]);
  });

  it('core_18.AC1 one figure throughout, as a run of broken chords, does not pass on likeness alone', () => {
    const broken = 'C E G c | D F A d | B, D G B | C E G c | A, C E A | D F A d | G, B, D G | C E G c |]';
    expect(pairSpans(broken)).toEqual([]);
    // there a marked part every four bars is no breath either
    expect(pairSpans(broken, { parts: [[1, 4], [5, 8]] })).toEqual([]);
  });

  it('core_18.AC2 keeps a four-bar question and answer where two bars are not supported and no two-bar answer lies inside it', () => {
    // a breath only after bar 3: two-bar steps are not supported, four-bar steps are
    expect(pairSpans('C D E F | G A G F | E C D B, | D2 D2 | E G F A | G B c B | A F D B, | C4 |]')).toEqual([['0-3+4-7', 'question-answer']]);
  });

  it('core_18.AC2 a two-bar answer inside a four-bar question and answer is taken first', () => {
    expect(pairSpans('E E F G | G F E D | C C D E | E3/2 D/2 D2 | E E F G | G F E D | C C D E | D3/2 C/2 C2 |]')).toEqual([['0-1+2-3', 'goes-on'], ['4-5+6-7', 'question-answer']]);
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

describe('a long piece (core_18 rule 3)', () => {
  /** Sixteen questions and answers, no two phrases alike: the first bar counts in five notes. */
  const count = (n: number) => ['E', ...[25, 5, 1].map((place) => 'CDEFG'[Math.floor(n / place) % 5]!)].join(' ');
  const long = Array.from({ length: 16 }, (_, i) => `${count(i)} | D4 | ${count(i + 40)} | C4`).join(' | ');

  it('core_18.AC3 gives each different phrase a letter of its own past the twenty-sixth', () => {
    const phrases = phrasesOf(chartOf(`${long} |]`), 't');
    expect(phrases).toHaveLength(32);
    expect(new Set(phrases.map((p) => p.letter)).size).toBe(32);
    expect(phrases[26]!.letter).toBe('A2');
  });

  it('core_18.AC3 keeps every pair of a piece with more phrases than letters', () => {
    expect(pairsForPlay(chartOf(`${long} |]`), 't')).toHaveLength(16);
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

describe('the override in the meta file (core_18 rule 5)', () => {
  const withPairs = (abc: string, pairs: unknown) => {
    const m = { ...JSON.parse(meta([[1, 1]])), pairs };
    return compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta: JSON.stringify(m) });
  };
  const EIGHT = `${AU_CLAIR.replace(' |]', ' |')} ${AU_CLAIR}`;

  it('core_18.AC5 the listed pairs stand over the found ones, all sure, their kind read from where each half ends', () => {
    const chart = withPairs(EIGHT, [{ question: [5, 6], answer: [7, 8] }, { question: [1, 1], answer: [4, 4] }]).chart!;
    const pairs = pairsForPlay(chart, 't');
    expect(pairs.map((p) => [p.question.bars, p.answer.bars, p.kind, p.because])).toEqual([
      [{ from: 4, to: 5 }, { from: 6, to: 7 }, 'question-answer', ['override', 'override']],
      [{ from: 0, to: 0 }, { from: 3, to: 3 }, 'question-answer', ['override', 'override']],
    ]);
    expect(pairs.every((p) => p.confidence === 'sure')).toBe(true);
    expect(pairs[0]!.id).toBe('t@4-5+6-7');
  });

  it('core_18.AC5 an empty list says the piece has none', () => {
    expect(pairsOf(chartOf(EIGHT), 't').length).toBeGreaterThan(0);
    expect(pairsOf(withPairs(EIGHT, []).chart!, 't')).toEqual([]);
  });

  it('core_18.AC5 a pair outside the piece, or a question that does not end before its answer, fails the compile (and piece:lint)', () => {
    const errors = (pairs: unknown) => withPairs(AU_CLAIR, pairs).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
    expect(errors([{ question: [1, 2], answer: [3, 5] }])[0]).toMatch(/do not fit/);
    expect(errors([{ question: [0, 1], answer: [2, 3] }])[0]).toMatch(/do not fit/);
    expect(errors([{ question: [1, 2], answer: [2, 3] }])[0]).toMatch(/must end before/);
    expect(errors([{ question: [1, 2], answer: [3, 4] }, { question: [1, 2], answer: [3, 4] }])[0]).toMatch(/listed twice/);
    expect(errors([{ question: [1, 2], answer: [3, 4] }])).toEqual([]);
  });
});
