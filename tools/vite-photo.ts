/**
 * The piece maker's photo import (ft_Y_04 slice 4): the game's own server on the computer it runs on (the dev server and the
 * `start:local` preview server, both Vite) takes a photo the piece maker sends, cleans it, runs Audiveris (installed
 * separately, AGPL-3.0, never bundled) and answers with the own piece file and its report, as `npm run piece:photo`
 * does. It also serves the cleaned picture and its bar map, which the piece maker lays behind the staff. Everything stays
 * under the gitignored `private/photo/`. The release zip has no such server: there the piece maker offers no photo import.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import { readMusicXmlFile } from './analysis/scoreFile.ts';
import { audiverisFound, readBook, recognise } from './import/audiveris.ts';
import { BOOK_PATH, BookServer, type Answer, type BookIo, type PartAsk } from './import/bookServer.ts';
import { decodeJpegGray, decodePngGray, encodePngGray } from './import/clean.ts';
import { managerHandler, type ManagerServer } from './import/managerApi.ts';
import { PHOTO_IN, PHOTO_MAP, PHOTO_OUT, readSheet, sheetKind, titleOf, type PhotoMap, type SheetResult } from './import/photo.ts';
import { SheetQueue } from './import/queue.ts';
import type { PhotoInbox } from './home/server.ts';

/** Where the home port hands a phone's sheet photo (ft_Y_18 step 2): the manager's queue, once the server has made it. */
export interface PhoneInbox { target: PhotoInbox | null }

/** The file name the home port gives a phone's photo: the queue counts these as the phone's. */
export const PHONE_PHOTO = 'phone-photo';

/** Audiveris reads one thing at a time: a photo of the piece maker, or a row of the manager's queue (ft_Y_19). */
export interface AudiverisLock { held: boolean }

/** Where the piece maker asks. */
export const PHOTO_API = '/__pianor/photo';
/** A phone photo is a few megabytes; anything far bigger is not a photo of a sheet. */
const MAX_BYTES = 60 * 1024 * 1024;
/** The manager's queue file (ft_Y_19), beside the photos. */
export const QUEUE_FILE = join('private', 'photo', 'queue.json');

export interface PhotoServer {
  inDir: string;
  outDir: string;
  /** Audiveris is there, or why not. */
  available(): { ok: true } | { ok: false; reason: string };
  /** Reads one sheet (`readSheet` with the real Audiveris). */
  read(path: string, title: string, outDir: string): Promise<SheetResult>;
  readFile(path: string): Buffer | null;
  writeFile(path: string, bytes: Uint8Array): void;
}

/** A file name that stays inside the folder: its last part, with anything but letters (õ, ä, ö, ü too), digits, dot, dash and underscore made a dash. */
export function safeName(name: string): string {
  const base = basename(name.replace(/\\/g, '/')).replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^\.+/, '');
  return base || 'photo.jpg';
}

/**
 * The folder of an own piece's photo: its id, or for an id the piece maker numbered on import (`own-x-2`), the id it came
 * as. With several folders the id itself is looked for in all of them before the id it came as, so a second sheet of the
 * same title (`own-x-2` read as such) never takes the first one's photo.
 */
export function photoDirOf(outDirs: string | readonly string[], id: string, exists: (path: string) => boolean): string | null {
  if (!/^own-[a-z0-9-]+$/.test(id)) return null;
  for (const candidate of [id, id.replace(/-\d+$/, '')]) {
    for (const outDir of typeof outDirs === 'string' ? [outDirs] : outDirs) {
      const dir = join(outDir, candidate);
      if (exists(join(dir, PHOTO_MAP))) return dir;
    }
  }
  return null;
}

function send(res: ServerResponse, status: number, body: unknown, type = 'application/json'): void {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'no-store');
  res.end(type === 'application/json' ? JSON.stringify(body) : (body as Buffer));
}

/** A call that failed in a way nobody planned: answered 500 if nothing was sent yet; never an unhandled rejection (that ends the server). */
function failed(res: ServerResponse): void {
  if (res.headersSent) res.destroy();
  else send(res, 500, { ok: false, reason: 'the server could not do that' });
}

