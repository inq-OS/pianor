// Covers ft_Y_04.AC70 on real scores: how many planted misreadings the near copies name, and how seldom a real bar is one.
import { expect, it } from 'vitest';
import type { Chart } from '../../src/core/chart/index.ts';
import { diatonicIndex, spellingToMidi, STEPS } from '../../src/core/chart/pitch.ts';
import { printedBar } from '../../src/core/chart/shortBars.ts';
import { nearCopies } from '../../src/core/import/nearCopies.ts';
import { Random } from '../../src/core/random.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { corpusLevels, listCorpus, readCorpusPiece } from './corpus.ts';

/** The chart with one note read a step too high or too low, and that note's bar. */
function misread(chart: Chart, random: Random): { chart: Chart; bar: number; track: string } {
  const at = Math.floor(random.next() * chart.notes.length);
  const note = chart.notes[at]!;
  const index = diatonicIndex(note.spelling) + (random.chance(0.5) ? 1 : -1);
  const spelling = { step: STEPS[((index % 7) + 7) % 7]!, alter: 0 as const, octave: Math.floor(index / 7) };
  return { chart: { ...chart, notes: chart.notes.map((n, i) => (i === at ? { ...n, spelling, midi: spellingToMidi(spelling) } : n)) }, bar: note.bar, track: note.track };
}

it('ft_Y_04.AC70 names a good third of the notes misread by a step, and few of the bars of a book as it stands', () => {
  const levels = corpusLevels(loadLevelsFile('content/curriculum/levels.json').levels);
  const charts = listCorpus('content/corpus').filter((_, i) => i % 4 === 0).flatMap((p) => readCorpusPiece(p, levels).chart ?? []);
  const random = new Random('misread');
  // each score as it stands is searched once: the search is what takes this test its time
  const asItStands = new Map(charts.map((c) => [c, nearCopies(c)]));
  const points = (c: Chart, track: string, bar: number) => (asItStands.get(c) ?? nearCopies(c)).some((n) => n.track === track && [n.bar, ...n.copies].includes(printedBar(c, bar)));
  // four a score: with one, the share moves by a tenth from seed to seed
  const planted = charts.flatMap((c) => Array.from({ length: 4 }, () => ({ c, read: misread(c, random) })));
  const named = planted.filter(({ c, read }) => points(read.chart, read.track, read.bar) && !points(c, read.track, read.bar));
  const bars = charts.reduce((sum, c) => sum + new Set(c.notes.map((n) => `${n.track} ${n.bar}`)).size, 0);
  expect(charts.length).toBeGreaterThan(80);
  expect(named.length / planted.length).toBeGreaterThan(0.35);
  expect([...asItStands.values()].reduce((sum, found) => sum + found.length, 0) / bars).toBeLessThan(0.03);
}, 120_000);
