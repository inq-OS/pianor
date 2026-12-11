/**
 * `npm run tab:survey -- <folder> [--out <report.md>]`: the tab reader's measure on a folder of Guitar Pro files
 * (`tools/import/tabSurvey.ts`). Only wiring. The report goes to the terminal, or to `--out` (keep it in `private/`).
 */
import { readdirSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { readMusicXmlFile } from '../analysis/scoreFile.ts';
import { isGuitarProFile } from './guitarpro.ts';
import { surveyReport, surveyTab } from './tabSurvey.ts';

const { values, positionals } = parseArgs({ options: { out: { type: 'string' } }, allowPositionals: true });
const folder = positionals[0];
const privateDir = resolve('private') + sep;
if (values.out && !resolve(values.out).startsWith(privateDir)) {
  console.error(`the report names other people's tunes: write it inside private/ (d365), not ${values.out}`);
  process.exitCode = 2;
} else if (!folder) {
  console.error('usage: npm run tab:survey -- <folder of .gp/.gpx/.gp3/.gp4/.gp5 files> [--out private/<report>.md]');
  process.exitCode = 2;
} else {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(isGuitarProFile).sort();
  const rows = files.map((f) => surveyTab(f, readMusicXmlFile(join(folder, f))));
  const report = surveyReport(rows);
  if (values.out) writeFileSync(values.out, report);
  console.log(values.out ? report.split('\n').slice(0, 3).join('\n') : report);
}
