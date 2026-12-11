/**
 * `npx tsx tools/analysis/fit-books-cli.ts [--books <pieces folder> | <manifest.json> | --mikrokosmos <folder>] [--pull 0.1] [--entropy]`:
 * the fit of program-difficulty section 4.4 on a set ordered by books (default: the books in content/pieces). Each book is
 * tested on weights fitted without it, beside today's weights and the note count, and the acceptance of 4.4 is printed.
 * Writes nothing: the fitted weights enter the game only by a pull request that carries this report.
 */
import { DIFFICULTY_WEIGHTS } from '../../src/core/difficulty';
import { benchItems } from './bench';
import { heldOutReport, MIN_GAP, pooledAccuracy } from './pairFit';
import { setFromArgs } from './setArgs';

const args = process.argv.slice(2);
const at = args.indexOf('--pull');
const pull = at >= 0 ? Number(args[at + 1]) : 0.1;
const withEntropy = args.includes('--entropy');
const rest = (at >= 0 ? args.filter((_, i) => i !== at && i !== at + 1) : args).filter((a) => a !== '--entropy');
const set = setFromArgs(rest.length > 0 ? rest : ['--books', 'content/pieces']);
if (!set.ok || !(pull >= 0)) {
  console.error(set.ok ? 'the pull is a number of 0 or more' : set.error);
  process.exit(2);
}
const features = Object.keys(DIFFICULTY_WEIGHTS.bar) as (keyof typeof DIFFICULTY_WEIGHTS.bar)[];
const prior = features.map((f) => DIFFICULTY_WEIGHTS.bar[f]);
const read = benchItems(set.manifest, set.baseDir);
const items = read.items.map((it) => ({ book: it.book, label: it.label, x: features.map((f) => it.measures[`bar.${f}`] ?? 0), count: it.measures['notes'] ?? 0 }));
const rows = heldOutReport(items, prior, { minGap: MIN_GAP, pull });
const pct = (x: number) => (Number.isNaN(x) ? '   -' : x.toFixed(2).padStart(5));
console.log(`${set.manifest.name}: ${items.length} pieces in ${rows.length} books; pairs ${MIN_GAP} or more apart fitted, pull ${pull}`);
console.log(`${'held-out book'.padEnd(16)} pairs  fitted  today  notes  accepted (4.4: fitted >= 0.75, >= notes + 0.05 and >= today)`);
for (const r of rows) console.log(`${r.book.padEnd(16)} ${String(r.pairs).padStart(5)}   ${pct(r.fitted)}  ${pct(r.prior)}  ${pct(r.count)}  ${r.fitted >= 0.75 && r.fitted >= r.count + 0.05 && r.fitted >= r.prior ? 'yes' : 'no'}`);
for (const r of rows) console.log(`weights without ${r.book}: ${features.map((f, i) => `${f} ${r.weights[i]!.toFixed(2)}`).join(', ')}`);
if (withEntropy) {
  // core_08 rule 25: the same held-out test with the pitch entropy added to the bar features, its weight starting at 0
  const more = heldOutReport(items.map((it, i) => ({ ...it, x: [...it.x, read.items[i]!.measures['piece.pitchEntropy'] ?? 0] })), [...prior, 0], { minGap: MIN_GAP, pull });
  console.log(`pooled over the books by pairs: today ${pct(pooledAccuracy(rows, (r) => r.prior))}, fitted ${pct(pooledAccuracy(rows, (r) => r.fitted))}, fitted with pitch entropy ${pct(pooledAccuracy(more, (r) => r.fitted))}, notes ${pct(pooledAccuracy(rows, (r) => r.count))}`);
  for (const [i, r] of rows.entries()) console.log(`${r.book.padEnd(16)} with pitch entropy ${pct(more[i]!.fitted)} (without ${pct(r.fitted)})`);
}
for (const s of [...set.skipped, ...read.skipped]) console.log(`skipped ${s.id}: ${s.reason}`);
