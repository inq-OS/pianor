// Covers ft_1_59.AC14, ft_1_59.AC18 and ft_1_59.AC19: a chapter's name of ours says what is new in the notes there, so it is held to them.
import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import gurlitt from '../../content/books/gurlitt-op82.json';
import { movesOf } from '../../src/core/books/originalBook';
import { semitoneAway } from '../../src/core/books/semitone';
import { bookPlace } from '../../src/core/books/place';
import type { Chart, PieceMeta } from '../../src/core/chart';
import { ORIGINAL_BOOKS } from '../../src/game/originalBooks';
import { listPieceFolders } from '../piece/folder';
import { loadLevelsFile } from '../piece/levels';
import { contentStyles } from '../piece/styles';
import { approvedNumbers, gameNumber } from './gameNumber';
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

/** Numbers printed as one piece with the one before, which the index of the print does not list: Bartók's second book, No. 41. */
const JOINED: Readonly<Record<string, number>> = { 'bartok-for-children-2': 1 };

it('ft_1_59.AC18 a book in the stack has as many numbers as its print, and at least half of them are held', () => {
  for (const { id, numbers } of ORIGINAL_BOOKS) {
    const index = `tools/corpus/books/${id}.index.json`;
    if (existsSync(index)) expect(numbers, id).toBe(Object.keys((JSON.parse(readFileSync(index, 'utf8')) as { numbers: object }).numbers).length + (JOINED[id] ?? 0));
    const held = new Set([...listCorpus('content/corpus').map((p) => `${p.dir}/${p.folder}`), ...listPieceFolders('content/pieces').map((folder) => `content/pieces/${folder}`)]
      .flatMap((folder) => {
        const meta = JSON.parse(readFileSync(`${folder}/piece.meta.json`, 'utf8')) as PieceMeta, place = bookPlace(meta);
        return meta.status === 'approved' && place?.book === id ? [place.number] : [];
      }));
    expect(Math.max(...held), id).toBeLessThanOrEqual(numbers);
    expect(held.size / numbers, id).toBeGreaterThanOrEqual(0.5);
  }
});

it('ft_1_59.AC19 every number of Czerny Op. 599 the book asks for a semitone away has its place there', () => {
  const book = ORIGINAL_BOOKS.find((b) => b.id === 'czerny-op599')!, { levels } = loadLevelsFile('content/curriculum/levels.json');
  const charts = new Map<number, Chart>();
  for (const number of approvedNumbers('content/corpus').filter((p) => p.book === book.id)) {
    const made = gameNumber(number, { levels, styles: contentStyles }), at = made.ok && made.check.compiled.meta ? bookPlace(made.check.compiled.meta) : null;
    if (made.ok && at) charts.set(at.number, made.check.compiled.chart!);
  }
  const asked = [...charts].flatMap(([number, chart]) => (movesOf(book, number)?.by ?? []).map((by) => ({ number, by, chart, there: semitoneAway(chart, by, true) })));
  expect(asked.length).toBeGreaterThan(20);
  expect(asked.filter(({ there }) => there === null).map(({ number, by }) => `${number} ${by}`)).toEqual([]);
  for (const { number, by, chart, there } of asked) {
    // every note the semitone away, but for a passage that would leave the keys there and moves by octaves
    expect(new Set(there!.notes.map((n, i) => (n.midi - chart.notes[i]!.midi - by) % 12 === 0)), `${number}`).toEqual(new Set([true]));
    expect(there!.notes.every((n) => n.midi >= 36 && n.midi <= 96 && Math.abs(n.spelling.alter) < 2), `${number}`).toBe(true);
  }
});
