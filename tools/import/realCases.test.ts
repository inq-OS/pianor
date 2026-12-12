import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { musicXmlToChart } from '../../src/core/import/musicxml.ts';
import { REAL_CASES, REAL_CASE_DIR, checkCase, expectedOnsets } from './realCases.ts';

describe('importer faults kept as real cases (ft_Y_04.AC55)', () => {
  it('reads a printed hand bar as onsets', () => {
    expect(expectedOnsets('A4/4 r/4 C5+A4/8 E5/2.')).toEqual(['0 A4 480', '480 r 480', '960 A4+C5 240', '1200 E5 1440']);
    // rests side by side are one silence, and an empty bar is silent throughout
    expect(expectedOnsets('A4/4 r/4 r/8 r/8')).toEqual(['0 A4 480', '480 r 960']);
    expect(expectedOnsets('', 1440)).toEqual(['0 r 1440']);
  });

  it('names what differs: a wrong bar, a bar the reading lacks, a hold that is missing, a sharp', () => {
    const c = REAL_CASES.find((x) => x.id === 'beyer-101-60-split-staves')!;
    const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, `${c.id}.xml`), 'utf8'), c.id);
    if (!read.ok) throw new Error(read.reason);
    const wrong = { ...c, held: 'an 8va sign', bars: { 8: { rh: 'A#4/4 r/2' }, 30: { lh: 'C4/4' } } };
    expect(checkCase(wrong, read.chart, read.marks, (printed) => c.excerptBars.indexOf(printed))).toEqual([
      expect.stringMatching(/^not held for "an 8va sign" \(/),
      'bar 8 rh: print [0 A#4 480, 480 r 960], read [0 A4 480, 480 r 960]',
      'bar 30 lh: print [0 C4 480], read [(no such bar)]',
    ]);
    expect(() => expectedOnsets('C5')).toThrow('"C5" is not note/length');
  });

  for (const c of REAL_CASES) {
    it(`${c.id}: the stored Audiveris reading of the real print comes out as printed (${c.fault})`, () => {
      for (const ext of ['png', 'xml']) expect(existsSync(join(REAL_CASE_DIR, `${c.id}.${ext}`)), `${c.id}.${ext}`).toBe(true);
      const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, `${c.id}.xml`), 'utf8'), c.id);
      if (!read.ok) throw new Error(read.reason);
      expect(read.chart.bars.length).toBe(c.excerptBars.length);
      expect(checkCase(c, read.chart, read.marks, (printed) => c.excerptBars.indexOf(printed))).toEqual([]);
    });
  }
});
