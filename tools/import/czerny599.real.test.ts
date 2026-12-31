import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { musicXmlToChart } from '../../src/core/import/musicxml.ts';
import { bareBars, lostMeasures, overlongBars } from '../corpus/bookImport.ts';
import { REAL_CASE_DIR } from './realCases.ts';

/**
 * Importer fixes met on Czerny Op. 599 (typeset edition, IMSLP 856415, CC0), each on the real reading Audiveris 5.11.0 made
 * of the page crop (`tests/fixtures/import/scans/czerny-599-NN.png`, read by the `audiveris.yml` job), stored whole
 * (`tests/fixtures/musicxml/real/czerny-599-NN-*.xml`). Before these, the fixes were tested on made-up scores only. What
 * the print says is checked where it is plain from the picture: No. 1's bars are all whole 4/4 bars, the right hand's
 * first a whole note and the left hand's two halves.
 */
const read = (name: string) => {
  const result = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, `${name}.xml`), 'utf8'), name);
  if (!result.ok) throw new Error(result.reason);
  return result;
};
const warned = (name: string, part: string) => read(name).warnings.some((w) => w.includes(part));

describe('Czerny Op. 599 as Audiveris read it (ft_Y_04.AC35, AC40, AC43, AC45, AC46, AC47, AC48)', () => {
  it('ft_Y_04.AC47 No. 1: a part whose divisions are 0 keeps the lengths the print has', () => {
    const { chart } = read('czerny-599-01-divisions-zero');
    expect(warned('czerny-599-01-divisions-zero', 'divisions of 0')).toBe(true);
    expect(chart.bars.map((b) => b.endTick - b.startTick)).toEqual(Array<number>(9).fill(1920));
    const bar1 = chart.notes.filter((n) => n.tick < 1920).map((n) => [n.track, n.tick, n.dur]);
    expect(bar1).toContainEqual(['p1s1', 0, 1920]);
    expect(bar1).toContainEqual(['p2s1', 0, 960]);
    expect(bar1).toContainEqual(['p2s1', 960, 960]);
  });

  it('ft_Y_04.AC40 No. 15: figures of three plain eighths back to back past the bar are read as triplets', () => {
    expect(warned('czerny-599-15-triplets-past-bar', "back to back past the bar's end read as triplets")).toBe(true);
  });

  it('ft_Y_04.AC35 Nos 31 and 63: figures of three plain notes that overlap the next are read as triplets', () => {
    expect(warned('czerny-599-31-overlapping-triplets', 'overlap the next read as triplets')).toBe(true);
    expect(warned('czerny-599-63-lost-measure', 'overlap the next read as triplets')).toBe(true);
  });

  it('ft_Y_04.AC43 No. 45: an empty measure between the end of a repeat and the start of the next is taken out', () => {
    expect(warned('czerny-599-45-empty-measure-seam', 'empty measures between two repeats taken out')).toBe(true);
  });

  it('ft_Y_04.AC46 Nos 52, 63 and 77: the bar where the printed measure number skips is marked as a measure the reader lost', () => {
    expect(read('czerny-599-52-lost-measure').marks.numberGaps).toEqual([3]);
    expect(read('czerny-599-63-lost-measure').marks.numberGaps).toEqual([11]);
    expect(read('czerny-599-77-lost-measure').marks.numberGaps).toEqual([4]);
  });

  it('ft_Y_04.AC45 ft_Y_04.AC48 No. 76: ties onto marked notes are slurs, and a system read as two one-staff parts is one piano part', () => {
    expect(warned('czerny-599-76-tie-or-slur', 'ties onto a note with a staccato, accent or fermata read as slurs')).toBe(true);
    expect(warned('czerny-599-76-tie-or-slur', 'a system read as two one-staff parts joined into the piano part')).toBe(true);
  });
});

describe('what a book import holds back in the same readings (core_08.AC27, rule 22)', () => {
  const chartOf = (name: string) => read(name);

  it('a reading with a bar longer than the meter is counted, so the number is held (the reader folded two bars or a triplet wrong)', () => {
    for (const name of ['czerny-599-15-triplets-past-bar', 'czerny-599-31-overlapping-triplets', 'czerny-599-52-lost-measure', 'czerny-599-63-lost-measure', 'czerny-599-76-tie-or-slur', 'czerny-599-77-lost-measure']) {
      expect(overlongBars(chartOf(name).chart), name).toBeGreaterThan(0);
    }
    // the print of No. 1 has none: a whole number read right is never held for a long bar
    expect(overlongBars(chartOf('czerny-599-01-divisions-zero').chart)).toBe(0);
  });

  it('a hand with no note or rest for a while in a bar is a note the reader lost', () => {
    for (const name of ['czerny-599-15-triplets-past-bar', 'czerny-599-52-lost-measure', 'czerny-599-63-lost-measure']) {
      const { chart, marks } = chartOf(name);
      expect(bareBars(chart, marks.sectionEnds).length, name).toBeGreaterThan(0);
    }
  });

  it('measure numbers that skip count as measures the reader lost', () => {
    for (const name of ['czerny-599-52-lost-measure', 'czerny-599-63-lost-measure', 'czerny-599-77-lost-measure']) {
      const { chart, marks } = chartOf(name);
      expect(lostMeasures({ bars: [0, chart.bars.length - 1] }, { numberGaps: marks.numberGaps ?? [] }), name).toBeGreaterThan(0);
    }
  });
});

describe('an open score file with a fault of its own', () => {
  it('ft_Y_04.AC3 one slur number open in both staves at once: each end belongs to the start in its own voice', () => {
    // real: the open file of Beyer Op. 101 No. 60 numbers every slur 1; the print has one curve in each hand here
    const { chart, warnings } = read('beyer-101-60-one-slur-number');
    const at = (tick: number) => `${chart.bars.findIndex((b) => tick < b.endTick) + 1}+${(tick - chart.bars.find((b) => tick < b.endTick)!.startTick) / 480}`;
    expect(chart.slurs?.map((s) => [chart.tracks.find((t) => t.id === s.track)!.hand, at(s.startTick), at(s.endTick)])).toEqual([['RH', '1+0', '4+2'], ['LH', '2+0', '4+1']]);
    expect(warnings.filter((w) => w.includes('slur'))).toEqual([]);
  });
});
