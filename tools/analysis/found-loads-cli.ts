// The loads of the phrases found in the books, which hold the made pairs (core_21 rule 22, ft_1_59 slice 6). Usage:
//   npx tsx tools/analysis/found-loads-cli.ts [--made 10] [--seed bands] [--company reading=31,values=8,intervals=5]
// Cuts every sure pair of the corpus numbers the book check plays (content/corpus/books.index.json), with both hands and
// each hand alone, writes their demand and load to content/bank/found-loads.json, and prints for every level of the made
// ladders the band at the given company (the default company when none is given) and how many of `--made` pairs the
// generator makes there fall below, inside or above it, and so are dropped now.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseStyleList } from '../../src/core/properties/styles.ts';
import { bandFor, DEFAULT_COMPANY, FOUND_LOADS_SCHEMA_VERSION, MADE_LADDERS, poolFor, type FoundLoads } from '../../src/core/templates/index.ts';
import { BOOK_INDEX_FILE, readBookIndex } from '../corpus/bookCheck.ts';
import { listCorpus } from '../corpus/corpus.ts';
import { loadLadders } from '../piece/ladders.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { foundPhrases } from './foundPhrases.ts';
import { FOUND_LOADS_FILE, loadRepository } from './madePairSheet.ts';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const made = Number(arg('made', '10'));
const seed = arg('seed', 'bands');
const company: Record<string, number> = { ...DEFAULT_COMPANY, ...Object.fromEntries(arg('company', '').split(',').filter(Boolean).map((kv) => kv.split('=')).map(([k, v]) => [k!, Number(v)])) };

const ladders = loadLadders('content/ladders');
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const plays = new Set(readBookIndex(join('content/corpus', BOOK_INDEX_FILE)).numbers.filter((n) => n.verdict === 'plays').map((n) => n.id));
const pieces = listCorpus('content/corpus').filter((p) => plays.has(p.folder));
const phrases = foundPhrases(pieces, { ladders, levels });
const found: FoundLoads = { schemaVersion: FOUND_LOADS_SCHEMA_VERSION, scorer: 'estimator', phrases: phrases.map((p) => ({ demand: Object.fromEntries(MADE_LADDERS.map((l) => [l, p.demand[l] ?? 0])), load: p.load })) };
mkdirSync(dirname(FOUND_LOADS_FILE), { recursive: true });
// one phrase a line, in the books' order: a re-run's diff shows what moved
writeFileSync(FOUND_LOADS_FILE, `{"schemaVersion": ${found.schemaVersion}, "scorer": "${found.scorer}", "phrases": [\n${found.phrases.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`);

const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf-8')));
const repo = loadRepository('content/templates');
const lines = [
  '# The made pairs held to the books',
  '',
  `${phrases.length} phrases found in ${pieces.length} numbers the book check plays (every sure pair, both hands and each hand alone), written to ${FOUND_LOADS_FILE}. A band: the 10th to 90th percentile of the load (the estimator's points) of the found phrases at the level and at or below the company (${Object.entries(company).map(([k, v]) => `${k} ${v}`).join(', ')}), where at least 20 are found. Made pairs: ${made} a level at that company with no band, seed ${seed}.`,
  '',
  '| ladder | level | band (found) | made below / inside / above |',
  '| --- | --- | --- | --- |',
];
let outside = 0;
let total = 0;
let banded = 0;
for (const ladder of ladders.filter((l) => (MADE_LADDERS as readonly string[]).includes(l.id))) {
  for (const at of ladder.levels) {
    const levelsAsked = { ...company, [ladder.id]: at.level };
    const band = bandFor(found, ladder.id, at.level, levelsAsked);
    if (!band) continue;
    banded++;
    const loads = made > 0 ? poolFor({ ladder: ladder.id, level: at.level, count: made, seed, levels: levelsAsked }, { ladders, repo, levels, styles, maxAttempts: 200 }).pairs.map((p) => p.load.value) : [];
    const below = loads.filter((l) => l < band.low).length;
    const above = loads.filter((l) => l > band.high).length;
    outside += below + above;
    total += loads.length;
    lines.push(`| ${ladder.id} | ${at.level} | ${band.low} to ${band.high} (${band.found}) | ${below} / ${loads.length - below - above} / ${above} |`);
  }
}
lines.push('', `${banded} levels have a band at this company; ${outside} of ${total} made pairs there fall outside it and are now dropped. A level with no band makes its pairs as before.`, '');
process.stdout.write(lines.join('\n'));
