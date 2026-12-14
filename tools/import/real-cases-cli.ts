/**
 * `npx tsx tools/import/real-cases-cli.ts [--only <case id>] [--out private/real-cases]` (ft_Y_04.AC55): the real
 * cases of `realCases.ts` read again from their pictures by Audiveris and held against the print. For the maintainer's
 * computer and the cloud Audiveris job (it needs Audiveris); CI checks the stored readings. A case passes when the importer
 * gets every printed bar it names right, or holds the number where it must, or holds this fresh reading for any reason
 * (it then never reaches the corpus), whatever this Audiveris writes now.
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { readMusicXmlFile } from '../analysis/scoreFile.ts';
import { recognise } from './audiveris.ts';
import { guessedDots, heldFor, lostMeasures, unprintedKeys } from '../corpus/bookImport.ts';
import { REAL_CASES, REAL_CASE_DIR, checkCase, readOnsets } from './realCases.ts';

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
  // the number is the picture's first movement unless the case names another, its bars numbered as printed from its first
  // a bar the reader splits in two or drops shifts every later bar, so the case then fails on the bars after it
  const score = (run.scores ?? [run.score])[(c.movement ?? 1) - 1];
  if (score === undefined) {
    failed++;
    console.log(`${c.id}: read without movement ${c.movement ?? 1}`);
    continue;
  }
  const read = readMusicXmlFile(score);
  const problems = read.ok ? checkCase(c, read.chart, read.marks, (printed) => printed - (c.pictureFirstBar ?? 1)) : [`refused: ${read.reason}`];
  // a fresh reading can go wrong elsewhere than the stored one (Audiveris reads a cut-out picture a little differently
  // from the whole page): it is safe when the importer holds it, whatever the reason, since a held number never
  // reaches the corpus
  const held = read.ok && problems.length > 0 ? heldFor(read.chart, '', lostMeasures({ bars: [0, read.chart.bars.length - 1] }, { shortSystems: read.marks.shortSystems ?? [], systemStarts: read.marks.systemStarts, courtesyBars: read.marks.courtesyBars ?? [] }), (read.marks.octaveShifts ?? []).map((b) => b + 1), unprintedKeys({ bars: [0, read.chart.bars.length - 1], chart: read.chart }, read.marks), read.marks.sectionEnds, guessedDots({ bars: [0, read.chart.bars.length - 1] }, read.marks)) : undefined;
  if (problems.length > 0 && held === undefined) failed++;
  console.log(`${c.id}: ${problems.length === 0 ? 'as printed' : `${held !== undefined ? `held (${held}), so safe; ` : ''}${problems.join('; ')}`}`);
  // a case that fails shows its whole reading, bar by bar, so the log alone tells what the reader made of the picture
  if (problems.length > 0 && read.ok) {
    read.chart.bars.forEach((_, i) => console.log(`  bar ${i + (c.pictureFirstBar ?? 1)}: rh [${readOnsets(read.chart, i, 'rh').join(', ')}] lh [${readOnsets(read.chart, i, 'lh').join(', ')}]`));
    console.log(`  clefs: ${read.chart.tracks.map((t) => `${t.id} ${t.clef}`).join(', ')}`);
  }
}
if (failed > 0) {
  console.log(`${failed} case(s) not as printed`);
  process.exitCode = 1;
}
