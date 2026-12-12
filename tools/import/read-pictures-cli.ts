/**
 * `npx tsx tools/import/read-pictures-cli.ts --pictures <folder> --prefix czerny-599 --out <folder> [--print]` (ft_Y_04.AC51, AC59):
 * each picture of the folder whose name starts with the prefix read by Audiveris (the cleaner first, as the importer does),
 * its first movement's MusicXML copied to `<out>/<name>.xml`, and a line on what the importer makes of it. For the cloud
 * Audiveris job and the maintainer's computer: it gives the readings a real case is cut from.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { readMusicXmlFile } from '../analysis/scoreFile.ts';
import { recognise } from './audiveris.ts';

const { values } = parseArgs({ options: { pictures: { type: 'string' }, prefix: { type: 'string' }, out: { type: 'string' }, print: { type: 'boolean' } } });
if (!values.pictures || !values.out) throw new Error('usage: --pictures <folder> --prefix <name start> --out <folder>');
delete process.env.HOMR;
const out = values.out;
mkdirSync(out, { recursive: true });
for (const file of readdirSync(values.pictures).filter((f) => f.endsWith('.png') && f.startsWith(values.prefix ?? '')).sort()) {
  const name = file.replace(/\.png$/, '');
  const run = await recognise(join(values.pictures, file), join(out, name), () => undefined, () => undefined);
  if (!run.ok) {
    console.log(`${name}: not read (${run.reason})`);
    continue;
  }
  const scores = (run.scores ?? [run.score]).filter((s): s is string => s !== undefined);
  scores.forEach((s, i) => copyFileSync(s, join(out, `${name}${scores.length > 1 ? `-${i + 1}` : ''}.xml`)));
  // `--print`: the readings in the log too (gzip, base64), for where the run's files cannot be downloaded
  if (values.print) for (const [i, s] of scores.entries()) console.log(`READING ${name}${scores.length > 1 ? `-${i + 1}` : ''}\n${gzipSync(readFileSync(s)).toString('base64')}\nEND READING`);
  const read = readMusicXmlFile(scores[0]!);
  console.log(`${name}: ${scores.length} movement(s); ` + (read.ok ? `${read.chart.bars.length} bars, ${read.chart.notes.length} notes, number gaps [${(read.marks.numberGaps ?? []).join(',')}], ${read.warnings.length} warnings: ${read.warnings.slice(0, 3).join(' / ')}` : `refused: ${read.reason}`));
}
