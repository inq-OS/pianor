/**
 * A labelled set of pieces for fitting the Learned model: our own neutral manifest, so any graded repertoire (CIPI, our
 * confirmed pieces, a teacher's list) is read the same way. Scores are read from files next to the manifest and never
 * copied anywhere; only the fitted numbers leave this folder.
 */
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { z } from 'zod';
import type { Chart } from '../../src/core/chart';
import { parseChart } from '../../src/core/chart/migrate';
import { compilePiece } from '../../src/core/piece/compile';
import { readMusicXmlFile } from './scoreFile';

export const manifestSchema = z.object({
  schemaVersion: z.literal(1),
  /** For people: "CIPI". */
  name: z.string().min(1),
  /** The set's licence as its makers give it. */
  licence: z.string().min(1),
  /** May a model fitted on it be committed and built into the game? Only a person sets true, after reading the licence. */
  publishable: z.boolean(),
  label: z.object({ name: z.string().min(1), min: z.number(), max: z.number() }),
  /**
   * For a label that is a place in an order (a teaching book's page order): `within-book`, the default, compares pieces
   * only inside one book, each book its own scale; `across-books` when one order runs through every book (a method in
   * volumes). The bench (`bench.ts`) reads it; a grade needs neither.
   */
  order: z.enum(['within-book', 'across-books']).optional(),
  items: z.array(
    z.object({
      id: z.string().min(1),
      /** Held out together in cross-validation, usually the composer. */
      group: z.string().min(1),
      /** The book (or volume) the piece is in, for a label that is a place in a book; none: the whole set is one book. */
      book: z.string().min(1).optional(),
      /**
       * The piece it is, when several items are one piece: a piece graded by several boards is an item for each, its `book`
       * the board and its `label` that board's grade, so grades are only compared inside one board.
       */
      piece: z.string().min(1).optional(),
      label: z.number(),
      /** Score files relative to the manifest; several for a work in movements. */
      files: z.array(z.string().min(1)).min(1),
      /**
       * The printed tempo in quarter notes a minute, for one score file that names none or carries an uploader's practice
       * tempo: the piece is scored at it (`atPrintedTempo`). It is what a print says, never chosen by how the piece scores.
       */
      bpm: z.number().positive().optional(),
    }).refine((it) => it.bpm === undefined || it.files.length === 1, 'a printed tempo belongs to one score file'),
  ),
});
export type Manifest = z.infer<typeof manifestSchema>;

export type ReadResult = { ok: true; chart: Chart; warnings?: string[] } | { ok: false; reason: string };

const MUSICXML = new Set(['.musicxml', '.mxl', '.xml']);

/**
 * One score file as a chart: a piece folder or a `piece.abc` with its `piece.meta.json` beside it, a `.chart.json`, or
 * MusicXML (`.musicxml`, `.xml`, `.mxl`, read by `scoreFile.ts`, with what it simplified in `warnings`). A file that
 * cannot be read is listed with why rather than failing the run.
 */
export function readScore(path: string): ReadResult {
  if (!existsSync(path)) return { ok: false, reason: `no such file: ${path}` };
  if (path.endsWith('.chart.json')) {
    const parsed = parseChart(JSON.parse(readFileSync(path, 'utf-8')));
    return parsed.ok ? { ok: true, chart: parsed.chart } : { ok: false, reason: parsed.errors.join('; ') };
  }
  if (MUSICXML.has(extname(path).toLowerCase())) return readMusicXmlFile(path);
  const abcPath = extname(path) === '.abc' ? path : join(path, 'piece.abc');
  const metaPath = join(dirname(abcPath), 'piece.meta.json');
  if (!existsSync(abcPath) || !existsSync(metaPath)) return { ok: false, reason: `not a score this reader knows: ${basename(path)}` };
  const compiled = compilePiece({ abc: readFileSync(abcPath, 'utf-8'), meta: readFileSync(metaPath, 'utf-8') });
  return compiled.chart ? { ok: true, chart: compiled.chart } : { ok: false, reason: compiled.diagnostics.map((d) => d.message).join('; ') };
}

/** The tempo at least half of the piece runs at or under: a file may open, or end, at a tempo that is not the piece's. */
function middleTempo(chart: Chart): number {
  const end = chart.bars.at(-1)?.endTick ?? 0;
  const stretches = chart.tempoMap.map((t, i) => ({ bpm: t.bpm, ticks: (chart.tempoMap[i + 1]?.tick ?? end) - t.tick })).sort((a, b) => a.bpm - b.bpm);
  let ticks = 0;
  return stretches.find((s) => (ticks += s.ticks) * 2 >= end)!.bpm;
}

/** The chart with its middle tempo brought to the printed one, if a set gives it: slower and faster places keep their share of it. */
export function atPrintedTempo(chart: Chart, bpm: number | undefined): Chart {
  if (bpm === undefined) return chart;
  const factor = bpm / middleTempo(chart);
  return { ...chart, tempoMap: chart.tempoMap.map((t) => ({ ...t, bpm: t.bpm * factor })) };
}

/** Read and validate a manifest file; its items' files are relative to its folder. */
export function readManifest(path: string): Manifest {
  return manifestSchema.parse(JSON.parse(readFileSync(path, 'utf-8')));
}

/** A piece of the game by its id, from `content/pieces`, else the gitignored `private/pieces`; null when neither holds one that can be read. */
export function pieceChart(id: string): Chart | null {
  const found = ['content/pieces', 'private/pieces'].map((dir) => readScore(join(dir, id))).find((r) => r.ok);
  return found?.ok ? found.chart : null;
}
