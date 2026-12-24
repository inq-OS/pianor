// Covers ft_1_83.AC2: every tune of the band compiles, passes the linter and fits in any band made of its parts.
import { describe, expect, it } from 'vitest';
import { PARTS, partPieceId } from '../../src/core/band/tune';
import { BAND_DIR, checkBandTune, listBandTunes } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');

describe('the tunes of the band', () => {
  it.each(listBandTunes())('ft_1_83.AC2 %s has all its parts, and no two of them clash', (id) => {
    const { pieces, diagnostics } = checkBandTune(BAND_DIR, id, levels);
    expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(pieces.map((p) => p.meta.id)).toEqual(PARTS.map((part) => partPieceId(id, part)));
    // it goes round and round, so it is short
    const bars = pieces[0]!.chart.bars.length;
    expect(bars).toBeGreaterThanOrEqual(8);
    expect(bars).toBeLessThanOrEqual(16);
  });
});
