/**
 * `npx tsx tools/analysis/ladder-sheet-cli.ts [ladder id ...] [--out <folder>] [--abcjs <url>]`: each ladder's sheet
 * (core_22 rule 11) as one HTML page, by default every ladder in content/ladders into test-logs/ladders/<id>.html. The page
 * loads the pinned abcjs; `--abcjs` points it at a local copy, for a screenshot where the network has no CDN.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadLadders } from '../piece/ladders';
import { renderLadderSheet } from './ladderSheet';

const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const out = option('--out') ?? 'test-logs/ladders';
const abcjs = option('--abcjs');
const shipped = loadLadders('content/ladders');
const ladders = shipped.filter((l) => args.length === 0 || args.includes(l.id));
if (ladders.length === 0) {
  console.error(`no ladder named ${args.join(', ')} in content/ladders`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });
for (const ladder of ladders) {
  const file = join(out, `${ladder.id}.html`);
  writeFileSync(file, renderLadderSheet(ladder, abcjs, shipped));
  console.log(`${file}: ${ladder.levels.length} levels`);
}
