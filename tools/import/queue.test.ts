import { describe, expect, it } from 'vitest';
import { emptyPiece } from '../../src/core/editor/model';
import type { SheetResult } from './photo';
import { MAX_ROWS, SheetQueue, type QueueIo } from './queue';

/** Paths written with forward slashes on every system, so the test reads the same on Windows. */
const slash = (path: string | null) => path?.replaceAll('\\', '/') ?? null;

/** A pretend laptop: files and the queue file in memory, and a reading that answers as told. */
function fakeIo(answer: (path: string, title: string) => SheetResult | Promise<SheetResult> = (_p, title) => read(title, [])) {
  const state = { saved: null as string | null, asides: [] as string[], files: new Map<string, Uint8Array>(), reads: [] as string[], free: true, audiveris: true };
  const io: QueueIo = {
    load: () => state.saved,
    save: (text) => {
      state.saved = text;
    },
    setAside: (text) => void state.asides.push(text),
    exists: (path) => [...state.files.keys()].some((f) => f.startsWith(`${slash(path)}/`)),
    writeFile: (path, bytes) => state.files.set(slash(path)!, bytes),
    read: async (path, title) => {
      state.reads.push(slash(path)!);
      return answer(path, title);
    },
    free: (kind) => state.free && (kind === 'score' || state.audiveris),
    inDir: 'in',
    outDir: 'out',
  };
  return { io, state };
}

function read(title: string, problemBars: number[]): SheetResult {
  const piece = { ...emptyPiece({ title, hands: 'both', beats: 3, bars: 8 }), fifths: 1 };
  const problems = problemBars.map((bar) => ({ bar, beat: 1, hand: 'RH' as const, what: 'a note not taken' }));
  return { ok: true, imported: { id: 'own-x', piece, file: '', fileName: 'own-x.pianor-piece.json', problems, warnings: [] }, lines: [], saved: 'out/own-x.pianor-piece.json' };
}

const bytes = new Uint8Array([1, 2, 3]);

