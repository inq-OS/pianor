// The loads of the phrases found in the books, which hold the made pairs (core_21 rule 25, ft_1_59 slice 6). Usage:
//   npx tsx tools/analysis/found-loads-cli.ts [--made 10] [--seed bands] [--company reading-c4=7,reading-c3=5,values=8]
// Cuts every sure pair of the corpus numbers the book check plays (content/corpus/books.index.json), with both hands and
// with each hand alone that has the tune, writes their demand and load to content/bank/found-loads.json, and prints for every level of the made
// ladders the band at the given company (the default company when none is given) and how many of `--made` pairs the
// generator makes there fall below, inside or above it, and so are dropped now.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseStyleList } from '../../src/core/properties/styles.ts';
import { bandFor, raisedLevels, DEFAULT_COMPANY, FOUND_LOADS_SCHEMA_VERSION, MADE_LADDERS, poolFor, type FoundLoads } from '../../src/core/templates/index.ts';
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
// only what is asked is given: a reading branch then raises the ones it grows from, as a request without a company does
const company: Record<string, number> = Object.fromEntries(arg('company', '').split(',').filter(Boolean).map((kv) => kv.split('=')).map(([k, v]) => [k!, Number(v)]));

const ladders = loadLadders('content/ladders');
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const plays = new Set(readBookIndex(join('content/corpus', BOOK_INDEX_FILE)).numbers.filter((n) => n.verdict === 'plays').map((n) => n.id));
const pieces = listCorpus('content/corpus').filter((p) => plays.has(p.folder));
const phrases = foundPhrases(pieces, { ladders, levels });
const madeLadders = ladders.filter((l) => (MADE_LADDERS as readonly string[]).includes(l.kind));
const found: FoundLoads = { schemaVersion: FOUND_LOADS_SCHEMA_VERSION, scorer: 'estimator', phrases: phrases.map((p) => ({ demand: Object.fromEntries(madeLadders.map((l) => [l.id, p.demand[l.id] ?? 0] as const).filter(([, level]) => level !== 0)), load: p.load })) };
mkdirSync(dirname(FOUND_LOADS_FILE), { recursive: true });
// one phrase a line, in the books' order: a re-run's diff shows what moved
writeFileSync(FOUND_LOADS_FILE, `{"schemaVersion": ${found.schemaVersion}, "scorer": "${found.scorer}", "phrases": [\n${found.phrases.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`);

const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf-8')));
const repo = loadRepository('content/templates');
const lines = [
  '# The made pairs held to the books',
  '',
  `${phrases.length} phrases found in ${pieces.length} numbers the book check plays (every sure pair, both hands and each hand alone that has the tune), written to ${FOUND_LOADS_FILE}. A band: the 10th to 90th percentile of the load (the estimator's points) of the found phrases at the level and at or below the company (${Object.entries({ ...DEFAULT_COMPANY, ...company }).map(([k, v]) => `${k} ${v}`).join(', ')}), where at least 20 are found. Made pairs: ${made} a level at that company with no band, seed ${seed}.`,
  '',
  '| ladder | level | band (found) | made below / inside / above |',
  '| --- | --- | --- | --- |',
];
let outside = 0;
let total = 0;
let banded = 0;
const short: string[] = [];
for (const ladder of madeLadders) {
  for (const at of ladder.levels) {
    const request = { ladder: ladder.id, level: at.level, count: made, seed, levels: { ...company, [ladder.id]: at.level } };
    const band = bandFor(found, ladder.id, at.level, raisedLevels(request, ladders));
    if (!band) continue;
    banded++;
    const loads = made > 0 ? poolFor(request, { ladders, repo, levels, styles, maxAttempts: 200, selfBand: false }).pairs.map((p) => p.load.value) : [];
    // the same request held to the band: a level the band leaves short, or whose band is given up, is one the books cannot fill yet
    const pool = made > 0 ? poolFor(request, { ladders, repo, levels, styles, maxAttempts: 200, found }) : undefined;
    const held = pool?.held === 'books' ? pool.pairs.length : 0;
    if (held < loads.length) short.push(`${ladder.id} ${at.level} (${held} of ${loads.length})`);
    const below = loads.filter((l) => l < band.low).length;
    const above = loads.filter((l) => l > band.high).length;
    outside += below + above;
    total += loads.length;
    lines.push(`| ${ladder.id} | ${at.level} | ${band.low} to ${band.high} (${band.found}) | ${below} / ${loads.length - below - above} / ${above} |`);
  }
}
lines.push('', `${banded} levels have a band at this company; ${outside} of ${total} made pairs there fall outside it and are now dropped. A level with no band makes its pairs as before.`, short.length === 0 ? 'Every level with a band is still served in full.' : `Levels the band leaves short: ${short.join(', ')}.`, '');
process.stdout.write(lines.join('\n'));
