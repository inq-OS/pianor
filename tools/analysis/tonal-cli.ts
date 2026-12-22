// The tonal model of the books (core_21 rule 31). Usage:
//   npx tsx tools/analysis/tonal-cli.ts [--made 3] [--seed tonal]
// Reads the right hand of every sure pair of the corpus numbers the book check plays, writes how they move and the tails
// of their key fit and surprise to content/bank/tonal-model.json, and prints how `--made` pairs at every level of the made
// ladders, drawn without the model, fall against those tails: the share the model will refuse.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseStyleList } from '../../src/core/properties/styles.ts';
import { MADE_LADDERS, poolFor, tonalNumbers, tonalProblem, handNotes } from '../../src/core/templates/index.ts';
import { BOOK_INDEX_FILE, readBookIndex } from '../corpus/bookCheck.ts';
import { listCorpus } from '../corpus/corpus.ts';
import { loadLadders } from '../piece/ladders.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { foundPassages, foundTunes } from './foundPhrases.ts';
import { loadRepository, TONAL_MODEL_FILE } from './madePairSheet.ts';
import { buildTonalModel } from './tonalModel.ts';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const made = Number(arg('made', '3'));
const seed = arg('seed', 'tonal');

const ladders = loadLadders('content/ladders');
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const plays = new Set(readBookIndex(join('content/corpus', BOOK_INDEX_FILE)).numbers.filter((n) => n.verdict === 'plays').map((n) => n.id));
const pieces = listCorpus('content/corpus').filter((p) => plays.has(p.folder));
const { model, phrases } = buildTonalModel(foundTunes(foundPassages(pieces, { levels })));
writeFileSync(TONAL_MODEL_FILE, `{"schemaVersion": ${model.schemaVersion}, "keyFit": ${JSON.stringify(model.keyFit)}, "surprise": ${JSON.stringify(model.surprise)}, "counts": [\n${model.counts.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`);
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
console.log(`${TONAL_MODEL_FILE}: ${phrases.length} phrases of ${pieces.length} numbers; key fit tail ${model.keyFit.low} (median ${median(phrases.map((p) => p.keyFit)).toFixed(3)}), surprise ${model.surprise.low}..${model.surprise.high} bits a move (median ${median(phrases.map((p) => p.surprise)).toFixed(3)})`);

const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf-8')));
const repo = loadRepository('content/templates');
const reasons = new Map<string, number>();
const fits: number[] = [];
const surprises: number[] = [];
let total = 0;
for (const ladder of ladders.filter((l) => (MADE_LADDERS as readonly string[]).includes(l.kind))) {
  for (const at of ladder.levels) {
    const pairs = poolFor({ ladder: ladder.id, level: at.level, count: made, seed }, { ladders, repo, levels, styles, selfBand: false, maxAttempts: 200 }).pairs;
    for (const p of pairs) {
      const numbers = tonalNumbers(handNotes(p.chart, p.derivation.hand), model);
      fits.push(numbers.keyFit);
      surprises.push(numbers.surprise ?? 0);
      total += 1;
      const off = tonalProblem(model, numbers);
      if (off) reasons.set(off, (reasons.get(off) ?? 0) + 1);
    }
  }
}
const refused = [...reasons.values()].reduce((s, n) => s + n, 0);
console.log(`made: ${total} pairs, key fit median ${median(fits).toFixed(3)}, surprise median ${median(surprises).toFixed(3)}; beyond the tails ${refused} (${((100 * refused) / Math.max(1, total)).toFixed(1)}%)`);
for (const [reason, n] of [...reasons].sort((a, b) => b[1] - a[1])) console.log(`  ${reason}: ${n}`);
