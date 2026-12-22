/**
 * `npx tsx tools/analysis/slip-board-cli.ts <sign|scale> [--seed s] [--out file] [--key file]`: the slip's board (core_19 rule 7,
 * `slipBoard.ts`) from the pieces in content/pieces, for the board-reviewer agent, as text in test-logs/slip-board-<by>.txt; which
 * entries are controls goes to the key file, which the reviewer is not given.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { SlipBy } from '../../src/core/variation';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { loadLevelsFile } from '../piece/levels';
import { BOARD_CONTROLS, BOARD_SLIPS, slipBoard } from './slipBoard';

const args = process.argv.slice(2);
const option = (name: string, otherwise: string) => (args.includes(name) ? args[args.indexOf(name) + 1]! : otherwise);
const by = args[0] as SlipBy;
if (by !== 'sign' && by !== 'scale') {
  console.error('usage: slip-board-cli.ts <sign|scale> [--seed s] [--out file] [--key file]');
  process.exit(2);
}
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const charts = listPieceFolders('content/pieces').flatMap((id) => checkPieceFolder('content/pieces', id, levels).compiled?.chart ?? []);
const board = slipBoard(charts, by, option('--seed', 'slip-1'));
const out = option('--out', `test-logs/slip-board-${by}.txt`), keyFile = option('--key', `test-logs/slip-board-${by}.key.txt`);
for (const file of [out, keyFile]) mkdirSync(dirname(file), { recursive: true });
writeFileSync(out, board.sheet);
writeFileSync(keyFile, board.key.map((e) => `${e.id} ${e.control ? 'control' : 'slip'} ${e.piece}`).join('\n'));
console.log(`${out}: ${BOARD_SLIPS} slips and ${BOARD_CONTROLS} controls`);
