/**
 * `npx tsx tools/analysis/template-mine-cli.ts [--check]`: reads every piece in content/pieces and content/corpus, writes the rhythm cells,
 * figures and one beat's figures met in at least three pieces, and the question-and-answer forms and cadences of their pairs, to content/templates/
 * (core_21 rules 4 and 6), and prints the share of bars and of pairs they match per book. `--check` writes nothing and
 * fails when the files are not what the pieces give. The game's files are older than the pieces on purpose: blind readers
 * liked the tunes less that were made from twice the patterns, the corpus's open score files read too (core_21, what was tried), so
 * newly written files go in only with a board that says so.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadLevelsFile } from '../piece/levels';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { mineTemplates, shareByGroup, type MinedPiece } from './templateMine';

const BOOKS = ['beyer-op101', 'czerny-op599'];
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const read = (dir: string): MinedPiece[] =>
  listPieceFolders(dir).flatMap((folder) => {
    const c = checkPieceFolder(dir, folder, levels).compiled;
    return c?.chart && c.meta ? [{ id: c.meta.id, tags: c.meta.tags, chart: c.chart }] : [];
  });
// the game's pieces and every book of the corpus (core_21 rule 4)
const corpus = 'content/corpus';
const books = existsSync(corpus) ? readdirSync(corpus).filter((b) => listPieceFolders(join(corpus, b)).length > 0).sort() : [];
const pieces: MinedPiece[] = [...read('content/pieces'), ...books.flatMap((b) => read(join(corpus, b)))];
const mined = mineTemplates(pieces);
const files = {
  'rhythm-cells.json': { schemaVersion: 1, kind: 'rhythm-cells', templates: mined.cells },
  'figures.json': { schemaVersion: 1, kind: 'figures', templates: mined.figures },
  'beat-figures.json': { schemaVersion: 1, kind: 'beat-figures', templates: mined.beatFigures },
  'forms.json': { schemaVersion: 1, kind: 'forms', templates: mined.forms },
  'cadences.json': { schemaVersion: 1, kind: 'cadences', templates: mined.cadences },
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
console.log(`${pieces.length} pieces: ${mined.cells.length} rhythm cells, ${mined.figures.length} figures, ${mined.beatFigures.length} beat figures, ${mined.forms.length} forms, ${mined.cadences.length} cadences`);
const pct = (x: number) => `${Math.round(x * 100)} %`;
for (const r of shareByGroup(pieces, mined, BOOKS)) {
  console.log(`${r.group}: ${r.pieces} pieces, ${r.bars} bars; a cell matches ${pct(r.cells)}, a figure ${pct(r.figures)}; ${r.beats} beats of notes, a beat figure ${pct(r.beatFigures)}; ${r.pairs} pairs, a form ${pct(r.forms)}, a cadence ${pct(r.cadences)}`);
}
if (stale) process.exit(1);
