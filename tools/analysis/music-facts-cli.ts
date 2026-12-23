// The facts of written music for a judge of it (core_25 rule 6, the judge-music skill). Usage:
//   npx tsx tools/analysis/music-facts-cli.ts <piece folder | .abc | .chart.json> [--bars 9-16] [--style folk]
// Prints each bar's chords, each tune note against them, and the places worth a second look with how often real music has one:
// the old books, or another style of content/bank/musicality-rates.json. Bars are numbered as printed (a pick-up is 0), and
// `--bars` shows some of them, read in their place in the whole piece.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseChart, type Chart } from '../../src/core/chart/index.ts';
import { firstPrintedBar } from '../../src/core/chart/time.ts';
import { FACTS_LEGEND, parseRates } from '../../src/core/musicality/index.ts';
import { corpusLevels, readCorpusPiece } from '../corpus/corpus.ts';
import { OPEN_SCORE_FILE } from '../corpus/openImport.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { factsText, looseAbc, RATES_FILE } from './judgeTest.ts';

const args = process.argv.slice(2);
const after = (name: string) => (args.includes(name) ? (args[args.indexOf(name) + 1] ?? '') : undefined);
const [asked, style] = [after('--bars'), after('--style')];
const path = args.find((a, i) => !a.startsWith('--') && !['--bars', '--style'].includes(args[i - 1] ?? ''));
const rates = parseRates(JSON.parse(readFileSync(RATES_FILE, 'utf8')));
const usage = (why: string): never => {
  console.error(`${why}\nusage: music-facts-cli.ts <piece folder | .abc | .chart.json> [--bars 9-16] [--style ${Object.keys(rates.styles).join('|')}]`);
  process.exit(2);
};
if (!path || !existsSync(path)) usage(`no such piece: ${path ?? '(none named)'}`);
if (style !== undefined && !rates.styles[style]) usage(`no rates for the style "${style}"`);

function chartOf(from: string): { chart: Chart | null; errors: string[] } {
  if (statSync(from).isDirectory()) {
    const dir = resolve(from);
    const file = existsSync(join(dir, 'piece.abc')) ? ('piece.abc' as const) : OPEN_SCORE_FILE;
    return readCorpusPiece({ book: basename(dirname(dir)), folder: basename(dir), dir: dirname(dir), file }, corpusLevels(loadLevelsFile('content/curriculum/levels.json').levels));
  }
  const text = readFileSync(from, 'utf8');
  if (from.endsWith('.abc')) return looseAbc(text);
  const read = parseChart(JSON.parse(text));
  return read.ok ? { chart: read.chart, errors: [] } : { chart: null, errors: read.errors };
}

const { chart, errors } = chartOf(path!);
if (!chart) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const [first, last] = [firstPrintedBar(chart), firstPrintedBar(chart) + chart.bars.length - 1];
const range = asked === undefined ? [first, last] : (/^(\d+)-(\d+)$/.exec(asked) ?? []).slice(1).map(Number);
const [from, to] = [range[0] ?? NaN, range[1] ?? NaN];
if (!(from >= first && to <= last && from <= to)) usage(`the piece has bars ${first} to ${last}`);
console.log(`${FACTS_LEGEND}\n\n${factsText(chart, rates, style, [from - first, to - first])}`);
