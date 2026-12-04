// Covers core_14.AC3.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import pieceTopicsJson from '../../../content/curriculum/piece-topics.json';
import knowledgeJson from '../../../content/curriculum/knowledge.json';
import { DEFAULT_EVALUATION_RULES } from '../curriculum/evaluate';
import type { PlayResult } from '../curriculum/play';
import { catalogTopicIds, loadCatalog } from '../lessons/catalog.ts';
import type { BarPlay } from '../progression/practiceLog';
import { addEvidence, emptyKnowledge } from './knowledge.ts';
import { loadLadderRules, rungOf } from './ladder.ts';
import { marksRetained, pieceEvidence, RETAINED_MARK } from './pieceEvidence.ts';
import { loadPieceTopics } from './pieceTopics.ts';

const topics = new Set(catalogTopicIds(loadCatalog(catalogJson)));
const table = loadPieceTopics(pieceTopicsJson, topics);
/** The topics of a three-bar piece: the second bar has a dotted note and a chord, the third a rest. */
const barTopics = [['B1', 'B2', 'C1', 'C2', 'C8', 'P7'], ['B1', 'B2', 'B8', 'C1', 'C2', 'C4', 'C8', 'P7'], ['C3', 'C8']];

const bar = (n: number, over: Partial<BarPlay> = {}): BarPlay => ({
  at: `1998-11-17T10:00:0${n}.000Z`, pieceId: 'little-steps', bar: n, notes: 4, firstTry: 3, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], ...over,
});
const whole = [bar(0), bar(1, { firstTry: 4 }), bar(2, { notes: 0, firstTry: 0 })];

describe('evidence from a piece play (core_14 rule 2)', () => {
  it('core_14.AC3 a whole play writes one record for the topics of the bars played, the notes asked and the notes right the first time', () => {
    const tempo = whole.map((b) => ({ ...b, mode: 'tempo' as const, timing: 80 }));
    expect(pieceEvidence(tempo, barTopics, table)).toEqual({
      at: '1998-11-17T10:00:02.000Z', topics: ['B1', 'B2', 'B8', 'C1', 'C2', 'C3', 'C4', 'C8', 'P7'], source: 'piece', ref: 'little-steps', items: 8, firstTry: 7,
    });
  });

  it('core_14.AC3 a Wait play writes no rhythm topics (area C) and no playing in time with a click', () => {
    expect(pieceEvidence(whole, barTopics, table)).toMatchObject({ topics: ['B1', 'B2', 'B8'], items: 8, firstTry: 7 });
  });

  it('core_14.AC3 a section play writes the topics of its own bars, its ref naming the bars', () => {
    const section = [bar(1, { section: { first: 1, last: 2 }, mode: 'tempo' }), bar(2, { section: { first: 1, last: 2 }, mode: 'tempo', notes: 0, firstTry: 0 })];
    expect(pieceEvidence(section, barTopics, table)).toMatchObject({ ref: 'little-steps:1-2', topics: ['B1', 'B2', 'B8', 'C1', 'C2', 'C3', 'C4', 'C8', 'P7'], items: 4, firstTry: 3 });
  });

  it('core_14.AC3 writes nothing for no bars, for bars of no topic, or for nothing asked', () => {
    expect(pieceEvidence([], barTopics, table)).toBeNull();
    expect(pieceEvidence([bar(5)], barTopics, table)).toBeNull();
    expect(pieceEvidence([bar(2, { notes: 0, firstTry: 0 })], barTopics, table)).toBeNull();
  });

  it('core_14.AC3 the play that first makes the piece retained ends its ref in the mark the ladder reads, and makes its topics proficient', () => {
    const record = pieceEvidence(whole, barTopics, table, { retained: true })!;
    expect(record.ref).toBe(`little-steps${RETAINED_MARK}`);
    expect(loadLadderRules(knowledgeJson).proficient.piece.retained).toBe(RETAINED_MARK);
    const ctx = { rules: loadLadderRules(knowledgeJson), lessonTopics: {} };
    expect(rungOf(addEvidence(emptyKnowledge(), [record]), 'B8', ctx)).toBe('proficient');
    // a section is never the piece retained
    expect(pieceEvidence([bar(1, { section: { first: 1, last: 1 } })], barTopics, table, { retained: true })!.ref).toBe('little-steps:1-1');
  });
});

const play = (day: number, score: number, mode: 'wait' | 'tempo' = 'wait'): PlayResult => ({
  piece: 'little-steps', day: `1998-11-${String(day).padStart(2, '0')}`, at: Date.UTC(1998, 10, day), mode, tempoPercent: 100, hands: {}, score,
});

describe('a piece marked retained (core_12, core_14 rule 3)', () => {
  const marked = (at: string) => ({ evidence: [{ at, topics: ['B1'], source: 'piece' as const, ref: `little-steps${RETAINED_MARK}`, items: 4, firstTry: 4 }] });
  const none = { evidence: [] };

  it('core_14.AC3 is the first play kept while core_12 says the piece is retained, and no later one once the mark is kept', () => {
    const plays = [play(10, 90), play(11, 70), play(12, 90), play(13, 92)];
    expect([1, 2, 3, 4].map((n) => marksRetained(plays.slice(0, n), 'little-steps', DEFAULT_EVALUATION_RULES, none))).toEqual([false, false, false, true]);
    expect(marksRetained([...plays, play(14, 95)], 'little-steps', DEFAULT_EVALUATION_RULES, marked('1998-11-13T00:00:00.000Z'))).toBe(false);
  });

  it('core_14.AC3 a retained piece whose first retained play wrote no record (note names shown, a failed save) is marked by the next play kept', () => {
    const plays = [play(10, 90), play(11, 70), play(12, 90), play(13, 92), play(14, 95)];
    expect(marksRetained(plays, 'little-steps', DEFAULT_EVALUATION_RULES, none)).toBe(true);
    expect(marksRetained(plays, 'little-steps', DEFAULT_EVALUATION_RULES, marked('1998-11-13T00:00:00.000Z'))).toBe(false);
  });

  it('reads the expected level of the piece in the player\'s curriculum, else core_12\'s base', () => {
    const plays = [play(10, 80), play(11, 80), play(12, 80)];
    expect(marksRetained(plays, 'little-steps', DEFAULT_EVALUATION_RULES, none)).toBe(false);
    const curriculum = { base: 85, pieces: [{ piece: 'little-steps', deadline: '1998-12-01', priority: 1, overrides: { base: 70 } }], calendar: [] };
    expect(marksRetained(plays, 'little-steps', DEFAULT_EVALUATION_RULES, none, curriculum)).toBe(true);
    expect(marksRetained(plays, 'little-steps', DEFAULT_EVALUATION_RULES, none, { base: 75, pieces: [] })).toBe(true);
    expect(marksRetained([], 'little-steps', DEFAULT_EVALUATION_RULES, none)).toBe(false);
  });
});
