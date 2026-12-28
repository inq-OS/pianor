// The facts of written music for a judge of it (core_25 rule 6, the judge-music skill). Usage:
//   npx tsx tools/analysis/music-facts-cli.ts <piece folder | .abc | .chart.json> [--bars 9-16] [--style jazz] [--chords "Dm7 | G7 | C6 | %"]
// Prints each bar's chords, each tune note against them, and the places worth a second look with how often real music has one:
// the old books, or the style named, by whose own rules the notes are read (`STYLES`). The chords are the ones written with the
// piece (`chords` in its meta file, or `--chords`, one bar for each whole bar), else the ones that explain the notes best. Bars
// are numbered as printed (a pick-up is 0), and `--bars` shows some of them, read in their place in the whole piece.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseChart, type Chart } from '../../src/core/chart/index.ts';
import { barsNumbered, printedNumbers } from '../../src/core/chart/shortBars.ts';
import { FACTS_LEGEND, parseRates, readMusic, STYLES } from '../../src/core/musicality/index.ts';
import { corpusLevels, readCorpusPiece } from '../corpus/corpus.ts';
import { OPEN_SCORE_FILE } from '../corpus/openImport.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { factsText, looseAbc, RATES_FILE } from './judgeTest.ts';

const args = process.argv.slice(2);
const after = (name: string) => (args.includes(name) ? (args[args.indexOf(name) + 1] ?? '') : undefined);
const [asked, style, chords] = [after('--bars'), after('--style'), after('--chords')];
const path = args.find((a, i) => !a.startsWith('--') && !['--bars', '--style', '--chords'].includes(args[i - 1] ?? ''));
const rates = parseRates(JSON.parse(readFileSync(RATES_FILE, 'utf8')));
const styles = [...new Set([...Object.keys(rates.styles), ...Object.keys(STYLES)])];
const usage = (why: string): never => {
  console.error(`${why}\nusage: music-facts-cli.ts <piece folder | .abc | .chart.json> [--bars 9-16] [--style ${styles.join('|')}] [--chords "Dm7 | G7 | C6"]`);
  process.exit(2);
};
if (!path || !existsSync(path)) usage(`no such piece: ${path ?? '(none named)'}`);
if (style !== undefined && !styles.includes(style)) usage(`no rules for the style "${style}"`);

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

const { chart: read, errors } = chartOf(path!);
const chart = read && chords !== undefined ? { ...read, chords } : read;
if (!chart) {
  console.error(errors.join('\n'));
  process.exit(1);
}
if (chart.chords !== undefined && !readMusic(chart).harmony.some((h) => h.given)) {
  const why = 'the chords cannot be read, or are not one bar for each whole bar of a piece in one meter';
  if (chords !== undefined) usage(why);
  console.error(`${why}: they are guessed from the notes instead`);
}
const numbers = printedNumbers(chart), [first, last] = [numbers[0]!, numbers.at(-1)!];
const range = asked === undefined ? [first, last] : (/^(\d+)-(\d+)$/.exec(asked) ?? []).slice(1).map(Number);
const [from, to] = [range[0] ?? NaN, range[1] ?? NaN];
if (!(from >= first && to <= last && from <= to)) usage(`the piece has bars ${first} to ${last}`);
const bars = barsNumbered(numbers, from, to)!;
console.log(`${FACTS_LEGEND}\n\n${factsText(chart, rates, style, [bars.first, bars.last])}`);
