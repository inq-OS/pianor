/**
 * `npx tsx tools/analysis/weights-check-cli.ts --weights <candidates.json> [--reference <name>] [--books <folder> | <manifest.json> | --mikrokosmos <folder> | --cipi <index.json>]`:
 * candidate weights of the difficulty estimator beside today's on a labelled set (core_08 rule 18; the books of
 * content/corpus by default). `--reference` names the candidate no stretch may fall below (default: today's). Prints only.
 */
import { readFileSync } from 'node:fs';
import { benchItems } from './bench';
import { setFromArgs } from './setArgs';
import { candidatesSchema, checkWeights, TODAY, weightsReport } from './weightsCheck';

const USAGE = 'usage: npx tsx tools/analysis/weights-check-cli.ts --weights <candidates.json> [--reference <name>] [--books <folder> | <manifest.json> | --mikrokosmos <folder> | --cipi <index.json>]';
const args = process.argv.slice(2);
/** Takes `--name value` out of the arguments. */
const take = (name: string) => {
  const at = args.indexOf(name);
  return at >= 0 ? args.splice(at, 2)[1] : undefined;
};
const file = take('--weights');
const reference = take('--reference') ?? TODAY;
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
const check = checkWeights(set.manifest, (peak) => benchItems(set.manifest, set.baseDir, undefined, { peak }).items, candidates, reference);
for (const line of weightsReport(set.manifest.name, check, reference)) console.log(line);
