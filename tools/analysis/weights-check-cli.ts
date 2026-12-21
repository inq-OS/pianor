/**
 * `npx tsx tools/analysis/weights-check-cli.ts --weights <candidates.json> [--reference <name>] [--grades] [--books <folder> | <manifest.json> | --mikrokosmos <folder> | --cipi <index.json>]`:
 * candidate weights of the difficulty estimator beside today's on a labelled set (core_08 rule 18; the books of
 * content/corpus by default). `--reference` names the candidate no stretch may fall below (default: today's).
 * `--grades` (implied by `--cipi`) says the set's labels are grades, so each candidate's `tail` is fitted too. Prints only.
 */
import { readFileSync } from 'node:fs';
import { benchItems } from './bench';
import { readScore, type ReadResult } from './labelledSet';
import { setFromArgs } from './setArgs';
import { candidatesSchema, checkWeights, TODAY, weightsReport } from './weightsCheck';

const USAGE = 'usage: npx tsx tools/analysis/weights-check-cli.ts --weights <candidates.json> [--reference <name>] [--grades] [--books <folder> | <manifest.json> | --mikrokosmos <folder> | --cipi <index.json>]';
const args = process.argv.slice(2);
/** Takes `--name value` out of the arguments. */
const take = (name: string) => {
  const at = args.indexOf(name);
  return at >= 0 ? args.splice(at, 2)[1] : undefined;
};
const file = take('--weights');
const reference = take('--reference') ?? TODAY;
const graded = args.includes('--cipi') || args.includes('--grades');
if (args.includes('--grades')) args.splice(args.indexOf('--grades'), 1);
const set = setFromArgs(args.length > 0 ? args : ['--books', 'content/corpus']);
if (!file || !set.ok) {
  console.error(`${set.ok ? 'no weights named' : set.error}\n${USAGE}`);
  process.exit(2);
}
const candidates = candidatesSchema.parse(JSON.parse(readFileSync(file, 'utf-8')));
if (reference !== TODAY && !candidates[reference]) {
  console.error(`no candidate named ${reference}\n${USAGE}`);
  process.exit(2);
}
// each candidate scores the set afresh; the files are read once
const scores = new Map<string, ReadResult>();
const read = (path: string) => {
  const known = scores.get(path) ?? readScore(path);
  scores.set(path, known);
  return known;
};
const itemsWith = (peak: number, weights: readonly number[]) => benchItems(set.manifest, set.baseDir, read, { peak, weights }).items;
const check = checkWeights(set.manifest, itemsWith, candidates, { reference, graded });
const skipped = [...set.skipped, ...benchItems(set.manifest, set.baseDir, read).skipped];
for (const line of weightsReport(set.manifest.name, check, reference, skipped)) console.log(line);
