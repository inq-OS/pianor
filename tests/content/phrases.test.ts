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

const chartOfPiece = (piece: string) => checkPieceFolder(folder, piece, levels).compiled!.chart!;

describe('the grid rule over the shipped pieces (d362)', () => {
  it('core_18.AC2 no pair starts on an even-numbered phrase of its grid: the second and third phrases never pair', () => {
    for (const piece of pieces) {
      const chart = checkPieceFolder(folder, piece, levels).compiled?.chart;
      if (!chart) continue;
      const pickup = chart.bars.length > 1 && chart.bars[0]!.endTick - chart.bars[0]!.startTick < chart.bars[1]!.endTick - chart.bars[1]!.startTick ? 1 : 0;
      for (const pair of pairsOf(chart, piece)) {
        const size = pair.answer.bars.to - pair.answer.bars.from + 1;
        const step = pair.question.bars.from === 0 ? 0 : (pair.question.bars.from - pickup) / size;
        expect(step % 2, `${pair.id}`).toBe(0);
      }
    }
  });

  it('core_18.AC2 fisherman-3 and evening-chords no longer pair bars 3 to 4 with bars 5 to 6', () => {
    for (const piece of ['fisherman-3', 'evening-chords']) {
      expect(pairsOf(chartOfPiece(piece), piece).some((p) => p.question.bars.from === 2), piece).toBe(false);
    }
  });

  it('core_18.AC1 the C major prelude, one figure of broken chords throughout, gives no pair', () => {
    expect(pairsOf(chartOfPiece('bach-prelude-in-c-bwv846'), 'bach-prelude-in-c-bwv846').filter((p) => p.confidence === 'sure')).toEqual([]);
  });

  it('core_18.AC6 the shipped pieces that give pairs never fall below the ratchet (raise it when more do)', () => {
    const giving = pieces.filter((piece) => {
      const chart = checkPieceFolder(folder, piece, levels).compiled?.chart;
      return !!chart && pairsOf(chart, piece).some((p) => p.confidence === 'sure');
    });
    expect(giving.length).toBeGreaterThanOrEqual(56);
  });
});
