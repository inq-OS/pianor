// Covers ft_1_83.AC2: every tune of the band compiles, passes the linter and fits in any band made of its parts.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOTHS, PARTS, partPieceId } from '../../src/core/band/tune';
import { BAND_DIR, checkBandTune, listBandTunes } from '../../tools/piece/band';
import { readCheckInputs } from '../../tools/analysis/autoplayInputs';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');

describe('the tunes of the band', () => {
  it.each(listBandTunes())('ft_1_83.AC2 %s has all its parts and its tune with the chords, and no two of them clash', (id) => {
    const { pieces, diagnostics } = checkBandTune(BAND_DIR, id, levels);
    expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(pieces.map((p) => p.meta.id)).toEqual([...PARTS, ...BOTHS].map((part) => partPieceId(id, part)));
    // it goes round and round, so it is short (a pick-up aside)
    const { bars: all } = pieces[0]!.chart, length = (bar: (typeof all)[number]) => bar.endTick - bar.startTick;
    const bars = all.length - (length(all[0]!) < length(all[1]!) ? 1 : 0);
    expect(bars).toBeGreaterThanOrEqual(8);
    expect(bars).toBeLessThanOrEqual(16);
  });

  it('a tune.meta.json that cannot be read is told with its file, and stops no other tune', () => {
    const dir = mkdtempSync(join(tmpdir(), 'band-'));
    mkdirSync(join(dir, 'broken'));
    writeFileSync(join(dir, 'broken', 'tune.abc'), 'X:1\n');
    writeFileSync(join(dir, 'broken', 'tune.meta.json'), '{ "id": "broken", }');
    expect(checkBandTune(dir, 'broken', levels)).toMatchObject({ pieces: [], diagnostics: [{ severity: 'error', file: 'broken/tune.meta.json', message: expect.stringContaining('not JSON') as string }] });
    // and the auto-player names it among what it could not play
    expect(readCheckInputs([dir])).toMatchObject({ pieces: [], refused: [{ id: 'broken' }] });
  });
});