describe('the manager\'s queue (ft_Y_19)', () => {
  it('ft_Y_19.AC2 files chosen at once each become a row, read one at a time in the order they came', async () => {
    let open = 0;
    let most = 0;
    const { io, state } = fakeIo(async (_p, title) => {
      open++;
      most = Math.max(most, open);
      await Promise.resolve();
      open--;
      return read(title, title === 'Two' ? [2, 2, 5] : []);
    });
    const queue = new SheetQueue(io);
    expect(queue.add('one.jpg', 'One', bytes).ok).toBe(true);
    expect(queue.add('../two.mxl', 'Two', bytes).ok).toBe(true);
    expect(queue.rows().map((r) => [r.id, r.name, r.kind, r.state])).toEqual([['q-1', 'one.jpg', 'image', 'waiting'], ['q-2', 'two.mxl', 'score', 'waiting']]);
    expect([...state.files.keys()]).toEqual(['in/q-1/one.jpg', 'in/q-2/two.mxl']);
    await Promise.all([queue.pump(), queue.pump()]);
    expect(most).toBe(1);
    expect(state.reads).toEqual(['in/q-1/one.jpg', 'in/q-2/two.mxl']);
    // AC3: the readiness of each, from its problems
    expect(queue.rows().map((r) => [r.state, r.read?.readiness, r.read?.problemBars])).toEqual([['read', 1, []], ['read', 0.75, [2, 5]]]);
    expect(queue.rows()[1]?.read).toMatchObject({ bars: 8, beats: 3, fifths: 1, mode: 'major', hands: 'both' });
  });

  it('ft_Y_19.AC6 the queue survives closing Pianor; a row being read then is read again', async () => {
    const { io, state } = fakeIo(() => new Promise<SheetResult>(() => undefined));
    const queue = new SheetQueue(io);
    queue.add('one.jpg', '', bytes);
    void queue.pump();
    await Promise.resolve();
    expect(queue.rows()[0]?.state).toBe('reading');
    const again = new SheetQueue({ ...io, read: async (_p, title) => read(title, []) });
    expect(again.rows().map((r) => [r.title, r.state])).toEqual([['one', 'waiting']]);
    await again.pump();
    expect(again.rows()[0]?.state).toBe('read');
    expect(JSON.parse(state.saved!)).toMatchObject({ schemaVersion: 1, next: 2 });
  });

  it('a row not read says why and can go back in line; Audiveris busy elsewhere leaves the row waiting', async () => {
    let fail = true;
    const { io, state } = fakeIo((_p, title) => (fail ? { ok: false, code: 'unread', reason: 'Audiveris could not read it' } : read(title, [])));
    const queue = new SheetQueue(io);
    queue.add('one.png', '', bytes);
    await queue.pump();
    expect(queue.rows()[0]).toMatchObject({ state: 'failed', code: 'unread', reason: 'Audiveris could not read it' });
    fail = false;
    expect(queue.retry('q-1')).toBe(true);
    expect(queue.rows()[0]?.code).toBeUndefined();
    state.free = false;
    await queue.pump();
    expect(queue.rows()[0]?.state).toBe('waiting');
    state.free = true;
    await queue.pump();
    expect(queue.rows()[0]?.state).toBe('read');
  });

  it('refuses what is not a sheet, an empty file and a full queue; a row is thrown away', () => {
    const { io } = fakeIo();
    const queue = new SheetQueue(io);
    expect(queue.add('notes.txt', '', bytes)).toEqual({ ok: false, code: 'kind', reason: 'notes.txt is not a photo, a PDF or a MusicXML file' });
    expect(queue.add('a.jpg', '', new Uint8Array())).toMatchObject({ ok: false, code: 'empty' });
    for (let i = 0; i < MAX_ROWS; i++) queue.add(`p${i}.jpg`, '', bytes);
    expect(queue.add('more.jpg', '', bytes)).toMatchObject({ ok: false, code: 'full' });
    expect(queue.remove('q-1')).toBe(true);
    expect(queue.rows()).toHaveLength(MAX_ROWS - 1);
  });

  it('ft_Y_19.AC5 a read row knows its piece\'s file and records where the piece went', async () => {
    const { io, state } = fakeIo();
    const queue = new SheetQueue(io);
    queue.add('one.jpg', '', bytes);
    expect(queue.pieceFileOf(queue.rows()[0]!)).toBeNull();
    expect(queue.setOut('q-1', { kind: 'own', id: 'own-x' })).toBe(false);
    await queue.pump();
    expect(slash(queue.pieceFileOf(queue.rows()[0]!))).toBe('out/q-1/own-x.pianor-piece.json');
    expect(queue.setOut('q-1', { kind: 'own', id: 'own-x' })).toBe(true);
    expect(new SheetQueue(io).rows()[0]?.out).toEqual({ kind: 'own', id: 'own-x' });
    expect(state.saved).toContain('"out"');
  });

  it('a MusicXML file is read while photos wait for Audiveris to be installed', async () => {
    const { io, state } = fakeIo();
    state.audiveris = false;
    const queue = new SheetQueue(io);
    queue.add('photo.jpg', '', bytes);
    queue.add('score.musicxml', '', bytes);
    await queue.pump();
    expect(queue.rows().map((r) => r.state)).toEqual(['waiting', 'read']);
  });

  it('a broken queue file is an empty queue, kept aside; a new row never takes a folder left from before', () => {
    expect(SheetQueue.parse('not json').rows).toEqual([]);
    expect(SheetQueue.parse(JSON.stringify({ schemaVersion: 9, next: 1, rows: [] })).rows).toEqual([]);
    const { io, state } = fakeIo();
    state.saved = 'not json';
    state.files.set('in/q-1/old.jpg', bytes);
    const queue = new SheetQueue(io);
    expect(state.asides).toEqual(['not json']);
    expect(queue.add('new.jpg', '', bytes)).toMatchObject({ ok: true, row: { id: 'q-2' } });
    expect(state.files.get('in/q-1/old.jpg')).toBe(bytes);
  });

  it('a row\'s file is read from its own folder, whatever the queue file says', async () => {
    const { io, state } = fakeIo();
    const row = { id: 'q-1', name: 'a.jpg', path: '/etc/passwd.jpg', title: 'a', kind: 'image', state: 'waiting' };
    state.saved = JSON.stringify({ schemaVersion: 1, next: 2, rows: [row] });
    const queue = new SheetQueue(io);
    expect(slash(queue.fileOf(queue.rows()[0]!))).toBe('in/q-1/a.jpg');
    await queue.pump();
    expect(state.reads).toEqual(['in/q-1/a.jpg']);
  });
});