function bodyOf(req: IncomingMessage): Promise<Buffer | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_BYTES) chunks.push(chunk);
    });
    req.on('end', () => resolve(size > MAX_BYTES ? null : Buffer.concat(chunks)));
    req.on('error', () => resolve(null));
  });
}

/** A bar map file read, or null when there is none or it is damaged. */
function mapIn(bytes: Buffer | null): PhotoMap | null {
  if (!bytes) return null;
  try {
    const map = JSON.parse(bytes.toString('utf8')) as Partial<PhotoMap>;
    return typeof map.image === 'string' && map.layout ? (map as PhotoMap) : null;
  } catch {
    return null;
  }
}

/**
 * A photo may come only from the game's own page: a request from a page of another site carries its own `Origin`. The
 * server runs on the player's machine (d068), possibly on a local network, and a web page open in the same browser could
 * otherwise send it work.
 */
export function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

/** A JSON body, or undefined when it is not JSON. */
function jsonOf(bytes: Buffer | null): unknown {
  try {
    return bytes ? JSON.parse(bytes.toString('utf8')) : undefined;
  } catch {
    return undefined;
  }
}

/** The book requests (ft_Y_04 slice 6, `bookServer.ts`): `rest` is the path after `/__pianor/photo/book`. */
async function bookRequest(book: BookServer, req: IncomingMessage, url: URL, rest: string, photoBusy: boolean): Promise<Answer> {
  const [, id = '', what = '', n = ''] = rest.split('/');
  if (req.method === 'GET' && what === 'status') return book.status(id);
  if (req.method !== 'POST') return { status: 404, body: { ok: false, reason: 'no such request' } };
  if (!sameOrigin(req)) return { status: 403, body: { ok: false, reason: 'only the game itself may send a book' } };
  if (id === '') {
    const bytes = await bodyOf(req);
    if (!bytes || bytes.length === 0) return { status: 200, body: { ok: false, reason: 'the PDF did not arrive' } };
    return book.create(url.searchParams.get('title')?.trim() || titleOf(url.searchParams.get('name') ?? 'book.pdf'), bytes);
  }
  if (what === 'page') {
    const bytes = await bodyOf(req);
    return bytes ? book.page(id, Number(n), bytes) : { status: 200, body: { ok: false, reason: 'the page did not arrive' } };
  }
  if (what === 'read') return book.read(id, (url.searchParams.get('pages') ?? '').split(',').filter(Boolean).map(Number), photoBusy);
  if (what === 'stop') return book.stop(id);
  if (what === 'parts') {
    const asks = jsonOf(await bodyOf(req));
    if (!Array.isArray(asks)) return { status: 200, body: { ok: false, reason: 'the parts did not arrive' } };
    return book.parts(id, asks as PartAsk[]);
  }
  return { status: 404, body: { ok: false, reason: 'no such request' } };
}

/** POST a photo: read it into a piece, or into a book of parts when it holds several numbers (ft_Y_04.AC37). */
async function photoPost(server: PhotoServer, book: BookServer, lock: AudiverisLock, req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const name = safeName(url.searchParams.get('name') ?? '');
  if (sheetKind(name) !== 'image') return send(res, 200, { ok: false, reason: `${name} is not a photo or scan` });
  if (!sameOrigin(req)) return send(res, 403, { ok: false, reason: 'only the game itself may send a photo' });
  if (lock.held || book.busy()) return send(res, 200, { ok: false, reason: 'another photo is being read: wait for it' });
  const ready = server.available();
  if (!ready.ok) return send(res, 200, ready);
  // taken before the upload is read, so two photos sent at once never run two Audiveris in one folder
  lock.held = true;
  try {
    const bytes = await bodyOf(req);
    if (!bytes || bytes.length === 0) return send(res, 200, { ok: false, reason: 'the photo did not arrive' });
    const path = join(server.inDir, name);
    server.writeFile(path, bytes);
    const result = await server.read(path, url.searchParams.get('title')?.trim() || titleOf(name), server.outDir);
    if (!result.ok) return send(res, 200, result);
    // several numbers (ft_Y_04.AC37): kept as a book already read, which the piece maker's book check cuts into parts
    if ('several' in result) {
      const adopted = book.adopt(url.searchParams.get('title')?.trim() || titleOf(name), result.several);
      return send(res, 200, adopted.ok ? { ok: true, book: adopted.book } : adopted);
    }
    const { id, file, problems, piece } = result.imported;
    return send(res, 200, { ok: true, id, file, lines: result.lines, problems, hands: piece.hands, ...(result.stavesUneven ? { stavesUneven: true } : {}) });
  } catch (e) {
    return send(res, 200, { ok: false, reason: e instanceof Error ? e.message : String(e) });
  } finally {
    lock.held = false;
  }
}

