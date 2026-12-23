/**
 * `npx tsx tools/analysis/variation-board-cli.ts <octave|widen|key|shift|dotted|held|mode> [--low n] [--arg n] [--seed s] [--out file] [--abcjs url]`:
 * the variation board of core_19 rule 5, twenty variations (two a level) over ten levels of the change's ladder from
 * `--low` (default 1), of pairs from the pieces in content/pieces, each plain and changed, in test-logs/variation-board-<change>.html.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseStyleList } from '../../src/core/properties/styles';
import { WARM_UP_ARGS, type PlayedKind } from '../../src/core/variation';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { loadLadders } from '../piece/ladders';
import { loadLevelsFile } from '../piece/levels';
import { renderVariationBoard, variationBoardData } from './variationBoard';

const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const low = Number(option('--low') ?? 1);
const arg = option('--arg');
const seed = option('--seed') ?? 'board-1';
const abcjs = option('--abcjs');
const outOption = option('--out');
const kind = args[0] as PlayedKind;
if (!(kind in WARM_UP_ARGS)) {
  console.error(`usage: variation-board-cli.ts <${Object.keys(WARM_UP_ARGS).join('|')}> [--low n] [--arg n] [--seed s] [--out file]`);
  process.exit(2);
}
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf8')));
const ladders = loadLadders('content/ladders');
const pieces = listPieceFolders('content/pieces').flatMap((id) => {
  const chart = checkPieceFolder('content/pieces', id, levels).compiled?.chart;
  return chart ? [{ id, chart }] : [];
});
const board = variationBoardData(kind, low, pieces, { ladders, levels, styles }, { seed, ...(arg === undefined ? {} : { arg: Number(arg) }) });
const out = outOption ?? `test-logs/variation-board-${kind}.html`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, renderVariationBoard(board, abcjs));
const refused = board.refused.map((r) => `${r.reason} ${r.count}`).join(', ') || 'none';
console.log(`${out}: ${board.entries.length} variations, ${board.ladder} ${board.band.low} to ${board.band.high}; refused while filling: ${refused}${board.short.length ? `; short levels: ${board.short.join(', ')}` : ''}`);
