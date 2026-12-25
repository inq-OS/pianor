import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { pairsForPlay } from '../phrases';
import { EMPTY_PRACTICE_LOG } from '../progression/practiceLog';
import { exchangeReadout, studentBook } from './studentBook';

const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const chart = (abc: string) => compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta }).chart!;
// a question away from home and its answer home, twice
const TUNE = chart('C D E F | G2 G2 | A G F E | D4 | C D E F | G2 G2 | F E D B, | C4 |]');
const charts: Record<string, ReturnType<typeof chart>> = { a: TUNE, b: TUNE };
const dayOf = (iso: string) => iso.slice(0, 10);

describe('the readout of a student\'s book (ft_1_21.AC32)', () => {
  const sure = pairsForPlay(TUNE, 'a').length;

  it('the tune has sure pairs', () => {
    expect(sure).toBeGreaterThan(0);
  });

  it('an empty save has no pairs and is missing all of minPairs', () => {
    const book = studentBook({ learning: {}, practice: EMPTY_PRACTICE_LOG, world: null, chartOf: (id) => charts[id], dayOf });
    expect(exchangeReadout(book, 3)).toEqual({ heard: 0, mine: 0, askable: 0, offered: false, missing: 3 });
  });

  it('learned pieces count as mine, and the exchange is offered once enough are askable', () => {
    const book = studentBook({ learning: { a: { learnedAt: '1999-01-02T10:00:00.000Z' }, b: { learnedAt: '1999-01-03T10:00:00.000Z' } }, practice: EMPTY_PRACTICE_LOG, world: null, chartOf: (id) => charts[id], dayOf });
    const readout = exchangeReadout(book, 2 * sure);
    expect(readout).toEqual({ heard: 0, mine: 2 * sure, askable: 2 * sure, offered: true, missing: 0 });
    expect(exchangeReadout(book, 2 * sure + 1)).toMatchObject({ offered: false, missing: 1 });
  });

  it('ft_1_21.AC32 a whole song learned beside its pieces brings only the pairs its pieces have not', () => {
    const learned = { learnedAt: '1999-01-02T10:00:00.000Z' }, all: typeof charts = { ...charts, 'song:air': chart('C D E F | G2 G2 | A G F E | D4 | C D E F | G2 G2 | F E D B, | C4 | G G A B | c2 G2 | A G F D | C4 |]') };
    const ids = (learning: Record<string, typeof learned>) => studentBook({ learning, practice: EMPTY_PRACTICE_LOG, world: null, chartOf: (id) => all[id], dayOf }).pairs.map((p) => p.pair.id);
    const alone = ids({ 'song:air': learned }), beside = ids({ a: learned, 'song:air': learned });
    const twice = alone.filter((id) => !beside.includes(id));
    expect(twice.length).toBeGreaterThan(0);
    expect(twice.map((id) => id.replace('song:air', 'a')).filter((id) => !beside.includes(id))).toEqual([]);
  });

  it('a taught piece is heard, and a piece whose chart is gone asks nothing', () => {
    const world = { flags: [], items: [], met: { oak: { taught: ['a', 'gone'], lastDay: '1999-01-02', visits: 1 } as never }, teacherVisits: [] };
    const book = studentBook({ learning: {}, practice: EMPTY_PRACTICE_LOG, world, chartOf: (id) => charts[id], dayOf });
    expect(exchangeReadout(book, 3)).toMatchObject({ heard: sure, mine: 0, askable: sure });
  });
});
