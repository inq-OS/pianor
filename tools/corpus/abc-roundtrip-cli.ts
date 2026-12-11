/**
 * `npx tsx tools/corpus/abc-roundtrip-cli.ts [--corpus content/corpus] [--verbose]`: every open score file of the corpus
 * written as the game's ABC and compiled back (abcRoundTrip.ts); prints how many come back the same, and the causes of
 * the rest, counted by file. Only wiring.
 */
import { parseArgs } from 'node:util';
import { listCorpus, readCorpusPiece } from './corpus.ts';
import { roundTrip } from './abcRoundTrip.ts';
import { loadLevelsFile } from '../piece/levels.ts';

const { values } = parseArgs({ options: { corpus: { type: 'string' }, verbose: { type: 'boolean' } } });
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const pieces = listCorpus(values.corpus ?? 'content/corpus').filter((p) => p.file === 'score.chart.json');
const counts = new Map<string, number>();
const bump = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
let same = 0;
for (const piece of pieces) {
  const read = readCorpusPiece(piece, levels);
  if (!read.chart || !read.meta) {
    bump('not read');
    console.log(`${piece.folder}: not read: ${read.errors[0]}`);
    continue;
  }
  const result = roundTrip(read.chart, read.meta);
  if (result.kind === 'same') same++;
  else if (result.kind === 'refused') result.reasons.forEach((r) => bump(`refused: ${r}`));
  else if (result.kind === 'not-compiled') bump('written but not compiled');
  else bump('written but notes changed');
  if (values.verbose && result.kind !== 'same') {
    const detail = result.kind === 'refused' ? result.reasons.join('; ') : result.kind === 'not-compiled' ? result.errors.slice(0, 2).join('; ') : result.first;
    console.log(`${piece.folder}: ${result.kind}: ${detail}`);
  }
}
console.log(`${same} of ${pieces.length} open files come back note for note`);
for (const [key, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${key}`);
