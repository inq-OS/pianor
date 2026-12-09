// Every shipped piece is cut into phrases and paired without error (core_18.AC6).
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pairsOf, phrasesOf } from '../../src/core/phrases';
import { loadLevelsFile } from '../../tools/piece/levels';
import { checkPieceFolder } from '../../tools/piece/folder';

const root = join(import.meta.dirname, '../..');
const folder = join(root, 'content/pieces');
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
const pieces = readdirSync(folder, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

describe('phrases and pairs of the shipped pieces', () => {
  it.each(pieces)('core_18.AC6 cuts and pairs %s', (piece) => {
    const chart = checkPieceFolder(folder, piece, levels).compiled?.chart;
    if (!chart) return; // a piece that does not compile fails its own test in pieces.test.ts
    const phrases = phrasesOf(chart, piece);
    for (const p of phrases) expect(p.bars.from).toBeLessThanOrEqual(p.bars.to);
    for (const pair of pairsOf(chart, piece)) expect(pair.question.bars.to + 1).toBe(pair.answer.bars.from);
  });
});
