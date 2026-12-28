// The lessons the old books' numbers lead to, printed (ft_1_59 rule 12). Usage: npm run books:lessons [-- --book czerny-op599]
// Each number with its one or two lessons (* the book needs it for the first time) and what it holds that no lesson teaches;
// then each lesson with its numbers, and what is missing. The build works the same ties out by itself. About half a minute.
import { bookPlace } from '../../src/core/books/place.ts';
import { numbersOfLessons } from '../../src/core/books/lessonTies.ts';
import type { Chart, PieceMeta } from '../../src/core/chart/index.ts';
import { isStringKey, strings } from '../../src/core/text/strings.ts';
import { checkPieceFolder, listPieceFolders } from '../piece/folder.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { contentStyles } from '../piece/styles.ts';
import { approvedNumbers, gameNumber } from './gameNumber.ts';
import { taughtTopics, tiesByPiece } from './lessonTies.ts';

const at = process.argv.indexOf('--book'), wanted = at >= 0 ? process.argv[at + 1] : undefined;
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const name = (topic: string): string => {
  const key = `lessons.topic.${topic}`;
  return `${topic} ${isStringKey(key) ? strings[key] : ''}`;
};
const pieces: { meta: PieceMeta; chart: Chart }[] = [];
const add = (compiled: { meta?: PieceMeta | null | undefined; chart?: Chart | null | undefined } | null | undefined): void => {
  if (!compiled?.meta || !compiled.chart) return;
  const place = bookPlace(compiled.meta);
  if (place && (wanted === undefined || place.book === wanted)) pieces.push({ meta: compiled.meta, chart: compiled.chart });
};
for (const folder of listPieceFolders('content/pieces')) add(checkPieceFolder('content/pieces', folder, levels).compiled);
const held = new Set(pieces.map((p) => JSON.stringify(bookPlace(p.meta))));
for (const piece of approvedNumbers('content/corpus').filter((p) => wanted === undefined || p.book === wanted)) {
  const made = gameNumber(piece, { levels, styles: contentStyles });
  if (made.ok && made.check.compiled.meta && !held.has(JSON.stringify(bookPlace(made.check.compiled.meta)))) add(made.check.compiled);
}

const ties = tiesByPiece(pieces);
for (const [id, { ties: own, gaps }] of ties) {
  console.log(`${id}: ${own.map((x) => `${x.new ? '*' : ''}${name(x.topic)} ${Math.round(x.share * 100)}%`).join(', ')}${gaps.length > 0 ? `  (no lesson: ${gaps.map((g) => g.gap).join(', ')})` : ''}`);
}
const back = numbersOfLessons([...ties.keys()], [...ties.values()]);
console.log('\nLessons and their numbers');
for (const [topic, ids] of [...back].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))) console.log(`${name(topic)}: ${ids.length}: ${ids.slice(0, 8).join(', ')}`);
const gaps = new Map<string, number>();
for (const { gaps: own } of ties.values()) for (const g of own) gaps.set(g.gap, (gaps.get(g.gap) ?? 0) + 1);
console.log(`\nIn the books with no lesson: ${[...gaps].sort((a, b) => b[1] - a[1]).map(([gap, n]) => `${gap} (${n} numbers)`).join(', ')}`);
console.log(`${ties.size} numbers, ${[...ties.values()].filter((x) => x.ties.length === 0).length} without a lesson; ${back.size} of ${taughtTopics().size} lessons have a number.`);
