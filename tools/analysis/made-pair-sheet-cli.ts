/**
 * `npx tsx tools/analysis/made-pair-sheet-cli.ts [ladder id ...] [--board] [--asked n] [--shown n] [--seed s] [--out file] [--abcjs url]`:
 * the made-pair sheet (core_21 rule 12): for every level of the ladders named (reading, values and intervals by default),
 * `--asked` pairs made (default 20, the bank's need) and `--shown` of them on the staff with sound (default 2), by default
 * to test-logs/made-pairs.html. `--board` writes the by-ear board instead (rule 13): twenty pairs spread over every
 * level served, each marked fine or refused by ear, to test-logs/made-pair-board.html. The pairs never repeat eight notes of a piece in content/pieces.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { referenceWindows } from '../../src/core/generate/similarity';
import { parseStyleList } from '../../src/core/properties/styles';
import { MADE_LADDERS } from '../../src/core/templates';
import { loadLevelsFile } from '../piece/levels';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { loadLadders } from '../piece/ladders';
import { BOARD_SIZE, loadFoundLoads, loadRepository, madePairBoardData, madePairSheetData, renderMadePairBoard, renderMadePairSheet } from './madePairSheet';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const out = option('--out') ?? 'test-logs/made-pairs.html';
const abcjs = option('--abcjs');
const asked = Number(option('--asked') ?? 20);
const shown = Number(option('--shown') ?? 2);
const seed = option('--seed') ?? 'sheet';
// the phrases found in the books (core_21 rule 25): a made pair outside their band at its level and company is dropped
const found = loadFoundLoads();
const boardAt = args.indexOf('--board');
const board = boardAt >= 0;
if (board) args.splice(boardAt, 1);
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf8')));
const all = loadLadders('content/ladders');
const asking = all.filter((l) => (MADE_LADDERS as readonly string[]).includes(l.kind) && (args.length === 0 || args.includes(l.id)));
const charts = listPieceFolders('content/pieces').flatMap((f) => checkPieceFolder('content/pieces', f, levels).compiled?.chart ?? []);
if (board) {
  const pairs = madePairBoardData(asking, loadRepository('content/templates'), levels, styles, { size: BOARD_SIZE, seed, avoid: referenceWindows(charts), ...(found ? { found } : {}) }, all);
  const file = out === 'test-logs/made-pairs.html' ? 'test-logs/made-pair-board.html' : out;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, renderMadePairBoard(pairs, seed, abcjs));
  console.log(`${file}: ${pairs.length} pairs from ${new Set(pairs.map((p) => p.ladder)).size} ladders`);
  process.exit(0);
}
const data = madePairSheetData(asking, loadRepository('content/templates'), levels, styles, { asked, shown, seed, avoid: referenceWindows(charts), ...(found ? { found } : {}) }, all);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, renderMadePairSheet(data, abcjs));
const full = data.filter((l) => l.made === asked).length;
const none = data.filter((l) => l.made === 0).map((l) => `${l.ladder} ${l.level}`);
console.log(`${out}: ${data.length} levels, ${full} with all ${asked} pairs, ${none.length} with none${none.length ? ` (${none.join(', ')})` : ''}`);
