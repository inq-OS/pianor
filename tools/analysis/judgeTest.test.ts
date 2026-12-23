// Covers the hidden test of a judge of music (core_25 rule 7): the spoiled and harmless copies, the boards, the score, and that
// the old books' own passages seldom hold what the facts call out.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { chartSchema } from '../../src/core/chart/index.ts';
import { parseRates, RARE, ratesOf } from '../../src/core/musicality/index.ts';
import { Random } from '../../src/core/random.ts';
import { listCorpus } from '../corpus/corpus.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { boardAbc, type Mark } from './boardControls.ts';
import { bookPassages, isTuned } from './judgePassages.ts';
import { factsText, judgeBoards, looseAbc, type Passage, parseJudgeKey, RATES_FILE, READ_AT_ONCE, scoreJudge } from './judgeTest.ts';
import { harmless, HARMLESS_KINDS, spoil, SPOIL_KINDS } from './spoils.ts';

let passages: Passage[] = [];
beforeAll(() => {
  // every third piece of the books nothing was tuned on: enough of each kind, in a second or two
  passages = bookPassages(listCorpus('content/corpus').filter((p) => !isTuned(p)).filter((_, i) => i % 3 === 0), loadLevelsFile('content/curriculum/levels.json').levels);
});
const notes = (c: { notes: readonly { tick: number; midi: number; dur: number }[] }) => c.notes.map((n) => `${n.tick}:${n.midi}:${n.dur}`).join(' ');

describe('spoiled and harmless copies (core_25 rule 7)', () => {
  it.each(SPOIL_KINDS)('core_25.AC7 a passage spoiled by "%s" is another, still valid passage of the same bars', (kind) => {
    const made = passages.flatMap((p, i) => { const c = spoil(kind, p.chart, new Random(`${kind}${i}`)); return c ? [{ from: p.chart, to: c }] : []; });
    expect(made.length).toBeGreaterThan(0);
    for (const { from, to } of made.slice(0, 20)) {
      expect(notes(to)).not.toBe(notes(from));
      expect(to.bars).toEqual(from.bars);
      expect(chartSchema.safeParse(to).error?.issues ?? []).toEqual([]);
    }
  });

  it.each(HARMLESS_KINDS)('core_25.AC7 a harmless "%s" copy keeps the tune it was made from', (kind) => {
    const made = passages.flatMap((p, i) => { const c = harmless(kind, p.chart, new Random(`${kind}${i}`)); return c ? [{ from: p.chart, to: c }] : []; });
    expect(made.length).toBeGreaterThan(0);
    for (const { from, to } of made.slice(0, 20)) {
      const by = to.range.high - from.range.high;
      const left = new Set(to.notes.map((n) => `${n.tick}:${n.midi - by}`));
      expect(from.notes.every((n) => left.has(`${n.tick}:${n.midi}`))).toBe(true);
    }
  });
});

describe('the boards (core_25 rule 7)', () => {
  it('core_25.AC8 shows no passage twice on a board, hides what was done, and is read in parts', () => {
    const boards = judgeBoards(passages, { book: 16 }, SPOIL_KINDS, 'test');
    for (const { key, sheets, facts } of boards) {
      expect(new Set(key.tunes.map((t) => t.from)).size).toBe(key.tunes.length);
      expect(parseJudgeKey(JSON.parse(JSON.stringify(key)))).toEqual(key);
      expect(sheets.length).toBe(Math.ceil(key.tunes.length / READ_AT_ONCE));
      expect(sheets.join('\n').match(/^== p\d\d \(book\) ==$/gm)).toHaveLength(key.tunes.length);
      expect(facts.join('\n').match(/^FACTS: /gm)).toHaveLength(key.tunes.length);
      for (const text of [...sheets, ...facts]) for (const t of key.tunes) expect(text).not.toContain(t.from.split(' ')[0]!);
    }
    const [a, b] = boards.map(({ key }) => new Map(key.tunes.map((t) => [t.from, t.done])));
    for (const [from, done] of a!) if (b!.has(from)) expect([done, b!.get(from)].filter((d) => d === 'real')).toHaveLength(1);
    expect(judgeBoards(passages, { book: 16 }, SPOIL_KINDS, 'test')).toEqual(boards);
  });

  it('core_25.AC8 says that a piece is cut, and does not judge the end of the cut', () => {
    const board = (cut: boolean) => judgeBoards(passages.map((p) => ({ ...p, cut })), { book: 16 }, SPOIL_KINDS, 'cut')[0];
    const [cut, whole] = [board(true), board(false)];
    expect(cut.sheets.join('\n').match(/^== p\d\d \(book, cut after its last bar here\) ==$/gm)).toHaveLength(cut.key.tunes.length);
    expect(whole.facts.join('\n')).toMatch(/(open|half)-end/);
    expect(cut.facts.join('\n')).not.toMatch(/(open|half|short)-end/);
  });

  it('core_25.AC5 calls out only what lies in the bars asked for', () => {
    const { chart } = looseAbc('X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\nV:RH clef=treble\nV:RH\nc e g e | f d B d | c e g e | d f a2 |]');
    expect(factsText(chart!)).toContain('open-end');
    expect(factsText(chart!, undefined, undefined, [0, 1])).toContain('LOOK AGAIN: nothing found');
  });

  it('core_25.AC8 says so when too few passages can be spoiled', () => {
    expect(() => judgeBoards(passages.slice(0, 5), { book: 16 }, SPOIL_KINDS, 'test')).toThrow(/only \d+ of 16 book passages/);
  });

  it('core_25.AC9 counts good tunes passed and spoiled ones caught, and leaves an unmarked tune out', () => {
    const tune = (id: string, done: 'real' | 'key' | 'clash' | 'late') => ({ id, from: id, style: 'book', done });
    const key = { schemaVersion: 1 as const, board: 'b', tunes: [tune('p01', 'real'), tune('p02', 'key'), tune('p03', 'clash'), tune('p04', 'late'), tune('p05', 'late')] };
    const marks = new Map<string, Mark>([['p01', 'fine'], ['p02', 'weak'], ['p03', 'refuse'], ['p04', 'fine']]);
    expect(scoreJudge([{ key, marks }])).toMatchObject({ good: 2, passed: 1, kept: 2, spoiled: 2, caught: 1, refused: 1, unmarked: 1 });
  });
});

describe('the facts against real music (core_25 rules 5 and 6)', () => {
  it('core_25.AC6 a book the limits were not tuned on seldom rubs, hangs or leaves its key', () => {
    const { share } = ratesOf(passages.map((p) => p.chart));
    for (const kind of ['grind', 'hanging', 'foreign'] as const) expect(share[kind], kind).toBeLessThan(2 * RARE);
  });

  it('the kept rates parse, and a loose ABC tune gets its facts', () => {
    const rates = parseRates(JSON.parse(readFileSync(RATES_FILE, 'utf8')));
    const abc = boardAbc(passages[0]!.chart)!;
    const { chart, errors } = looseAbc(abc);
    expect(errors).toEqual([]);
    expect(factsText(chart!, rates)).toMatch(/^FACTS: \d+ bars/);
    expect(looseAbc('K:C\nc d')).toMatchObject({ chart: null });
  });
});
