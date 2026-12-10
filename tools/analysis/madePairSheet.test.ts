// Covers core_21.AC13.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { levelsFileSchema } from '../../src/core/chart';
import { parseStyleList } from '../../src/core/properties/styles';
import { ABCJS_SRI, ABCJS_URL } from '../board/board';
import { loadLadders } from '../piece/ladders';
import { loadRepository, madePairSheetData, renderMadePairSheet } from './madePairSheet';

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
  }, 60_000);
});
