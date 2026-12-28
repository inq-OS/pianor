/** The lessons the numbers of the old teaching books lead to (ft_1_59 rule 12), for the build and the report: the table and the lessons read from `content/`. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { lessonTies, loadLessonTies, type LessonTieTable, type NumberTies } from '../../src/core/books/lessonTies.ts';
import { numberFacts } from '../../src/core/books/numberFacts.ts';
import { bookPlace } from '../../src/core/books/place.ts';
import type { Chart, PieceMeta } from '../../src/core/chart/index.ts';

const ROOT = join(import.meta.dirname, '../..');
export const LESSON_TIES_FILE = 'content/books/lesson-ties.json';
const LESSONS_DIR = 'content/lessons';

const json = (path: string): unknown => JSON.parse(readFileSync(resolve(ROOT, path), 'utf-8'));

/** The topics that have a lesson, from the lesson files. */
export function taughtTopics(): ReadonlySet<string> {
  const files = readdirSync(join(ROOT, LESSONS_DIR)).filter((f) => f.endsWith('.json') && f !== 'catalog.json');
  return new Set(files.map((f) => (json(`${LESSONS_DIR}/${f}`) as { topic: string }).topic));
}

export const readLessonTies = (): LessonTieTable => loadLessonTies(json(LESSON_TIES_FILE), taughtTopics());

/** The ties of every piece that is a number of an old book, by piece id; each book is read in print order, one number of it once. */
export function tiesByPiece(pieces: readonly { meta: PieceMeta; chart: Chart }[], table = readLessonTies()): Map<string, NumberTies> {
  const books = new Map<string, { id: string; number: number; part: number; chart: Chart }[]>();
  for (const { meta, chart } of pieces) {
    const place = bookPlace(meta);
    if (place) books.set(place.book, [...(books.get(place.book) ?? []), { id: meta.id, number: place.number, part: place.part, chart }]);
  }
  const found = new Map<string, NumberTies>();
  for (const numbers of books.values()) {
    numbers.sort((a, b) => a.number - b.number || a.part - b.part);
    const ties = lessonTies(numbers.map((n) => numberFacts(n.chart)), table, numbers.map((n) => n.number));
    numbers.forEach((n, i) => found.set(n.id, ties[i]!));
  }
  return found;
}
