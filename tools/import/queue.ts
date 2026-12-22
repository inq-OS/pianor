/**
 * The manager's queue of sheets (ft_Y_19 step 1): photos, PDFs and MusicXML files the manager brings in become rows that
 * the laptop reads one at a time, in the order they came, with the photo import's own `readSheet`. The rows are kept in
 * one JSON file under the gitignored `private/photo/` (with a `schemaVersion`), so the queue survives closing Pianor (AC6);
 * a row that was being read when Pianor closed is read again. Each row's files stay in a folder of its own.
 */
import { join } from 'node:path';
import { z } from 'zod';
import { pieceFileName } from '../../src/core/editor/pieceFile.ts';
import { problemBars, readiness } from '../../src/core/import/readiness.ts';
import { sheetKind, titleOf, type SheetResult } from './photo.ts';

export const QUEUE_VERSION = 1;
/** Rows kept at most: a manager clears read rows by saving or throwing them away. */
export const MAX_ROWS = 60;
/** The largest file taken: a phone photo is a few megabytes, a scanned book's PDF tens. */
export const MAX_FILE = 60 * 1024 * 1024;

const readSchema = z.strictObject({
  /** The own piece's id and its file (under the row's folder). */
  id: z.string().regex(/^own-[a-z0-9-]+$/u),
  file: z.string().min(1),
  title: z.string().min(1).max(200),
  bars: z.int().min(1),
  beats: z.int().min(1),
  /** The time signature's lower number when not 4 (core_09.AC77). */
  unit: z.int().min(1).optional(),
  fifths: z.int().min(-7).max(7),
  mode: z.enum(['major', 'minor']),
  hands: z.enum(['RH', 'LH', 'both']),
  /** The bars with something left to fill by hand, in order. */
  problemBars: z.array(z.int().min(1)),
  /** The share of bars that came in whole, 0 to 1 (`core/import/readiness.ts`). */
  readiness: z.number().min(0).max(1),
  stavesUneven: z.boolean(),
});

export const rowSchema = z.strictObject({
  id: z.string().regex(/^q-\d+$/u),
  /** The file's own name, made safe, and where it is kept. */
  name: z.string().min(1).max(200),
  path: z.string().min(1),
  title: z.string().min(1).max(200),
  kind: z.enum(['image', 'score']),
  state: z.enum(['waiting', 'reading', 'read', 'failed']),
  /** Why it was not read: the reading's own words, and the kind of trouble, which the page words in its language. */
  reason: z.string().max(2000).optional(),
  code: z.enum(['unread', 'untaken', 'several']).optional(),
  read: readSchema.optional(),
  /** Where its piece went (ft_Y_19.AC5): the own piece it was opened as in the piece maker. */
  out: z.strictObject({ kind: z.literal('own'), id: z.string().regex(/^own-[a-z0-9-]+$/u) }).optional(),
});
export type QueueRow = z.infer<typeof rowSchema>;

const queueFileSchema = z.strictObject({
  schemaVersion: z.literal(QUEUE_VERSION),
  next: z.int().min(1),
  rows: z.array(rowSchema).max(MAX_ROWS),
});
type QueueFile = z.infer<typeof queueFileSchema>;

export interface QueueIo {
  /** The queue file's text, or null when there is none. */
  load(): string | null;
  save(text: string): void;
  /** Keeps a queue file that could not be read beside it, so the rows in it are not lost to the next save. */
  setAside(text: string): void;
  /** Whether a file or folder is there already: a new row never takes a folder an earlier queue left. */
  exists(path: string): boolean;
  writeFile(path: string, bytes: Uint8Array): void;
  /** Reads one sheet into an own piece in `outDir` (`readSheet` with the real Audiveris). */
  read(path: string, title: string, outDir: string): Promise<SheetResult>;
  /** Whether a row of this kind can be read now: a photo or PDF needs Audiveris there and free (no photo or book of the piece maker being read). */
  free(kind: QueueRow['kind']): boolean;
  /** Where the rows' files go: `<inDir>/<row id>/<name>` and `<outDir>/<row id>/`. */
  inDir: string;
  outDir: string;
}

/** Why a file was refused, as a code the page words in its own language. */
export type Refusal = 'kind' | 'empty' | 'large' | 'full';
export type Added = { ok: true; row: QueueRow } | { ok: false; code: Refusal; reason: string };

/** A file name that stays inside its folder: letters (õ, ä, ö, ü too), digits, dot, dash and underscore. */
function safe(name: string): string {
  const base = (name.replace(/\\/gu, '/').split('/').pop() ?? '').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^\.+/u, '');
  return base.slice(0, 200) || 'sheet';
}

function tryJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function fresh(): QueueFile {
  return { schemaVersion: QUEUE_VERSION, next: 1, rows: [] };
}

export class SheetQueue {
  private file: QueueFile;
  private running = false;

  constructor(private readonly io: QueueIo) {
    const text = io.load();
    this.file = SheetQueue.parse(text);
    if (text !== null && !queueFileSchema.safeParse(tryJson(text)).success) io.setAside(text);
    // a row being read when Pianor closed is read again
    let reopened = false;
    for (const row of this.file.rows) {
      if (row.state === 'reading') {
        row.state = 'waiting';
        reopened = true;
      }
    }
    if (reopened) this.store();
  }

