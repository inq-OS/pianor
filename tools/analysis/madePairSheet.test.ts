// Covers core_21.AC13 and AC14.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { levelsFileSchema } from '../../src/core/chart';
import { parseStyleList } from '../../src/core/properties/styles';
import { ABCJS_SRI, ABCJS_URL } from '../board/board';
import { loadLadders } from '../piece/ladders';
import { loadVoices } from '../voices/files';
import { BOARD_MAX_REFUSED, FOUND_LOADS_FILE, loadFoundLoads, loadRepository, madePairBoardData, madePairsAtEveryLevel, madePairSheetData, renderMadePairBoard, renderMadePairSheet } from './madePairSheet';

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const { levels } = levelsFileSchema.parse(json('content/curriculum/levels.json'));
const styles = parseStyleList(json('content/pieces/styles.json'));
const all = loadLadders('content/ladders');

describe('the made-pair sheet (core_21.AC13)', () => {
  it('core_21.AC13 holds every level asked with the pairs made of those asked, each with its sound, its checks and what it is made of', () => {
    const intervals = all.filter((l) => l.id === 'intervals');
    const data = madePairSheetData(intervals, loadRepository('content/templates'), levels, styles, { asked: 2, shown: 1, seed: 'sheet' }, all);
    expect(data.map((l) => l.level)).toEqual(intervals[0]!.levels.map((l) => l.level));
    const step = data.find((l) => l.level === 2)!;
    expect(step).toMatchObject({ ladder: 'intervals', made: 2, asked: 2 });
    expect(step.shown).toHaveLength(1);
    const pair = step.shown[0]!;
    expect(pair.notes.length).toBeGreaterThan(4);
    expect(pair.abc).not.toMatch(/^[TQX]:/m);
    expect(pair.checks[0]).toMatch(/^shows intervals level 2/);
    expect(pair.madeOf).toMatch(/^qa-/);
    const none = data.find((l) => l.level === 1)!;
    expect(none.made).toBe(0);
    expect(none.refused.length).toBeGreaterThan(0);
    const page = renderMadePairSheet(data);
    expect(page).toContain(`src="${ABCJS_URL}" integrity="${ABCJS_SRI}"`);
    expect(page.match(/<\/script>/g)).toHaveLength(3);
  }, 180_000);

  it('core_21.AC14 the by-ear board spreads its pairs over the levels served, one a level, the same for the same seed, with the refusal mark it holds them to', () => {
    const asking = all.filter((l) => l.id === 'intervals' || l.id === 'reading-c5');
    const repo = loadRepository('content/templates');
    // drawn unheld: the board's spread over the levels is what is checked, and a held draw is three times the work
    const board = madePairBoardData(asking, repo, levels, styles, { size: 6, seed: 'board', selfBand: false }, all);
    expect(board).toHaveLength(6);
    expect(new Set(board.map((p) => `${p.ladder} ${p.level}`)).size).toBe(6);
    expect(new Set(board.map((p) => p.ladder))).toEqual(new Set(['intervals', 'reading-c5']));
    expect(madePairBoardData(asking, repo, levels, styles, { size: 6, seed: 'board', selfBand: false }, all).map((p) => p.abc)).toEqual(board.map((p) => p.abc));
    const page = renderMadePairBoard(board, 'board');
    expect(page).toContain(`"maxRefused":${BOARD_MAX_REFUSED}`);
    expect(page).toContain('Sounds fine');
    expect(page).toContain('made by the phrase generator');
    expect(page).toContain(`"label":"${board[0]!.ladder} ${board[0]!.level}: `);
    expect(page.match(/<\/script>/g)).toHaveLength(3);
  }, 180_000);

  it('ft_1_70.AC1 a board drawn in a voice holds the same levels as a plain one, with other tunes', () => {
    const values = all.filter((l) => l.id === 'values').map((l) => ({ ...l, levels: l.levels.filter((at) => at.level === 3 || at.level === 8) }));
    const draw = (voice?: ReturnType<ReturnType<typeof loadVoices>['get']>) => madePairsAtEveryLevel(values, loadRepository('content/templates'), levels, styles, { seed: 'voice', ...(voice ? { voice } : {}) }, all);
    const [plain, voiced] = [draw(), draw(loadVoices().get('fisherman'))];
    expect(voiced.map((p) => p.level)).toEqual([3, 8]);
    expect(plain.map((p) => p.level)).toEqual([3, 8]);
    const tune = (board: typeof plain) => board.map((p) => p.chart.notes.map((n) => [n.tick, n.midi]));
    expect(tune(voiced)).not.toEqual(tune(plain));
  }, 180_000);
});

describe('the found loads the tools hold made pairs to (core_21.AC28)', () => {
  it('core_21.AC28 reads the committed file, read with the estimator, and says which file is broken', () => {
    const found = loadFoundLoads(FOUND_LOADS_FILE)!;
    expect(found.scorer).toBe('estimator');
    expect(found.phrases.length).toBeGreaterThan(1000);
    const dir = mkdtempSync(join(tmpdir(), 'pianor-found-'));
    expect(loadFoundLoads(join(dir, 'none.json'))).toBeUndefined();
    writeFileSync(join(dir, 'old.json'), JSON.stringify({ schemaVersion: 0, scorer: 'estimator', phrases: [] }));
    expect(() => loadFoundLoads(join(dir, 'old.json'))).toThrow(/old\.json/);
  });
});
