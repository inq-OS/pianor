/**
 * `npx tsx tools/corpus/open-import-cli.ts --picks <picks.json> --from <folder> [--out content/corpus] [--force]`:
 * the open score files a picks list names become corpus pieces (core_08 rule 20). Only wiring: the files and the
 * terminal; the piece is named by `openImport.ts`. Every file left out is named with its reason, and the run fails
 * when any was.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { readMusicXmlFile } from '../analysis/scoreFile.ts';
import { OPEN_SCORE_FILE, openPiece, withoutPart, type OpenPick } from './openImport.ts';

const { values } = parseArgs({ options: { picks: { type: 'string' }, from: { type: 'string' }, out: { type: 'string' }, force: { type: 'boolean' } } });
if (!values.picks || !values.from) {
  console.error('usage: npx tsx tools/corpus/open-import-cli.ts --picks <picks.json> --from <folder of the fetched files> [--out content/corpus] [--force]');
  process.exit(2);
}
const out = values.out ?? join('content', 'corpus');
const picks = JSON.parse(readFileSync(values.picks, 'utf-8')) as OpenPick[];
let written = 0;
const left: string[] = [];
for (const pick of picks) {
  const name = `${pick.book} No. ${pick.number} (${pick.file})`;
  const piece = openPiece(pick, readMusicXmlFile(join(values.from, pick.file), (xml) => (pick.without ? withoutPart(xml, pick.without) : xml)));
  if (!piece.ok) {
    left.push(`${name}: ${piece.reason}`);
    continue;
  }
  const folder = join(out, pick.book, piece.id);
  if (existsSync(folder) && !values.force) {
    left.push(`${name}: ${folder} is already there (--force replaces it)`);
    continue;
  }
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, OPEN_SCORE_FILE), piece.chart);
  writeFileSync(join(folder, 'piece.meta.json'), piece.meta);
  written++;
  console.log(`${folder}${piece.warnings.length > 0 ? `  (${piece.warnings.length} reader notes: ${piece.warnings[0]})` : ''}`);
}
console.log(`${written} pieces written, ${left.length} left out`);
for (const line of left) console.log(`  left out: ${line}`);
if (left.length > 0) process.exitCode = 1;