  /** A queue file read; a missing or broken one is an empty queue (the queue sets the broken one aside). */
  static parse(text: string | null): QueueFile {
    if (text === null) return fresh();
    const parsed = queueFileSchema.safeParse(tryJson(text));
    return parsed.success ? parsed.data : fresh();
  }

  /** Where a row's own file is kept: always under its own folder, whatever the queue file says. */
  fileOf(row: QueueRow): string {
    return join(this.io.inDir, row.id, safe(row.name));
  }

  rows(): readonly QueueRow[] {
    return this.file.rows;
  }

  /** The read piece's file: always the row's own output folder, whatever the queue file says. */
  pieceFileOf(row: QueueRow): string | null {
    return row.read ? join(this.io.outDir, row.id, pieceFileName(row.read.id)) : null;
  }

  /** Records where a read row's piece went; false for a row that is not read. */
  setOut(id: string, out: NonNullable<QueueRow['out']>): boolean {
    const row = this.file.rows.find((r) => r.id === id);
    if (!row || row.state !== 'read') return false;
    row.out = out;
    this.store();
    return true;
  }

  /** A file brought in: a new waiting row, or why not. */
  add(name: string, title: string, bytes: Uint8Array): Added {
    const clean = safe(name);
    const kind = sheetKind(clean);
    if (!kind) return { ok: false, code: 'kind', reason: `${clean} is not a photo, a PDF or a MusicXML file` };
    if (bytes.length === 0) return { ok: false, code: 'empty', reason: `${clean} is empty` };
    if (bytes.length > MAX_FILE) return { ok: false, code: 'large', reason: `${clean} is larger than 60 MB` };
    if (this.file.rows.length >= MAX_ROWS) return { ok: false, code: 'full', reason: 'the queue is full: save or throw away read rows first' };
    let next = this.file.next;
    while (this.io.exists(join(this.io.inDir, `q-${next}`)) || this.io.exists(join(this.io.outDir, `q-${next}`))) next++;
    const id = `q-${next}`;
    const path = join(this.io.inDir, id, clean);
    this.io.writeFile(path, bytes);
    const row: QueueRow = { id, name: clean, path, title: title.trim().slice(0, 200) || titleOf(clean), kind, state: 'waiting' };
    this.file = { ...this.file, next: next + 1, rows: [...this.file.rows, row] };
    this.store();
    return { ok: true, row };
  }

  /** Throws a row away (not while it is being read); its files stay until the folder is cleared. */
  remove(id: string): boolean {
    const row = this.file.rows.find((r) => r.id === id);
    if (!row || row.state === 'reading') return false;
    this.file = { ...this.file, rows: this.file.rows.filter((r) => r !== row) };
    this.store();
    return true;
  }

  /** A row that was not read goes back in line. */
  retry(id: string): boolean {
    const row = this.file.rows.find((r) => r.id === id);
    if (!row || row.state !== 'failed') return false;
    delete row.reason;
    delete row.code;
    row.state = 'waiting';
    this.store();
    return true;
  }

  /** Reads the waiting rows one at a time while Audiveris is free; resolves when none is left or Audiveris is busy. */
  async pump(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      for (;;) {
        // the first in line that can be read now: a MusicXML file needs no Audiveris
        const row = this.file.rows.find((r) => r.state === 'waiting' && this.io.free(r.kind));
        if (!row) return;
        row.state = 'reading';
        this.store();
        let result: SheetResult | { ok: false; code: 'several'; reason: string };
        try {
          result = await this.io.read(this.fileOf(row), row.title, join(this.io.outDir, row.id));
        } catch (e) {
          result = { ok: false, code: 'unread', reason: e instanceof Error ? e.message : String(e) };
        }
        // thrown away while it was read: nothing to keep
        if (!this.file.rows.includes(row)) continue;
        // AX-3 provisional (ft_Y_04.AC37): a sheet of several numbers is cut into a song in the piece maker, not in the queue
        if (result.ok && 'several' in result) result = { ok: false, code: 'several', reason: 'several numbers on one sheet (or a change of meter or key): open it in the piece maker\'s photo import, which cuts it into the parts of a song' };
        if (result.ok) {
          const { id, piece, problems } = result.imported;
          row.state = 'read';
          row.read = {
            id, file: result.saved, title: piece.title, bars: piece.bars, beats: piece.beats, ...(piece.unit !== undefined ? { unit: piece.unit } : {}), fifths: piece.fifths, mode: piece.mode, hands: piece.hands,
            problemBars: problemBars(piece.bars, problems), readiness: readiness(piece.bars, problems), stavesUneven: result.stavesUneven === true,
          };
        } else {
          row.state = 'failed';
          row.reason = result.reason.slice(0, 2000);
          row.code = result.code;
        }
        this.store();
      }
    } finally {
      this.running = false;
    }
  }

  private store(): void {
    this.io.save(`${JSON.stringify(this.file, null, 2)}\n`);
  }
}
