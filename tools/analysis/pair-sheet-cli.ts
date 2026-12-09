/**
 * `npx tsx tools/analysis/pair-sheet-cli.ts [piece id ...] [--out <file>] [--abcjs <url>]`: the pair sheet (core_18 rule 7)
 * of every piece in content/pieces, or of the pieces named, as one HTML page, by default test-logs/pairs.html. `--abcjs`
 * points the page at a local copy of abcjs, for a screenshot where the network has no CDN.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { loadLevelsFile } from '../piece/levels';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { pairSheetData, renderPairSheet } from './pairSheet';

const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const out = option('--out') ?? 'test-logs/pairs.html';
const abcjs = option('--abcjs');
const dir = 'content/pieces';
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const pieces = listPieceFolders(dir)
  .filter((folder) => args.length === 0 || args.includes(folder))
  .flatMap((folder) => {
    const c = checkPieceFolder(dir, folder, levels).compiled;
    return c?.chart && c.meta ? [{ id: c.meta.id, title: c.meta.title, chart: c.chart }] : [];
  });
if (pieces.length === 0) {
  console.error(`no piece named ${args.join(', ')} in ${dir}`);
  process.exit(1);
}
const data = pairSheetData(pieces);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, renderPairSheet(data, abcjs));
const pairs = data.flatMap((p) => p.pairs);
const undrawn = pairs.flatMap((p) => [p.question, p.answer]).filter((p) => p.abc.startsWith('%')).length;
console.log(`${out}: ${pairs.length} pairs (${pairs.filter((p) => p.confidence === 'sure').length} sure) in ${data.filter((p) => p.pairs.length).length} of ${data.length} pieces; ${undrawn} phrases not drawn`);