/** The server's answers: whether it can read photos, a photo read into a piece, a piece's cleaned picture and bar map, and books. */
export function photoHandler(
  server: PhotoServer, book: BookServer = new BookServer(nodeBookIo(server)), lock: AudiverisLock = { held: false },
  /** More folders a piece's photo may be in: the manager's queue keeps each row's reading in a folder of its own (ft_Y_19). */
  moreDirs: () => readonly string[] = () => [],
): (req: IncomingMessage, res: ServerResponse, next: () => void) => void {
  return (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== PHOTO_API && !url.pathname.startsWith(`${PHOTO_API}/`)) return next();
    const bookAt = `${PHOTO_API}${BOOK_PATH}`;
    // GET .../book/<book>/page/<n>: a page's picture, for a book the piece maker did not send itself (ft_Y_04.AC37)
    const pageAsk = url.pathname.startsWith(`${bookAt}/`) ? /^\/([a-z0-9-]+)\/page\/(\d+)$/.exec(url.pathname.slice(bookAt.length)) : null;
    if (req.method === 'GET' && pageAsk) {
      const file = book.pageFile(pageAsk[1]!, Number(pageAsk[2]));
      const bytes = file ? server.readFile(file) : null;
      if (!bytes) return send(res, 404, { ok: false, reason: 'no such page' });
      return send(res, 200, bytes, /\.png$/i.test(file!) ? 'image/png' : 'image/jpeg');
    }
    if (url.pathname === bookAt || url.pathname.startsWith(`${bookAt}/`)) {
      void bookRequest(book, req, url, url.pathname.slice(bookAt.length), lock.held).then((answer) => send(res, answer.status, answer.body)).catch(() => failed(res));
      return;
    }
    void (async () => {
      if (url.pathname === PHOTO_API && req.method === 'GET') return send(res, 200, server.available());
      if (url.pathname === PHOTO_API && req.method === 'POST') return photoPost(server, book, lock, req, res, url);
      // GET /__pianor/photo/<id>/map and /__pianor/photo/<id>/image
      const [, id = '', what = ''] = url.pathname.slice(PHOTO_API.length).split('/');
      const found = (p: string) => server.readFile(p) !== null;
      const dir = photoDirOf([server.outDir, ...moreDirs()], id, found);
      const map = dir ? mapIn(server.readFile(join(dir, PHOTO_MAP))) : null;
      if (req.method !== 'GET') return send(res, 404, { ok: false, reason: 'no such request' });
      // most pieces have no photo: the map says so plainly, so the browser logs no failed request for every piece opened
      if (!dir || !map) return send(res, what === 'map' ? 200 : 404, { ok: false, reason: 'no photo for this piece' });
      if (what === 'map') return send(res, 200, map);
      const image = what === 'image' ? server.readFile(join(dir, safeName(map.image))) : null;
      if (!image) return send(res, 404, { ok: false, reason: 'no such file' });
      return send(res, 200, image, 'image/png');
    })().catch(() => failed(res));
  };
}

/** The real server: files under `private/photo/`, Audiveris from `audiveris.ts`. */
export function nodePhotoServer(inDir = PHOTO_IN, outDir = PHOTO_OUT): PhotoServer {
  return {
    inDir,
    outDir,
    available: () => {
      const found = audiverisFound();
      return found.ok ? { ok: true } : found;
    },
    read: (path, title, out) =>
      readSheet(
        {
          recognise: (image, dir) => recognise(image, dir, (line) => console.log(`[photo] ${line}`), () => undefined),
          readScore: readMusicXmlFile,
          write: (file, text) => {
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, text);
          },
        },
        path,
        title,
        out,
      ),
    readFile: (path) => (existsSync(path) ? readFileSync(path) : null),
    writeFile: (path, bytes) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes);
    },
  };
}

