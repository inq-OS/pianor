// The books checked as the game plays them (ft_1_59 slice 1). Usage:
//   npx tsx tools/corpus/book-check-cli.ts [--book <id>] [--jobs N] [--runs 1] [--seed 1]   check, write the index, print the report
//   npx tsx tools/corpus/book-check-cli.ts --report                                           print the report from the index as it is
// Every corpus number is fitted to the 61 keys, written as the game's ABC, linted with no level limits, played by the
// auto-player whole and hand by hand in both modes, and profiled; the verdicts go to content/corpus/books.index.json
// (with --book, only that book's entries are replaced). About a minute and a half for every book on four cores.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { parseStyleList } from '../../src/core/properties/styles.ts';
import { loadLadders } from '../piece/ladders.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { BOOK_INDEX_FILE, bookIndex, bookReport, checkBookNumber, readBookIndex, type BookNumber } from './bookCheck.ts';
import { listCorpus } from './corpus.ts';

const CORPUS = 'content/corpus';
const INDEX = join(CORPUS, BOOK_INDEX_FILE);
const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};

if (args.includes('--report')) {
  process.stdout.write(bookReport(readBookIndex(INDEX)));
} else {
  const book = args.includes('--book') ? arg('book', '') : null;
  const pieces = listCorpus(CORPUS).filter((p) => book === null || p.book === book);
  if (args.includes('--shard')) {
    // a worker: its share of the numbers, as JSON for the parent
    const [index, count] = arg('shard', '0/1').split('/').map(Number) as [number, number];
    const ctx = {
      levels: loadLevelsFile('content/curriculum/levels.json').levels,
      ladders: loadLadders('content/ladders'),
      styles: parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf-8'))),
      runs: Number(arg('runs', '1')),
      seed: Number(arg('seed', '1')),
    };
    process.stdout.write(JSON.stringify(pieces.filter((_, i) => i % count === index).map((p) => checkBookNumber(p, ctx))));
  } else {
    if (pieces.length === 0) throw new Error(book ? `no book ${book} in ${CORPUS}` : `no numbers in ${CORPUS}`);
    const started = Date.now();
    const jobs = Math.max(1, Math.min(pieces.length, Number(arg('jobs', String(availableParallelism())))));
    const checked = (await Promise.all(Array.from({ length: jobs }, (_, i) => worker(i, jobs)))).flat();
    const kept = book !== null && existsSync(INDEX) ? readBookIndex(INDEX).numbers.filter((n) => n.book !== book) : [];
    const index = bookIndex([...kept, ...checked]);
    // one number a line: a re-check's diff shows which numbers changed
    writeFileSync(INDEX, `{"schemaVersion": ${index.schemaVersion}, "numbers": [\n${index.numbers.map((n) => JSON.stringify(n)).join(',\n')}\n]}\n`);
    process.stdout.write(bookReport(index));
    process.stdout.write(`\n${checked.length} numbers checked in ${((Date.now() - started) / 1000).toFixed(0)} s on ${jobs} ${jobs === 1 ? 'worker' : 'workers'}; index written to ${INDEX}.\n`);
  }
}

/** This program again on one share of the numbers, in its own process. */
function worker(index: number, count: number): Promise<BookNumber[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...process.execArgv, process.argv[1]!, ...args, '--shard', `${index}/${count}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    const out: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(Buffer.concat(out).toString('utf-8')) as BookNumber[]) : reject(new Error(`worker ${index + 1} of ${count} stopped with code ${code}`))));
  });
}
