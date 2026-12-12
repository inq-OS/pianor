/**
 * `npx tsx tools/import/scan-floor-cli.ts --tests private/import-tests [--floor 155] [--only S04] [--pictures <folder of <id>.png>] [--homr]`
 * (ft_Y_04.AC39): the machine reader on the import test set's scans, scored against their typed keys, failing below a
 * floor of bars read right. For the maintainer's computer only: it needs Audiveris and the private test set, and takes
 * about ten minutes. Each scan goes through `recognise` (the cleaner, then Audiveris; homr only with `--homr`) and every
 * movement through the game's own chain (MusicXML, the game's ABC with gaps, compiled back), as the piece maker reads it.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import { compilePiece } from '../../src/core/piece/compile.ts';
import { readMusicXmlFile } from '../analysis/scoreFile.ts';
import { recognise } from './audiveris.ts';
import { GAP, barsOf, scoreReadings, type Bar } from './omrScore.ts';

const { values } = parseArgs({ options: { tests: { type: 'string' }, floor: { type: 'string' }, only: { type: 'string' }, pictures: { type: 'string' }, homr: { type: 'boolean' }, out: { type: 'string' } } });
const tests = values.tests ?? 'private/import-tests';
const floor = Number(values.floor ?? 155);
/** Where the scans lie: `<id>/<id>.png` under the test set, or flat as `<id>.png` in `--pictures` (the committed public-domain scans, ft_Y_04.AC51). */
const pictures = (id: string): string => (values.pictures ? join(values.pictures, `${id}.png`) : join(tests, 'scans', id, `${id}.png`));
const outRoot = values.out ?? join(tests, 'omr', 'floor');
if (!values.homr) delete process.env.HOMR;

interface Item { id: string; answer_key: string[] }
const manifest = JSON.parse(readFileSync(join(tests, 'manifest.json'), 'utf8')) as { items: Item[] };
if (!Array.isArray(manifest.items)) throw new Error(`${join(tests, 'manifest.json')} has no items list`);
const scans = manifest.items.filter((i) => /^S\d\d/.test(i.id) && (!values.only || i.id.startsWith(values.only)));

const metaFor = (hands: unknown) => JSON.stringify({ id: 'r', title: 'R', level: 1, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'test' } });

/** A movement Audiveris wrote, through the game's chain; a refusal or failure reads as no bars. */
function readingOf(file: string): { bars: Bar[]; why?: string } {
  const read = readMusicXmlFile(file);
  if (!read.ok) return { bars: [], why: read.reason };
  const written = chartToAbc(read.chart, { gaps: true });
  if (!written.ok) return { bars: [], why: written.reason };
  const back = compilePiece({ abc: written.abc, meta: metaFor(written.hands) });
  if (!back.chart) return { bars: [], why: back.diagnostics.find((d) => d.severity === 'error')?.message ?? 'not compiled' };
  // a bar left as rests for the person to fill is wrong, even against a key bar of rests
  const gaps = new Set(written.gaps.map((g) => g.bar - 1));
  return { bars: barsOf(back.chart).map((b, i) => (gaps.has(i) ? [GAP] : b)) };
}

function keyOf(abcPath: string): Bar[] {
  const metaPath = abcPath.replace(/abc$/, 'meta.json');
  for (const p of [abcPath, metaPath]) if (!existsSync(p)) throw new Error(`the answer key file ${p} is missing (the manifest names ${abcPath})`);
  const compiled = compilePiece({ abc: readFileSync(abcPath, 'utf8'), meta: readFileSync(metaPath, 'utf8') });
  if (!compiled.chart) throw new Error(`the key ${abcPath} does not compile`);
  return barsOf(compiled.chart);
}

let right = 0;
let total = 0;
for (const scan of scans) {
  const picture = pictures(scan.id);
  if (!existsSync(picture)) throw new Error(`no picture ${picture}`);
  if (!Array.isArray(scan.answer_key) || !scan.answer_key.some((p) => p.endsWith('.abc'))) throw new Error(`${scan.id} names no .piece.abc answer key`);
  const keys = new Map(scan.answer_key.filter((p) => p.endsWith('.abc')).map((p) => [p.split('/').pop()!.replace('.piece.abc', ''), keyOf(join(tests, p))] as const));
  const run = await recognise(picture, join(outRoot, scan.id), () => undefined, () => undefined);
  const readings = run.ok ? (run.scores ?? [run.score]).map(readingOf) : [];
  const scored = scoreReadings(keys, readings.map((r) => r.bars));
  const bars = scored.reduce((s, k) => s + k.bars, 0);
  const got = scored.reduce((s, k) => s + k.barsRight, 0);
  const notes = `${scored.reduce((s, k) => s + k.notesRight, 0)}/${scored.reduce((s, k) => s + k.notes, 0)} notes`;
  const why = run.ok ? readings.flatMap((r) => (r.why ? [r.why] : [])).slice(0, 2).join('; ') : run.reason;
  console.log(`${scan.id}: ${got}/${bars} bars, ${notes}${why ? `; ${why}` : ''}`);
  right += got;
  total += bars;
}
console.log(`${right} of ${total} bars read right (floor ${floor})`);
if (right < floor) {
  console.log(`BELOW THE FLOOR: a change to the cleaner or the reader lost bars (ft_Y_04.AC39)`);
  process.exitCode = 1;
}
