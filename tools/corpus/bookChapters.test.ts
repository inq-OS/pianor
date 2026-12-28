// Covers ft_1_59.AC14: a chapter's name of ours says what is new in the notes there, so it is held to them.
import { expect, it } from 'vitest';
import gurlitt from '../../content/books/gurlitt-op82.json';
import type { Chart } from '../../src/core/chart';
import { loadLevelsFile } from '../piece/levels';
import { corpusLevels, listCorpus, readCorpusPiece } from './corpus';

it('ft_1_59.AC14 each chapter of Gurlitt Op. 82 starts where its name first holds', () => {
  const levels = corpusLevels(loadLevelsFile('content/curriculum/levels.json').levels);
  const charts = listCorpus('content/corpus').filter((p) => p.folder.startsWith('gurlitt-op82-'))
    .map((p) => ({ number: Number(/^gurlitt-op82-(\d+)/.exec(p.folder)![1]), chart: readCorpusPiece(p, levels).chart! }));
  const first = (has: (chart: Chart) => boolean) => Math.min(...charts.filter(({ chart }) => has(chart)).map(({ number }) => number));
  const lasts = (...shares: number[]) => (chart: Chart) => chart.notes.some((n) => shares.includes(n.dur / chart.ppq));
  expect({
    // both hands in the treble clef up to here
    bass: first((c) => c.tracks.some((t) => t.clef === 'bass')), keys: first((c) => c.notes.some((n) => n.spelling.alter !== 0)),
    shorter: Math.min(first(lasts(1 / 4)), first(lasts(1 / 3))), grace: first((c) => (c.graces ?? []).length > 0),
  }).toEqual(Object.fromEntries(gurlitt.chapters.filter((c) => !['treble', 'last'].includes(c.id)).map((c) => [c.id, c.from])));
});
