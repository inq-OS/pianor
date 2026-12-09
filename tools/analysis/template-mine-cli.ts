/**
 * `npx tsx tools/analysis/template-mine-cli.ts [--check]`: reads every piece in content/pieces, writes the rhythm cells and
 * figures met in at least three pieces to content/templates/ (core_21 rule 4), and prints the share of bars they match per
 * book. `--check` writes nothing and fails when the files are not what the pieces give.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadLevelsFile } from '../piece/levels';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { mineTemplates, shareByGroup, type MinedPiece } from './templateMine';

const BOOKS = ['beyer-op101', 'czerny-op599'];
const dir = 'content/pieces';
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const pieces: MinedPiece[] = listPieceFolders(dir).flatMap((folder) => {
  const c = checkPieceFolder(dir, folder, levels).compiled;
  return c?.chart && c.meta ? [{ id: c.meta.id, tags: c.meta.tags, chart: c.chart }] : [];
});
const mined = mineTemplates(pieces);
const files = {
  'rhythm-cells.json': { schemaVersion: 1, kind: 'rhythm-cells', templates: mined.cells },
  'figures.json': { schemaVersion: 1, kind: 'figures', templates: mined.figures },
};
const out = 'content/templates';
mkdirSync(out, { recursive: true });
let stale = false;
for (const [name, body] of Object.entries(files)) {
  const text = `${JSON.stringify(body, null, 1)}\n`;
  const path = join(out, name);
  if (process.argv.includes('--check')) {
    let old = '';
    try { old = readFileSync(path, 'utf8'); } catch { /* missing counts as stale */ }
    if (old !== text) { console.error(`${path} is not what the pieces give: run the tool`); stale = true; }
  } else writeFileSync(path, text);
}
console.log(`${pieces.length} pieces: ${mined.cells.length} rhythm cells, ${mined.figures.length} figures`);
for (const r of shareByGroup(pieces, { cells: mined.cells, figures: mined.figures }, BOOKS)) {
  console.log(`${r.group}: ${r.pieces} pieces, ${r.bars} bars; a cell matches ${Math.round(r.cells * 100)} %, a figure ${Math.round(r.figures * 100)} %`);
}
if (stale) process.exit(1);
