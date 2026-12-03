// Covers ft_1_50.AC5.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import ladderJson from '../../content/challenge/ladder.json';
import { difficultyOf } from '../../src/core/piece/difficulty';
import { fitsRung, parseLadder } from '../../src/core/piece/ladder';
import { loadLevelsFile } from '../piece/levels';
import { regenerate } from './index';
import { generateForRung } from './rung';
import { melodiesOf, sharesWindow, windowKeys } from './similarity';

const ladder = parseLadder(ladderJson);
const { levels } = loadLevelsFile(join(__dirname, '../../content/curriculum/levels.json'));
const context = { levels, ladder };

describe('generating to a rung', () => {
  for (const rung of [1, 2, 3, 4]) {
    it(`gives only drafts that fit rung ${rung}, the same for the same seed (ft_1_50.AC5)`, () => {
      const made = generateForRung({ rung, seed: 7, count: 3 }, context);
      expect(made).toHaveLength(3);
      expect(new Set(made.map((m) => m.abc)).size).toBe(3);
      for (const m of made) {
        const chart = m.check.compiled.chart!;
        expect(fitsRung(chart, difficultyOf(chart), ladder, rung)).toEqual({ fits: true });
        expect(m.check.diagnostics).toEqual([]);
        expect(JSON.parse(m.metaJson).status).toBe('draft');
      }
      expect(generateForRung({ rung, seed: 7, count: 3 }, context).map((m) => m.abc)).toEqual(made.map((m) => m.abc));
    }, 60_000);
  }

  it('a two-hand draft can be made again from its meta file', () => {
    const [made] = generateForRung({ rung: 3, seed: 7, count: 1 }, context);
    const meta = JSON.parse(made!.metaJson);
    expect(meta.hands).toEqual(['RH', 'LH']);
    expect(regenerate(meta, context).abc).toBe(made!.abc);
  });

  it('a two-hand draft is titled as both hands', () => {
    const [made] = generateForRung({ rung: 3, seed: 7, count: 1 }, context);
    const meta = JSON.parse(made!.metaJson);
    expect(meta.title).toContain('both hands');
    expect(meta.titles.et).toContain('mõlemad käed');
  });

  it('keeps no near copies: no two drafts share eight right-hand notes (ft_1_50.AC5)', () => {
    const made = generateForRung({ rung: 3, seed: 7, count: 12 }, context);
    const tunes = made.map((m) => melodiesOf(m.check.compiled.chart!)[0]!);
    tunes.forEach((tune, i) => expect(sharesWindow(tune, new Set(tunes.slice(0, i).flatMap((t) => [...windowKeys(t)])))).toBe(false));
  }, 60_000);

  it('says what it cannot reach (ft_1_50.AC5)', () => {
    expect(() => generateForRung({ rung: 5, seed: 7, count: 1, tries: 40 }, context)).toThrow(/rung 5.*(independentHands|score)/s);
    expect(() => generateForRung({ rung: 9, seed: 7, count: 1 }, context)).toThrow(/no rung 9/);
  }, 60_000);
});
