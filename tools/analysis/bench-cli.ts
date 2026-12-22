/**
 * `npx tsx tools/analysis/bench-cli.ts <manifest.json> | --mikrokosmos <folder> | --cipi <index.json> [--cutoff 2.5]`:
 * how well the difficulty estimator orders a labelled set, its outliers, and, where a piece has several graders, the graders beside each other and joined into one place per piece (core_08 rules 16 and 25). Prints only.
 */
import { setNotes, benchItems, benchReport, benchRows, outliers } from './bench';
import { graderOrderReport, graderOrders } from './graders';
import { gradeRatings, placesReport, OUR_SCORE } from './oneModel';
import { setFromArgs } from './setArgs';

const USAGE = 'usage: npx tsx tools/analysis/bench-cli.ts <manifest.json> | --mikrokosmos <folder> | --cipi <index.json> [--cutoff 2.5]';
const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help')) {
  console.log(USAGE);
  process.exit(args.length === 0 ? 2 : 0);
}
const at = args.indexOf('--cutoff');
const cutoff = at >= 0 ? Number(args[at + 1]) : 2.5;
const set = setFromArgs(at >= 0 ? args.filter((_, i) => i !== at && i !== at + 1) : args);
if (!set.ok || !(cutoff > 0)) {
  console.error(`${set.ok ? 'the cutoff is a number above 0' : set.error}\n${USAGE}`);
  process.exit(2);
}
const read = benchItems(set.manifest, set.baseDir);
const acrossBooks = set.manifest.order === 'across-books';
const report = benchReport(set.manifest.name, benchRows(read.items, { acrossBooks }), outliers(read.items, { acrossBooks, cutoff }), [...set.skipped, ...read.skipped]);
for (const line of report) console.log(line);
for (const line of setNotes(read.items)) console.log(line);
for (const line of graderOrderReport(graderOrders(read.items))) console.log(line);
for (const line of placesReport(gradeRatings(read.items), OUR_SCORE)) console.log(line);
