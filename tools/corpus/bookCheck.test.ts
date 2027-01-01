// Covers ft_1_59.AC2, ft_1_59.AC3: the books checked as the game plays them.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parseStyleList } from '../../src/core/properties/styles';
import { loadLadders } from '../piece/ladders';
import { loadLevelsFile } from '../piece/levels';
import { chartFromAbc, graceAt } from '../../tests/helpers/charts';
import { BOOK_INDEX_FILE, LOST_GRACE, TORN_STEP, approvalProblems, bookIndex, bookReport, checkBookNumber, findingLines, readBookIndex, type BookCheckContext } from './bookCheck';
import { listCorpus } from './corpus';
import { noLimitsLevel } from './gameNumber';

const root = join(import.meta.dirname, '../..');
const ctx: BookCheckContext = {
  levels: loadLevelsFile(join(root, 'content/curriculum/levels.json')).levels,
  ladders: loadLadders(join(root, 'content/ladders')),
  styles: parseStyleList(JSON.parse(readFileSync(join(root, 'content/pieces/styles.json'), 'utf-8'))),
  runs: 1,
  seed: 1,
};
const tmp = mkdtempSync(join(tmpdir(), 'pianor-books-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const SOURCE = join(root, 'content/corpus/gurlitt-op82/gurlitt-op82-07');
/** Gurlitt's No. 7 copied as `id` into a test book, its ABC changed by `edit`. */
function number(id: string, edit: (abc: string) => string = (abc) => abc) {
  const dir = join(tmp, 't-book', id);
  mkdirSync(dir, { recursive: true });
  cpSync(SOURCE, dir, { recursive: true });
  writeFileSync(join(dir, 'piece.abc'), edit(readFileSync(join(SOURCE, 'piece.abc'), 'utf-8')));
  const meta = JSON.parse(readFileSync(join(SOURCE, 'piece.meta.json'), 'utf-8')) as Record<string, unknown>;
  writeFileSync(join(dir, 'piece.meta.json'), JSON.stringify({ ...meta, id }));
  return listCorpus(tmp).find((p) => p.folder === id)!;
}
const rhLine = (abc: string, edit: (line: string) => string) => abc.split('\n').map((l, i, all) => (all[i - 1] === 'V:RH' ? edit(l) : l)).join('\n');

describe('a book number checked as the game plays it (ft_1_59 slice 1)', () => {
  it('ft_1_59.AC2 plays a number right whole and hand by hand, and keeps its profile and place in the book', () => {
    const checked = checkBookNumber(number('t-01'), ctx);
    expect(checked).toMatchObject({ id: 't-01', book: 't-book', number: 7, verdict: 'plays', reasons: [], fit: { octaves: 0, folded: 0 } });
    expect(checked.profile!.demand['reading-c4']).toBeGreaterThan(0);
    expect(checked.profile!.halfStars).toBeGreaterThanOrEqual(1);
  });

  it('ft_1_59.AC2 fits a number printed above the keys, and plays it', () => {
    // the right hand two octaves up reaches G7, above the 61 keys
    const checked = checkBookNumber(number('t-02', (abc) => rhLine(abc, (l) => l.replace(/([cdefg])(\d?)(?=[ |])/g, "$1''$2"))), ctx);
    expect(checked.fit.octaves).toBe(-1);
    expect(checked.verdict).toBe('plays');
  });

  it('ft_1_59.AC1 a number whose notes stay put has no torn step, and one with a passage moved out of a run is told of it', () => {
    expect(checkBookNumber(number('t-08'), ctx).warnings[TORN_STEP]).toBeUndefined();
    // a number of the corpus with one torn step, checked anew
    const torn = readBookIndex(join(root, 'content/corpus', BOOK_INDEX_FILE)).numbers.find((n) => n.warnings[TORN_STEP] !== undefined)!;
    const piece = listCorpus(join(root, 'content/corpus')).find((p) => p.folder === torn.id)!;
    expect(checkBookNumber(piece, ctx).warnings[TORN_STEP]).toBe(torn.warnings[TORN_STEP]);
  });

  it('core_09.AC125 a printed grace note the game cannot hold is counted, and one before a chord is not lost', () => {
    const graced = (id: string, body: string, tick: number) => {
      const piece = number(id), chart = chartFromAbc(body);
      rmSync(join(piece.dir, id, 'piece.abc'));
      writeFileSync(join(piece.dir, id, 'score.chart.json'), JSON.stringify({ ...chart, graces: [graceAt(tick, 59)] }));
      return checkBookNumber(listCorpus(tmp).find((p) => p.folder === id)!, ctx).warnings[LOST_GRACE];
    };
    expect(graced('t-09', '[ce] c G E | c4 |]', 0)).toBeUndefined();
    // on the second note of a tie there is no key to press after it
    expect(graced('t-10', 'c- c G E | c4 |]', 480)).toBe(1);
  });

  it('ft_1_59.AC3 refuses a number whose printed fingers no hand can play, with the reason, never mending it', () => {
    const checked = checkBookNumber(number('t-03', (abc) => rhLine(abc, (l) => l.replace('!1!c2 !2!d', '[!2!c!2!e]2 !2!d'))), ctx);
    expect(checked).toMatchObject({ verdict: 'refused', refusal: 'lint' });
    expect(checked.reasons[0]).toMatch(/^fingering \(1\): bar 1, beat 1: fingers 2 and 2 cannot play/);
  });

  it('ft_1_59.AC3 refuses a number it cannot read, with the reason', () => {
    const piece = number('t-04', () => 'X:1\nnot music\n');
    expect(checkBookNumber(piece, ctx)).toMatchObject({ verdict: 'refused', refusal: 'read', profile: null });
  });

  it('ft_1_59.AC3 refuses a number the game cannot write as its ABC yet, with the reason', () => {
    const piece = listCorpus(join(root, 'content/corpus')).find((p) => p.folder === 'lemoine-op37-18')!;
    const checked = checkBookNumber(piece, ctx);
    expect(checked).toMatchObject({ verdict: 'refused', refusal: 'write', profile: null });
    expect(checked.reasons[0]).toMatch(/^not written as the game's ABC: /);
  });

  it('ft_1_59.AC3 names what the auto-player found, the bar where it has one', () => {
    const finding = { piece: 'n RH alone', mode: 'wait' as const, kind: 'stall' as const, step: 3, bar: 4, grades: [5], detail: 'nothing left to press' };
    expect(findingLines([finding, { ...finding, bar: null }])).toEqual(['stall in n RH alone (wait), bar 4: nothing left to press', 'stall in n RH alone (wait): nothing left to press']);
  });

  it('ft_1_59.AC2 lints a book with no level limits but the 61 keys, and with the book\'s own fingers', () => {
    const level = noLimitsLevel(ctx.levels);
    expect(level.range).toEqual({ low: 36, high: 96 });
    expect(level.fingerings).toEqual({});
    expect(level.bars.max).toBeGreaterThanOrEqual(1000);
  });

  it('ft_1_59.AC2 reports per book how many numbers play, and why the others do not', () => {
    const index = bookIndex(['t-01', 't-03', 't-04'].map((id) => checkBookNumber(listCorpus(tmp).find((p) => p.folder === id)!, ctx)));
    const report = bookReport(index);
    expect(report).toContain('1 of 3 numbers play and judge right');
    expect(report).toContain('| t-book | 3 | 1 | 1 / 0 / 1 / 0 |');
    expect(report).toContain('- 1 x lint: fingering');
    expect(report).toContain('- t-03: fingering (1)');
  });
});

describe('an approved number (ft_1_59 rule 7)', () => {
  /** Gurlitt's No. 7 as `id`, its tags and repeats as given. */
  const tagged = (id: string, tags: string[], repeats?: string, edit?: (abc: string) => string) => {
    const piece = number(id, edit), path = join(piece.dir, id, 'piece.meta.json');
    const meta = JSON.parse(readFileSync(path, 'utf-8')) as { generator: { params: Record<string, unknown> } };
    const params = { ...meta.generator.params };
    delete params['repeats'];
    writeFileSync(path, JSON.stringify({ ...meta, tags, generator: { ...meta.generator, params: { ...params, ...(repeats ? { repeats } : {}) } } }));
    return piece;
  };
  const CHECKED = ['print-checked'];

  it('ft_1_59.AC8 may be in the game once compared with its print and checked with the notes and repeats it has now', () => {
    const index = bookIndex([checkBookNumber(tagged('a-01', CHECKED), ctx)]);
    expect(approvalProblems(tagged('a-01', CHECKED), index, ctx)).toEqual([]);
    expect(approvalProblems(tagged('a-01', []), index, ctx)).toEqual([expect.stringMatching(/not tagged print-checked/)]);
    expect(approvalProblems(tagged('a-01', CHECKED, '1-2'), index, ctx)).toEqual([expect.stringMatching(/changed since/)]);
    const otherNote = (abc: string) => rhLine(abc, (l) => l.replace('!2!d', '!2!e'));
    expect(approvalProblems(tagged('a-01', CHECKED, undefined, otherNote), index, ctx)).toEqual([expect.stringMatching(/changed since/)]);
  });

  it('ft_1_59.AC8 may not be when the check refuses it, or never saw it', () => {
    const bad = (abc: string) => rhLine(abc, (l) => l.replace('!1!c2 !2!d', '[!2!c!2!e]2 !2!d'));
    const index = bookIndex([checkBookNumber(tagged('a-02', CHECKED, undefined, bad), ctx)]);
    expect(approvalProblems(tagged('a-02', CHECKED, undefined, bad), index, ctx)).toEqual(['refused by the check of the books']);
    expect(approvalProblems(tagged('a-03', CHECKED), index, ctx)).toHaveLength(2);
  });
});

describe('the book index (ft_1_59 slice 1)', () => {
  it('ft_1_59.AC2 orders the index by book and number, and refuses a file of another schema version', () => {
    const one = { id: 'x-2', book: 'x', number: 2, verdict: 'plays' as const, reasons: [], fit: { octaves: 0, folded: 0 }, warnings: {}, notes: null, profile: null };
    const index = bookIndex([one, { ...one, id: 'x-1', number: 1 }, { ...one, id: 'a-9', book: 'a', number: null }]);
    expect(index.numbers.map((n) => n.id)).toEqual(['a-9', 'x-1', 'x-2']);
    expect(bookReport(index)).not.toContain('do not play');
    const path = join(tmp, 'old.index.json');
    writeFileSync(path, JSON.stringify({ schemaVersion: 0, numbers: [] }));
    expect(() => readBookIndex(path)).toThrow(/schema version 2/);
  });

  it('ft_1_59.AC2 holds a verdict for every number of the corpus (npx tsx tools/corpus/book-check-cli.ts writes it)', () => {
    const path = join(root, 'content/corpus', BOOK_INDEX_FILE);
    expect(existsSync(path)).toBe(true);
    const index = readBookIndex(path);
    expect(index.numbers.map((n) => n.id).sort()).toEqual(listCorpus(join(root, 'content/corpus')).map((p) => p.folder).sort());
    expect(index.numbers.every((n) => n.verdict === 'plays' ? n.reasons.length === 0 && n.profile !== null : n.reasons.length > 0)).toBe(true);
  });
});