/** The real book io: files under `private/photo/`, Audiveris from `audiveris.ts`, pictures through jpeg-js and fast-png. */
export function nodeBookIo(server: PhotoServer): BookIo {
  return {
    inDir: server.inDir,
    outDir: server.outDir,
    available: () => server.available(),
    writeFile: (path, bytes) => server.writeFile(path, bytes),
    read: (pdf, sheets, out, line) => readBook(pdf, sheets, out, (text) => {
      console.log(`[book] ${text}`);
      line(text);
    }),
    readScore: readMusicXmlFile,
    decode: (path) => {
      const bytes = server.readFile(path);
      if (!bytes) return null;
      try {
        return path.toLowerCase().endsWith('.png') ? decodePngGray(bytes) : decodeJpegGray(bytes);
      } catch {
        return null;
      }
    },
    encodePng: encodePngGray,
    now: () => Date.now(),
  };
}

/** The manager's queue (ft_Y_19) on the real files, reading while neither the piece maker's photo nor a book is read. */
export function nodeManager(server: PhotoServer, book: BookServer, lock: AudiverisLock, file = QUEUE_FILE): ManagerServer {
  const queue = new SheetQueue({
    load: () => (existsSync(file) ? readFileSync(file, 'utf8') : null),
    save: (text) => server.writeFile(file, new TextEncoder().encode(text)),
    setAside: (text) => server.writeFile(`${file}.broken-${Date.now()}`, new TextEncoder().encode(text)),
    exists: (path) => existsSync(path),
    writeFile: (path, bytes) => server.writeFile(path, bytes),
    read: async (path, title, out) => {
      lock.held = true;
      try {
        return await server.read(path, title, out);
      } finally {
        lock.held = false;
      }
    },
    free: (kind) => !lock.held && !book.busy() && (kind === 'score' || server.available().ok),
    inDir: join(server.inDir, 'queue'),
    outDir: join(server.outDir, 'queue'),
  });
  return { queue, available: () => server.available(), readFile: (path) => server.readFile(path),
    // a disk that cannot be written must not take the dev server down: the rows wait for the next try
    pump: () => void queue.pump().catch(() => undefined) };
}

/** The photo import and the manager's queue on the dev server and the preview server (`start:local`). */
export function photoPlugin(server: PhotoServer = nodePhotoServer(), inbox: PhoneInbox = { target: null }): Plugin {
  const book = new BookServer(nodeBookIo(server));
  const lock: AudiverisLock = { held: false };
  let manager: ManagerServer | null = null;
  const queueOut = join(server.outDir, 'queue');
  const handler = photoHandler(server, book, lock, () => (manager?.queue.rows() ?? []).filter((r) => r.read).map((r) => join(queueOut, r.id)));
  // made when a server starts (not when the config is read), so a build never touches the queue file
  const start = (use: (h: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void) => {
    manager ??= nodeManager(server, book, lock);
    const ready = manager;
    inbox.target = {
      add: (name, title, bytes) => {
        const added = ready.queue.add(name, title || 'Phone photo', bytes);
        if (added.ok) ready.pump();
        return added.ok;
      },
      waiting: () => ready.queue.rows().filter((r) => (r.state === 'waiting' || r.state === 'reading') && r.name.startsWith(PHONE_PHOTO)).length,
    };
    use(handler);
    use(managerHandler(ready));
    // rows waiting since Pianor closed, or since Audiveris was busy with the piece maker, are read when it is free
    setInterval(() => ready.pump(), 3000).unref();
    ready.pump();
  };
  return {
    name: 'pianor-photo',
    configureServer(dev) {
      start((h) => dev.middlewares.use(h));
    },
    configurePreviewServer(preview) {
      start((h) => preview.middlewares.use(h));
    },
  };
}
