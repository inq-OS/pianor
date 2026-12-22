/**
 * `npx tsx tools/analysis/fit-books-cli.ts [--books <pieces folder> | <manifest.json> | --mikrokosmos <folder>] [--pull 0.05] [--entropy | --accept]`:
 * the fit of program-difficulty section 4.4 on a set ordered by books (default: the books in content/pieces). Each book is
 * tested on weights fitted without it, beside today's weights and the note count, and the acceptance of 4.4 is printed.
 * Writes nothing: the fitted weights enter the game only by a pull request that carries this report.
 * `--accept` (ft_1_59 slice 2, on `--books content/corpus` by default): only the numbers the book check plays
 * (`books.index.json`), the three ways of joining bars compared, and the acceptance of 4.4 on each book's first half,
 * fitted on the other books (`fitAcceptance.ts`, with the books whose floor is waived).
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BOOK_INDEX_FILE, readBookIndex } from '../corpus/bookCheck';
import { benchItems } from './bench';
import { ACCEPT_MIN_PAIRS, acceptance } from './fitAcceptance';
import { FIT_FEATURES, fitPrior } from './fitFeatures';
import { fitPairs, heldOutReport, MIN_GAP, orderedPairs, pooledAccuracy } from './pairFit';
import { setFromArgs } from './setArgs';

const args = process.argv.slice(2);
const at = args.indexOf('--pull');
const pull = at >= 0 ? Number(args[at + 1]) : 0.05;
const withEntropy = args.includes('--entropy');
const accept = args.includes('--accept');
const rest = (at >= 0 ? args.filter((_, i) => i !== at && i !== at + 1) : args).filter((a) => a !== '--entropy' && a !== '--accept');
const set = setFromArgs(rest.length > 0 ? rest : ['--books', accept ? 'content/corpus' : 'content/pieces']);
if (!set.ok || !(pull >= 0)) {
  console.error(set.ok ? 'the pull is a number of 0 or more' : set.error);
  process.exit(2);
}
const features = FIT_FEATURES;
const prior = fitPrior();
if (accept) {
  acceptReport();
  process.exit(0);
}
const read = benchItems(set.manifest, set.baseDir);
const items = read.items.map((it) => ({ book: it.book, label: it.label, x: it.fit, count: it.measures['notes'] ?? 0 }));
const rows = heldOutReport(items, prior, { minGap: MIN_GAP, pull });
const pct = (x: number) => (Number.isNaN(x) ? '   -' : x.toFixed(2).padStart(5));
console.log(`${set.manifest.name}: ${items.length} pieces in ${rows.length} books; pairs ${MIN_GAP} or more apart fitted, pull ${pull}`);
console.log(`${'held-out book'.padEnd(16)} pairs  fitted  today  notes  accepted (4.4: fitted >= 0.75, >= notes + 0.05 and >= today)`);
for (const r of rows) console.log(`${r.book.padEnd(16)} ${String(r.pairs).padStart(5)}   ${pct(r.fitted)}  ${pct(r.prior)}  ${pct(r.count)}  ${r.fitted >= 0.75 && r.fitted >= r.count + 0.05 && r.fitted >= r.prior ? 'yes' : 'no'}`);
const everyBook = fitPairs(orderedPairs(items), prior, { pull });
console.log(`weights from every book: ${features.map((f, i) => `${f} ${everyBook[i]!.toFixed(2)}`).join(', ')}`);
for (const r of rows) console.log(`weights without ${r.book}: ${features.map((f, i) => `${f} ${r.weights[i]!.toFixed(2)}`).join(', ')}`);
if (withEntropy) {
  // core_08 rule 21: the same held-out test with the pitch entropy added to the bar features, its weight starting at 0
  const more = heldOutReport(items.map((it, i) => ({ ...it, x: [...it.x, read.items[i]!.measures['piece.pitchEntropy'] ?? 0] })), [...prior, 0], { minGap: MIN_GAP, pull });
  console.log(`pooled over the books by pairs: today ${pct(pooledAccuracy(rows, (r) => r.prior))}, fitted ${pct(pooledAccuracy(rows, (r) => r.fitted))}, fitted with pitch entropy ${pct(pooledAccuracy(more, (r) => r.fitted))}, notes ${pct(pooledAccuracy(rows, (r) => r.count))}`);
  for (const [i, r] of rows.entries()) console.log(`${r.book.padEnd(16)} with pitch entropy ${pct(more[i]!.fitted)} (without ${pct(r.fitted)})`);
}
for (const s of [...set.skipped, ...read.skipped]) console.log(`skipped ${s.id}: ${s.reason}`);

/** ft_1_59 slice 2: the joinings compared on the checked numbers, then 4.4's acceptance on the best one. */
function acceptReport(): void {
  if (!set.ok) return;
  const indexPath = join(set.baseDir, BOOK_INDEX_FILE);
  const plays = existsSync(indexPath) ? new Set(readBookIndex(indexPath).numbers.filter((n) => n.verdict === 'plays').map((n) => n.id)) : null;
  const pct = (x: number) => (Number.isNaN(x) ? '   -' : x.toFixed(2).padStart(5));
  // program-difficulty 4.4: the plain mean, today's half way to the hardest bar, the hardest bar alone
  const joinings = [0, 0.5, 1].map((peak) => {
    const read = benchItems(set.manifest, set.baseDir, undefined, { peak });
    const items = read.items.filter((it) => plays === null || plays.has(it.id)).map((it) => ({ book: it.book, label: it.label, x: it.fit, count: it.measures['notes'] ?? 0, today: it.measures['score'] ?? 0 }));
    const rows = heldOutReport(items, prior, { minGap: MIN_GAP, pull });
    return { peak, items, pooled: pooledAccuracy(rows, (r) => r.fitted), today: pooledAccuracy(rows, (r) => r.prior), notes: pooledAccuracy(rows, (r) => r.count) };
  });
  console.log(`${set.manifest.name}: ${joinings[0]!.items.length} numbers${plays ? ' the book check plays' : ` (no ${BOOK_INDEX_FILE} beside them: every number, checked or not)`}; pull ${pull}, pairs ${MIN_GAP} or more apart fitted`);
  for (const j of joinings) console.log(`joining bars ${j.peak === 0 ? 'by their mean' : j.peak === 1 ? 'by the hardest bar' : 'half way to the hardest bar (today)'}: held out, pooled by pairs, fitted ${pct(j.pooled)}`);
  const best = joinings.reduce((a, b) => (b.pooled > a.pooled ? b : a));
  const result = acceptance(best.items, prior, { pull, minGap: MIN_GAP });
  console.log(`\nthe best joining (peak ${best.peak}); each book held out (weights fitted on the others), its whole and its first half ordered by fitted, today's and the note count`);
  console.log(`${'book'.padEnd(20)} whole pairs fitted today notes | half pairs fitted today notes | 4.4 on the half`);
  for (const r of result.rows) {
    const verdict = !r.decides ? `too short to tell (< ${ACCEPT_MIN_PAIRS} pairs)` : r.passes ? (r.waived ? 'passes against today (floor and note margin waived)' : 'passes') : 'fails';
    console.log(`${r.book.padEnd(20)} ${String(r.whole.pairs).padStart(11)} ${pct(r.whole.fitted)} ${pct(r.whole.today)} ${pct(r.whole.notes)} | ${String(r.half.pairs).padStart(10)} ${pct(r.half.fitted)} ${pct(r.half.today)} ${pct(r.half.notes)} | ${verdict}`);
  }
  console.log(result.accepted ? `\nPASSES the books (the private collection and the property tests of 4.4 still to check): weights ${FIT_FEATURES.map((f, i) => `${f} ${result.weights[i]!.toFixed(2)}`).join(', ')}` : `\nNOT ACCEPTED: today's weights stay; failed on ${result.failed.join(', ')}`);
}
