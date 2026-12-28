// The hidden test of a judge of music (core_25 rule 7). Usage:
//   npx tsx tools/analysis/judge-board-cli.ts make --seed <word> [--long] [--tuned] [--page] [--count 24] [--passages <file>] [--out <folder>] [--keys <folder>]
//   npx tsx tools/analysis/judge-board-cli.ts score --board <seed>-a [--board <seed>-b] --keys <folder> <marks file>...
//   npx tsx tools/analysis/judge-board-cli.ts rates [--passages <file>]
// `make` writes a pair of boards in parts of 14 tunes, each part plain (`<board>1.txt`) and with its facts (`<board>1-facts.txt`),
// and their keys into another folder, which no reader is given. `--long` takes longer pieces, `--tuned` the books the rules were
// tuned on. `--page` adds a page a part that plays the tunes to a person (`<board>1.html`); `--count 13` makes one part of each
// board. `score` reads one reader's replies as they are (or the board page's copied picks) for the boards named; the file of
// a board's part begins with that part's name. `rates` counts anew how many real passages hold each finding. `--passages` adds
// passages that may not be committed (private folk tunes, jazz solos): a JSON list of {style, from, tuned, cut, chart}.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { z } from 'zod';
import { chartSchema } from '../../src/core/chart/index.ts';
import { parseRates, RATES_SCHEMA_VERSION, ratesOf, type FindingRates } from '../../src/core/musicality/index.ts';
import { listCorpus } from '../corpus/corpus.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { parseMarks, type Mark } from './boardControls.ts';
import { bookPassages, isTuned, longPieces } from './judgePassages.ts';
import { judgePage } from './judgePage.ts';
import { judgeBoards, type JudgeKey, parseJudgeKey, RATES_FILE, scoreJudge, scoreText, type Passage } from './judgeTest.ts';
import { SPOIL_KINDS, SPOILS } from './spoils.ts';

const [command, ...args] = process.argv.slice(2);
const all = (name: string) => args.flatMap((a, i) => (a === `--${name}` && args[i + 1] ? [args[i + 1]!] : []));
const one = (name: string, otherwise = '') => all(name)[0] ?? otherwise;
const has = (name: string) => args.includes(`--${name}`);
const usage = (): never => {
  console.error('usage: judge-board-cli.ts make --seed <word> [--long] [--tuned] [--page] | score --board <name> --keys <folder> <marks>... | rates (see the top of the file)');
  process.exit(2);
};
const json = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));

const privateSchema = z.array(z.object({ style: z.string(), from: z.string(), tuned: z.boolean(), cut: z.boolean().default(false), chart: chartSchema }));
const levels = () => loadLevelsFile('content/curriculum/levels.json').levels;
const booksOf = (tuned: boolean) => listCorpus('content/corpus').filter((p) => isTuned(p) === tuned);
const privates = (tuned: boolean): Passage[] => (one('passages') ? privateSchema.parse(json(one('passages'))).filter((p) => p.tuned === tuned).map((p) => ({ ...p, chart: p.chart })) : []);
const rates = (): FindingRates => parseRates(json(RATES_FILE));

/** Passages of a style other than the books', as a share of the books' count. */
const OTHER_STYLES = 0.5;

function make(): void {
  const seed = one('seed') || usage();
  const [tuned, long, count] = [has('tuned'), has('long'), Number(one('count', '24'))];
  const passages = [...(long ? longPieces : bookPassages)(booksOf(tuned), levels()), ...(long ? [] : privates(tuned))];
  const styles = [...new Set(passages.map((p) => p.style))];
  const counts = Object.fromEntries(styles.map((s) => [s, s === 'book' ? count : Math.round(count * OTHER_STYLES)]));
  // a longer piece hides one small fault; what is held out of tuning stays off a board made to tune on
  const kinds = SPOIL_KINDS.filter((k) => (!tuned || !SPOILS[k].held) && (!long || SPOILS[k].grade === 'subtle'));
  const [out, keys] = [one('out', 'test-logs/judge'), one('keys', 'test-logs/judge-keys')];
  for (const folder of [out, keys]) mkdirSync(folder, { recursive: true });
  for (const { key, sheets, facts, parts } of judgeBoards(passages, counts, kinds, seed, rates())) {
    sheets.forEach((s, i) => writeFileSync(join(out, `${key.board}${i + 1}.txt`), s));
    facts.forEach((s, i) => writeFileSync(join(out, `${key.board}${i + 1}-facts.txt`), s));
    if (has('page')) parts.forEach((p, i) => writeFileSync(join(out, `${key.board}${i + 1}.html`), judgePage(p, `${key.board}${i + 1}`)));
    writeFileSync(join(keys, `${key.board}.json`), JSON.stringify(key));
    console.log(`${key.board}: ${key.tunes.length} tunes in ${sheets.length} parts, in ${out}; the key is in ${keys}`);
  }
}

function score(): void {
  const named = new Set([...all('board'), ...all('keys')]);
  const files = args.filter((a) => !a.startsWith('--') && !named.has(a));
  if (all('board').length === 0 || files.length === 0) usage();
  const boards = all('board').map((board): { key: JudgeKey; marks: Map<string, Mark> } => ({
    key: parseJudgeKey(json(join(one('keys', 'test-logs/judge-keys'), `${board}.json`))),
    marks: new Map(files.filter((f) => basename(f).startsWith(board)).flatMap((f) => [...parseMarks(readFileSync(f, 'utf8'))])),
  }));
  console.log(scoreText(all('board').join(' '), scoreJudge(boards)));
}

function writeRates(): void {
  const passages = [...bookPassages([...booksOf(true), ...booksOf(false)], levels()), ...privates(true), ...privates(false)];
  const read = [...new Set(passages.map((p) => p.style))].map((s) => [s, ratesOf(passages.filter((p) => p.style === s), s)] as const);
  const styles = { ...rates().styles, ...Object.fromEntries(read) };
  parseRates({ schemaVersion: RATES_SCHEMA_VERSION, styles });
  writeFileSync(RATES_FILE, `{"schemaVersion": ${RATES_SCHEMA_VERSION}, "styles": {\n${Object.entries(styles).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}}\n`);
  console.log(`${RATES_FILE}: ${read.map(([s, r]) => `${s} from ${r.passages} passages`).join(', ')}`);
}

const commands: Readonly<Record<string, () => void>> = { make, score, rates: writeRates };
(commands[command ?? ''] ?? usage)();
