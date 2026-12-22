/**
 * `npx tsx tools/analysis/anchors-cli.ts [content/anchors/anchors.json]`: every anchor piece scored against its band,
 * the candidates beside them, then how far
 * the graders and the scorer part (core_08 rule 17). Prints only.
 */
import { anchorReport, checkAnchors, fileProblems, readAnchorsFile } from './anchors';
import { graderPairs, graderReport } from './graders';

const path = process.argv[2] ?? 'content/anchors/anchors.json';
const file = readAnchorsFile(path);
for (const p of fileProblems(file)) console.log(`problem: ${p}`);
const results = checkAnchors(file, '.');
for (const line of [...anchorReport(results, file.ratchet), ...graderReport(graderPairs(file, results))]) console.log(line);
