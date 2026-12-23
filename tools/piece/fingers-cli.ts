import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { hasErrors } from '../../src/core/piece/diagnostics';
import { writeFingers } from './fingers';
import { checkPieceFolder } from './folder';
import { loadLevelsFile } from './levels';

const USAGE = 'usage: npm run piece:fingers -- <piece id>... [--write]  (without --write it only shows the fingers)';
const { values, positionals } = parseArgs({ allowPositionals: true, options: { write: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
if (values.help || positionals.length === 0) {
  console.log(USAGE);
  process.exit(values.help ? 0 : 2);
}
const DIR = 'content/pieces';
const { levels } = loadLevelsFile('content/curriculum/levels.json');
let failed = false;
for (const id of positionals) {
  try {
    const check = checkPieceFolder(DIR, id, levels);
    const { compiled, level } = check;
    if (!compiled?.chart || !compiled.sources || !level) throw new Error('does not compile, or its level is unknown (npm run piece:lint)');
    const path = join(DIR, id, 'piece.abc');
    const abc = readFileSync(path, 'utf-8');
    const written = writeFingers(abc, compiled.chart, compiled.sources.notes, level);
    console.log(`${id}: ${written.added} number(s) ${values.write ? 'written' : 'to write'}, ${compiled.chart.notes.length} notes`);
    for (const line of written.preview) console.log(`  ${line}`);
    if (values.write && written.added > 0) {
      writeFileSync(path, written.abc);
      if (hasErrors(checkPieceFolder(DIR, id, levels).lint)) throw new Error('written, but piece:lint finds an error in it');
    }
  } catch (e) {
    failed = true;
    console.error(`${id}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
process.exit(failed ? 1 : 0);
