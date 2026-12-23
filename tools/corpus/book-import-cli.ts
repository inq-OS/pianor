/**
 * `npx tsx tools/corpus/book-import-cli.ts --book <book> --pdf <book.pdf> --index <number-index.json> --origin <text>
 *   --license CC0-1.0 (--plan | --chunk N) [--size 5] [--page-count N] [--work private/book-import] [--out content/corpus] [--key content/corpus] [--dry]`
 * (core_08 rule 22): a teaching book read by machine into the corpus, one chunk at a time. `--plan` lists the chunks;
 * `--chunk N` draws that chunk's pages at 300 dots an inch, reads them with Audiveris as one PDF, cuts the movements
 * into the chunk's numbers and writes each as a corpus piece, then writes the chunk's report beside the reading and
 * prints it. A number that is already in the corpus, typed or from an open file, is never replaced: it is the answer
 * key the reading is scored against. For the maintainer's computer: it needs Audiveris, and `pdftoppm` on the PATH or
 * `PDF_PYTHON` naming a Python that has pypdfium2. Only wiring: the decisions are in `bookImport.ts`.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { parseChart, pieceMetaSchema } from '../../src/core/chart/index.ts';
import { nearCopyLines } from '../../src/core/import/nearCopies.ts';
import { readMusicXmlFile } from '../analysis/scoreFile.ts';
import { decodePngGray } from '../import/clean.ts';
import { readBook } from '../import/audiveris.ts';
import { IMPLICIT_TUPLETS } from '../import/photo.ts';
import { barsOf, scoreReadings } from '../import/omrScore.ts';
import { pagesPdf } from '../import/pagesPdf.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { roundTrip } from './abcRoundTrip.ts';
import { bookChunks, chunkPages, chunkReport, fateOf, guessedDots, heldFor, keyFolders, lostMeasures, numbersOf, octaveSigns, pickReading, sectionEndsIn, unprintedKeys, wrongBars, type NumberIndex, type NumberRow, type ReadMovement, type ReadNumber } from './bookImport.ts';
import { corpusLevels, listCorpus, readCorpusPiece } from './corpus.ts';
import { MACHINE_TAG, OPEN_LICENSES, OPEN_SCORE_FILE, openPiece, openPieceId, type OpenLicense } from './openImport.ts';

const { values } = parseArgs({
  options: {
    book: { type: 'string' }, pdf: { type: 'string' }, index: { type: 'string' }, origin: { type: 'string' }, license: { type: 'string' },
    plan: { type: 'boolean' }, chunk: { type: 'string' }, size: { type: 'string' }, 'page-count': { type: 'string' },
    work: { type: 'string' }, out: { type: 'string' }, key: { type: 'string' }, 'plain-tuplets': { type: 'boolean' }, dry: { type: 'boolean' },
  },
});
const usage = 'usage: npx tsx tools/corpus/book-import-cli.ts --book <book> --pdf <book.pdf> --index <number-index.json> --origin <text> --license CC0-1.0 (--plan | --chunk N) [--size 5] [--page-count N] [--work private/book-import] [--out content/corpus] [--key content/corpus] [--plain-tuplets] [--dry]';
if (!values.book || !values.index || (!values.plan && (!values.chunk || !values.pdf || !values.origin || !values.license))) {
  console.error(usage);
  process.exit(2);
}
const book = values.book;
const index = JSON.parse(readFileSync(values.index, 'utf-8')) as NumberIndex;
const pageCount = Number(values['page-count'] ?? index.pages);
if (!(pageCount >= 1)) {
  console.error('the print\'s page count is needed, so the last number is read to its end: give --page-count, or "pages" in the index');
  process.exit(2);
}
const chunks = bookChunks(index, pageCount, Number(values.size ?? 5));
if (values.plan) {
  chunks.forEach((c, i) => console.log(`chunk ${i + 1}: pages ${c.first}-${c.last}, Nos ${c.numbers.join(', ')}`));
  process.exit(0);
}
const license = values.license as OpenLicense;
if (!OPEN_LICENSES.includes(license)) {
  console.error(`the licence must be one of ${OPEN_LICENSES.join(', ')}; a book in the grey area is read with --out private/corpus`);
  process.exit(2);
}
const n = Number(values.chunk);
const chunk = chunks[n - 1];
if (!chunk) {
  console.error(`there is no chunk ${values.chunk}: the book has ${chunks.length} (--plan lists them)`);
  process.exit(2);
}
const pdf = values.pdf!;
const work = join(values.work ?? join('private', 'book-import'), book, `chunk-${String(n).padStart(2, '0')}`);
const out = values.out ?? join('content', 'corpus');
mkdirSync(work, { recursive: true });

/** One page of the PDF as a grey PNG at 300 dots an inch. */
function pagePng(page: number): Uint8Array {
  const dir = mkdtempSync(join(tmpdir(), 'book-page-'));
  const file = join(dir, 'page.png');
  try {
    const python = process.env.PDF_PYTHON;
    if (python) {
      const script = 'import sys, pypdfium2 as p\nd = p.PdfDocument(sys.argv[1])\nd[int(sys.argv[2]) - 1].render(scale=300 / 72, grayscale=True).to_pil().save(sys.argv[3])';
      execFileSync(python, ['-c', script, pdf, String(page), file]);
    } else {
      execFileSync('pdftoppm', ['-r', '300', '-gray', '-png', '-singlefile', '-f', String(page), '-l', String(page), pdf, join(dir, 'page')]);
    }
    return new Uint8Array(readFileSync(file));
  } catch (e) {
    throw new Error(`page ${page} could not be drawn (${e instanceof Error ? e.message : String(e)}): put pdftoppm on the PATH, or set PDF_PYTHON to a Python that has pypdfium2`, { cause: e });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const pages = Array.from({ length: chunk.last - chunk.first + 1 }, (_, i) => chunk.first + i);
const pagesText = chunk.first === chunk.last ? `page ${chunk.first}` : `pages ${chunk.first}-${chunk.last}`;
console.log(`chunk ${n}: ${pagesText}, Nos ${chunk.numbers.join(', ')}`);
const chunkPdf = join(work, `${book}-chunk-${String(n).padStart(2, '0')}.pdf`);
writeFileSync(chunkPdf, pagesPdf(pages.length, (i) => decodePngGray(pagePng(pages[i]!))));
console.log(`drawn: ${chunkPdf}; Audiveris reads it`);
type ChunkRead = { ok: true; numbers: ReadNumber[]; how: string; movements: ReadMovement[]; notes: string[][]; borrowed: number[] } | { ok: false; reason: string };
/**
 * One reading of the chunk by Audiveris, cut into the chunk's numbers, with each movement's reader notes. A movement
 * the game's reader refuses is taken from `fallback` (the other reading) when that has as many movements, so one bad
 * movement does not cost the whole chunk its reading; `borrowed` lists them.
 */
async function readChunk(dir: string, options: readonly string[], fallback?: ChunkRead): Promise<ChunkRead> {
  const run = await readBook(chunkPdf, [], join(work, dir), () => process.stdout.write('.'), options).done;
  process.stdout.write('\n');
  if (!run.ok) return { ok: false, reason: `not read: ${run.reason}` };
  const movements: ReadMovement[] = [];
  const notes: string[][] = [];
  const borrowed: number[] = [];
  for (const [i, file] of run.scores.entries()) {
    const read = readMusicXmlFile(file);
    if (read.ok) {
      movements.push({ chart: read.chart, marks: read.marks });
      notes.push(read.warnings);
      continue;
    }
    if (fallback?.ok && fallback.movements.length === run.scores.length) {
      movements.push(fallback.movements[i]!);
      notes.push([...fallback.notes[i]!, `this movement from the other reading: ${read.reason}`]);
      borrowed.push(i);
      continue;
    }
    return { ok: false, reason: `${basename(file)} is not read by the game's reader: ${read.reason}. Mend the reader, then run the chunk again` };
  }
  const cut = numbersOf(movements, chunk!.items, chunkPages(index, chunk!));
  return cut.ok ? { ...cut, movements, notes, borrowed } : cut;
}

// read twice: with triplets read throughout a run marked only in its first bar, and plain; each number keeps the reading
// whose bars fit their meter better (`pickReading`), the triplet one when equal; --plain-tuplets reads plain only
const plain = await readChunk('audiveris-plain', []);
const tuplets = values['plain-tuplets'] ? undefined : await readChunk('audiveris', IMPLICIT_TUPLETS, plain);
const first = tuplets?.ok ? tuplets : plain;
if (!first.ok) {
  const report = `## Chunk ${n}: ${pagesText}\n\nNot read: ${first.reason}.\n`;
  writeFileSync(join(work, 'report.md'), report);
  console.error(report);
  process.exit(1);
}
const plainNumbers = plain.ok && plain !== first ? new Map(plain.numbers.map((r) => [r.number, r] as const)) : new Map<number, ReadNumber>();
const chosen = first.numbers.map((r) => {
  const pick = first === plain ? { reading: r, plain: true } : pickReading(r, plainNumbers.get(r.number));
  const from = pick.plain ? (plain.ok ? plain : first) : first;
  return { number: pick.reading, plain: (pick.plain && first !== plain) || (first.ok && first.borrowed.includes(r.movement)), movements: from.movements, notes: from.notes, disagree: pick.disagree };
});
const cut = { how: `${first.how}${first === plain ? '; read plain' : `; triplets read throughout, plain kept for Nos ${chosen.filter((c) => c.plain).map((c) => c.number.number).join(', ') || 'none'}`}` };

const levels = corpusLevels(loadLevelsFile('content/curriculum/levels.json').levels);
// the keys are looked up where the typed and open pieces are, which is the output too unless a grey-area book goes to private/
const keyDir = values.key ?? join('content', 'corpus');
const inCorpus = new Map(listCorpus(keyDir).filter((p) => p.book === book).map((p) => [p.folder, p] as const));
const inOut = new Map(listCorpus(out).filter((p) => p.book === book).map((p) => [p.folder, p] as const));
const rows: NumberRow[] = [];
for (const { number, movements, notes: readerNotes, disagree } of chosen) {
  const id = openPieceId(book, number.number);
  const piece = openPiece(
    { book, number: number.number, file: chunkPdf, license, origin: values.origin!, machine: { reader: 'Audiveris', pages: pagesText } },
    { ok: true, chart: number.chart, marks: movements[number.movement]!.marks, warnings: readerNotes[number.movement] ?? [] },
  );
  const bars = number.chart.bars.length;
  const notes = number.chart.notes.length;
  if (!piece.ok) {
    rows.push({ number: number.number, bars, notes, outcome: `left out: ${piece.reason}`, notation: '-', warnings: 0 });
    continue;
  }
  const chart = parseChart(JSON.parse(piece.chart));
  const meta = pieceMetaSchema.parse(JSON.parse(piece.meta));
  const trip = chart.ok ? roundTrip(chart.chart, meta) : undefined;
  const notation = !trip ? 'not parsed' : trip.kind === 'same' ? 'same' : trip.kind === 'refused' ? `refused: ${trip.reasons.join('; ')}` : trip.kind === 'changed' ? `changed: ${trip.first}` : 'not compiled';
  const reading = join(work, 'numbers', id);
  mkdirSync(reading, { recursive: true });
  writeFileSync(join(reading, OPEN_SCORE_FILE), piece.chart);
  writeFileSync(join(reading, 'piece.meta.json'), piece.meta);
  // a number already in the corpus, typed, from an open file or corrected by hand, is the key and is kept; an earlier
  // machine reading is replaced
  const had = inCorpus.get(id) ?? inOut.get(id);
  const key = had ? readCorpusPiece(had, levels) : undefined;
  const fate = fateOf(had ? { file: had.file, tags: key?.meta?.tags ?? [] } : undefined, MACHINE_TAG);
  const keyed = fate === 'keep-typed' || fate === 'keep-open' || fate === 'keep-corrected';
  // a key typed in parts (`<id>-part2`, ...) is the parts laid end to end
  const keyParts = keyed && key?.chart ? keyFolders([...(inCorpus.has(id) ? inCorpus : inOut).keys()], id).map((f) => (f === id ? key : readCorpusPiece((inCorpus.get(f) ?? inOut.get(f))!, levels))) : [];
  const keyCharts = keyParts.flatMap((p) => (p?.chart ? [p.chart] : []));
  const keyBars = chart.ok && keyParts.length > 0 && keyCharts.length === keyParts.length ? keyCharts.flatMap((c) => barsOf(c, { lengths: true })) : undefined;
  const score = keyBars && chart.ok ? scoreReadings(new Map([[id, keyBars]]), [barsOf(chart.chart, { lengths: true })])[0] : undefined;
  const wrong = keyBars && chart.ok ? wrongBars(keyBars, barsOf(chart.chart, { lengths: true })) : undefined;
  const held = disagree ?? (chart.ok ? heldFor(chart.chart, notation, lostMeasures(number, movements[number.movement]!.marks), octaveSigns(number, movements[number.movement]!.marks), unprintedKeys(number, movements[number.movement]!.marks), sectionEndsIn(number, movements[number.movement]!.marks), guessedDots(number, movements[number.movement]!.marks)) : `notation ${notation}`);
  let outcome: string;
  if (keyed) outcome = `kept (${fate === 'keep-typed' ? 'typed' : fate === 'keep-corrected' ? 'corrected by hand' : 'open file'})${key?.chart ? '' : `; the key could not be read: ${key?.errors[0] ?? 'no chart'}`}`;
  else if (held) {
    // the corpus never keeps a reading the latest pass found wrong: an earlier machine reading goes too
    if (fate === 'replace' && !values.dry) rmSync(join(out, book, id), { recursive: true, force: true });
    outcome = `held: ${held}${fate === 'replace' ? (values.dry ? ' (the earlier reading would be taken out)' : ' (the earlier reading taken out)') : ''}`;
  } else if (values.dry) outcome = 'not written (--dry)';
  else {
    const folder = join(out, book, id);
    mkdirSync(folder, { recursive: true });
    for (const old of readdirSync(folder)) rmSync(join(folder, old));
    writeFileSync(join(folder, OPEN_SCORE_FILE), piece.chart);
    writeFileSync(join(folder, 'piece.meta.json'), piece.meta);
    outcome = fate === 'replace' ? 'written (replaces the earlier reading)' : 'written';
  }
  rows.push({ number: number.number, bars, notes, outcome, notation, warnings: piece.warnings.length, ...(score ? { score } : {}), ...(wrong ? { wrong } : {}), ...(chart.ok && !keyed ? { near: nearCopyLines(chart.chart) } : {}), ...(keyed ? { wouldHold: held ?? null } : {}) });
}
const report = chunkReport(`Chunk ${n}: ${pagesText}`, cut.how, rows);
writeFileSync(join(work, 'report.md'), report);
console.log(report);
