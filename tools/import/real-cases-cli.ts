/**
 * `npx tsx tools/import/real-cases-cli.ts [--only <case id>] [--out private/real-cases]` (ft_Y_04.AC51): the real
 * cases of `realCases.ts` read again from their pictures by Audiveris and held against the print. For the maintainer's
 * computer only (it needs Audiveris); CI checks the stored readings. A case passes when the importer gets every printed
 * bar it names right, or holds the number where it must, whatever this Audiveris writes now.
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { readMusicXmlFile } from '../analysis/scoreFile.ts';
import { recognise } from './audiveris.ts';
import { REAL_CASES, REAL_CASE_DIR, checkCase } from './realCases.ts';

const { values } = parseArgs({ options: { only: { type: 'string' }, out: { type: 'string' } } });
const outRoot = values.out ?? join('private', 'real-cases');
delete process.env.HOMR;

let failed = 0;
for (const c of REAL_CASES.filter((x) => !values.only || x.id === values.only)) {
  const run = await recognise(join(REAL_CASE_DIR, `${c.id}.png`), join(outRoot, c.id), () => undefined, () => undefined);
  if (!run.ok) {
    failed++;
    console.log(`${c.id}: not read (${run.reason})`);
    continue;
  }
  // each picture holds one number: the first movement is it, its bars numbered as printed from the picture's first
  // a bar the reader splits in two or drops shifts every later bar, so the case then fails on the bars after it
  const read = readMusicXmlFile((run.scores ?? [run.score])[0]!);
  const problems = read.ok ? checkCase(c, read.chart, read.marks, (printed) => printed - (c.pictureFirstBar ?? 1)) : [`refused: ${read.reason}`];
  if (problems.length > 0) failed++;
  console.log(`${c.id}: ${problems.length === 0 ? 'as printed' : problems.join('; ')}`);
}
if (failed > 0) {
  console.log(`${failed} case(s) not as printed`);
  process.exitCode = 1;
}
