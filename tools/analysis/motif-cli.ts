// How the made pairs keep a motif against the books' phrases at the same demand (core_21 rule 29). Usage:
//   npx tsx tools/analysis/motif-cli.ts [--every 3] [--seed motif] [--self-band off]
// Cuts every sure pair of the corpus numbers the book check plays, keeps the right hand alone where it plays, asks the
// generator for one pair at that pair's demand on the reading, note values and intervals ladders (one hand), and prints
// both sides' motif numbers (`motifSummary`), how alike the two sets are measure by measure (`likeness`, rule 35; only the
// phrases that got a pair) and how many requests found no pair. Every `--every`th phrase is asked.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sliceChart } from '../../src/core/chart/index.ts';
import { furthestReading } from '../../src/core/concepts/index.ts';
import { profileOf } from '../../src/core/difficulty/index.ts';
import { fitToKeyboard } from '../../src/core/import/keyboardFit.ts';
import { handChart, handsOf } from '../../src/core/learn/plan.ts';
import { pairsForPlay } from '../../src/core/phrases/index.ts';
import { parseStyleList } from '../../src/core/properties/styles.ts';
import { motifOf, motifSummary, poolFor, type MotifCounts, type MotifSummary } from '../../src/core/templates/index.ts';
import { BOOK_INDEX_FILE, readBookIndex } from '../corpus/bookCheck.ts';
import { corpusLevels, listCorpus, readCorpusPiece } from '../corpus/corpus.ts';
import { loadLadders } from '../piece/ladders.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { likeness, phraseNumbers, renderLikeness, type PhraseNumbers } from './likeness.ts';
import { loadRepository } from './madePairSheet.ts';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const every = Number(arg('every', '3'));
const seed = arg('seed', 'motif');
const selfBand = arg('self-band', 'on') !== 'off';

const ladders = loadLadders('content/ladders');
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf-8')));
const repo = loadRepository('content/templates');
const plays = new Set(readBookIndex(join('content/corpus', BOOK_INDEX_FILE)).numbers.filter((n) => n.verdict === 'plays').map((n) => n.id));
const corpusLevelTable = corpusLevels(levels);

const books: MotifCounts[] = [];
const made: MotifCounts[] = [];
const served: { book: PhraseNumbers; made: PhraseNumbers }[] = [];
const missed = new Map<string, number>();
let asked = 0;
let seen = 0;
for (const piece of listCorpus('content/corpus').filter((p) => plays.has(p.folder))) {
  const read = readCorpusPiece(piece, corpusLevelTable);
  if (!read.chart) continue;
  const chart = fitToKeyboard(read.chart).chart;
  for (const pair of pairsForPlay(chart, piece.folder)) {
    const passage = sliceChart(chart, pair.question.bars.from, pair.answer.bars.to);
    if (!handsOf(passage).includes('RH')) continue;
    if (seen++ % every !== 0) continue;
    const right = handChart(passage, 'RH');
    const { demand } = profileOf(right, ladders);
    if (!furthestReading(ladders, demand) || !demand.values || !demand.intervals) continue;
    asked++;
    books.push(motifOf(right));
    const request = { ladder: 'values', level: demand.values, levels: { ...demand, hands: 1 }, count: 1, seed: `${seed}-${asked}` };
    const pairs = poolFor(request, { ladders, repo, levels, styles, maxAttempts: 200, selfBand }).pairs;
    if (pairs[0]) {
      made.push(motifOf(pairs[0].chart));
      served.push({ book: phraseNumbers(right), made: phraseNumbers(pairs[0].chart) });
    }
    else missed.set(`values ${demand.values}`, (missed.get(`values ${demand.values}`) ?? 0) + 1);
  }
}

const row = (name: string, key: keyof MotifSummary, b: MotifSummary, m: MotifSummary) => `| ${name} | ${b[key]} | ${m[key]} |`;
const [b, m] = [motifSummary(books), motifSummary(made)];
console.log(`# Motif: the books' right-hand phrases against made pairs at their demand\n`);
console.log(`${asked} phrases asked (every ${every}th of ${seen} with a right hand), ${made.length} served, seed ${seed}, self band ${selfBand ? 'on' : 'off'}.\n`);
console.log('| measure | books | made |\n| --- | --- | --- |');
for (const [name, key] of [['notes a bar', 'notesPerBar'], ['neighbouring bars, same rhythm', 'sameRhythm'], ['bars repeating an earlier shape', 'repeatedShape'], ['a bar played twice in a row', 'playedTwice'], ['leaps stepping back', 'leapsBack'], ['highest note, place in the phrase', 'peakAt']] as const) console.log(row(name, key, b, m));
const lastNote = (of: 'book' | 'made') => (served.reduce((sum, s) => sum + s[of].lastNote[0]!, 0) / Math.max(1, served.length)).toFixed(2);
console.log(`| last note, beats | ${lastNote('book')} | ${lastNote('made')} |`);
if (served.length > 1) console.log(`\n${renderLikeness(likeness(served.map((s) => s.book), served.map((s) => s.made), 1))}`);
if (missed.size > 0) console.log(`\nNo pair: ${[...missed].sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} (${n})`).join(', ')}.`);
