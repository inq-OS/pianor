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
    // a closing bar printed short is held against the print up to the print's length when the chart lays it whole
    const before = '<note><pitch><step>C</step><octave>5</octave></pitch><duration>8</duration><staff>1</staff></note><backup><duration>8</duration></backup><note><pitch><step>C</step><octave>3</octave></pitch><duration>8</duration><staff>2</staff></note>';
    const whole = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-67-false-rest-dot.xml'), 'utf8').replace(/(<measure number="17"[^>]*>)\n?(<attributes>.*?<\/attributes>)/s, `<measure number="16">$2${before}</measure>$1`), 'closing');
    expect(whole.ok && whole.chart.bars.map((b) => b.endTick - b.startTick)).toEqual([960, 960]);
    if (!whole.ok) throw new Error(whole.reason);
    const c67 = REAL_CASES.find((x) => x.id === 'beyer-101-67-false-rest-dot')!;
    expect(checkCase(c67, whole.chart, whole.marks, (printed) => printed - 16)).toEqual([]);
    expect(() => expectedOnsets('C5')).toThrow('"C5" is not note/length');
  });

  it('ft_Y_04.AC60 a later page drawn to a smaller scale is no lost measure in each of its systems (real: Gurlitt Op. 82 pages 2-3)', () => {
    // page 3 is drawn smaller than page 2, whose width the score's defaults give; no measure was lost there
    const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'gurlitt-82-page-scale.xml'), 'utf8'), 'gurlitt-82-page-scale');
    if (!read.ok) throw new Error(read.reason);
    expect(read.marks.newPages).toEqual([52]);
    expect(read.marks.shortSystems).toBeUndefined();
  });

  it('ft_Y_04.AC61 ft_Y_04.AC62 the courtesy key and the one-staff key are found where Audiveris put them', () => {
    const marks = (id: string) => {
      const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, `${id}.xml`), 'utf8'), id);
      if (!read.ok) throw new Error(read.reason);
      return read.marks;
    };
    // No. 80: the made-up measure 9 is the courtesy key; the system short by 40 before the next key is no lost measure
    expect(marks('beyer-101-80-courtesy-key')).toMatchObject({ courtesyBars: [8] });
    expect(marks('beyer-101-80-courtesy-key').shortSystems).toBeUndefined();
    expect(marks('beyer-101-scale-staff-key').staffKeys).toEqual([2]);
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
