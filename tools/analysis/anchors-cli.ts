/**
 * `npx tsx tools/analysis/anchors-cli.ts [content/anchors/anchors.json]`: every anchor piece scored against its band,
 * the candidates beside them (core_08 rule 17). Prints only.
 */
import { anchorReport, checkAnchors, fileProblems, readAnchorsFile } from './anchors';

const path = process.argv[2] ?? 'content/anchors/anchors.json';
const file = readAnchorsFile(path);
for (const p of fileProblems(file)) console.log(`problem: ${p}`);
for (const line of anchorReport(checkAnchors(file, '.'), file.ratchet)) console.log(line);
