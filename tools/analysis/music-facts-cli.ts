// The facts of written music for a judge of it (core_25 rule 6, the judge-music skill). Usage:
//   npx tsx tools/analysis/music-facts-cli.ts <piece folder | .abc | .chart.json> [--bars 9-16]
// Prints each bar's chords, each tune note against them, and the places worth a second look with how often real music of
// each style has one. Bars are counted from 1, a pick-up included.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseChart, sliceChart, type Chart } from '../../src/core/chart/index.ts';
import { FACTS_LEGEND, parseRates } from '../../src/core/musicality/index.ts';
import { corpusLevels, readCorpusPiece } from '../corpus/corpus.ts';
import { OPEN_SCORE_FILE } from '../corpus/openImport.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { factsText, looseAbc, RATES_FILE } from './judgeTest.ts';

const args = process.argv.slice(2);
const at = args.indexOf('--bars');
const bars = at >= 0 ? /^(\d+)-(\d+)$/.exec(args[at + 1] ?? '') : null;
const path = args.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
if (!path || !existsSync(path) || (at >= 0 && !bars)) {
  console.error('usage: music-facts-cli.ts <piece folder | .abc | .chart.json> [--bars 9-16]');
  process.exit(2);
}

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

const { chart, errors } = chartOf(path);
if (!chart) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const part = bars ? sliceChart(chart, Number(bars[1]) - 1, Number(bars[2]) - 1) : chart;
console.log(`${FACTS_LEGEND}\n\n${factsText(part, parseRates(JSON.parse(readFileSync(RATES_FILE, 'utf8'))))}`);
