// Covers core_21.AC28: the phrases found in the books, with their profiles, give each level its band of load.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadLadders } from '../piece/ladders';
import { loadLevelsFile } from '../piece/levels';
import { listCorpus } from '../corpus/corpus';
import { foundPhrases } from './foundPhrases';

const root = join(import.meta.dirname, '../..');
const ladders = loadLadders(join(root, 'content/ladders'));
const levels = loadLevelsFile(join(root, 'content/curriculum/levels.json')).levels;
const gurlitt7 = listCorpus(join(root, 'content/corpus')).filter((p) => p.folder === 'gurlitt-op82-07');

describe('phrases found in the books (core_21 rule 22)', () => {
  it('core_21.AC28 cuts every sure pair of a number, played with both hands and with each hand alone, each with its demand and load', () => {
    const found = foundPhrases(gurlitt7, { ladders, levels });
    expect(found.length).toBeGreaterThan(0);
    expect(new Set(found.map((f) => f.hands))).toEqual(new Set(['both', 'RH', 'LH']));
    for (const f of found) {
      expect(f.piece).toBe('gurlitt-op82-07');
      expect(f.load).toBeGreaterThan(0);
      expect(f.demand['reading']).toBeGreaterThan(0);
      expect(f.bars[1]).toBeGreaterThanOrEqual(f.bars[0]);
    }
    // the right hand alone is never harder than both hands
    const both = found.find((f) => f.hands === 'both')!;
    const rh = found.find((f) => f.hands === 'RH' && f.bars[0] === both.bars[0])!;
    expect(rh.load).toBeLessThanOrEqual(both.load);
  });

  it('core_21.AC28 takes only the numbers it is given (the ones the book check plays)', () => {
    expect(foundPhrases([], { ladders, levels })).toEqual([]);
  });
});
