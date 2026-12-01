/**
 * The calls of the manager's page (ft_Y_19 step 1) on the game's own server (the dev server and `start:local`):
 * `GET /__pianor/manager/rows` lists the queue (and whether Audiveris is there), `POST /__pianor/manager/rows?name=&title=`
 * brings a file in, `POST .../rows/<id>/retry` puts a row that was not read back in line, `POST .../rows/<id>/remove`
 * throws one away, and `GET .../rows/<id>/picture` gives a photo's own picture for the row. A change comes only from the
 * game's own pages (no `Origin` of another site), and every call only from the laptop itself (ft_Y_19.AC1): the dev server
 * may be open to the home network for a tablet, but the queue is not. Nothing is served beyond the rows and their pictures.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname } from 'node:path';
import { MAX_FILE, type SheetQueue } from './queue.ts';

export const MANAGER_API = '/__pianor/manager';

export interface ManagerServer {
  queue: SheetQueue;
  available(): { ok: true } | { ok: false; reason: string };
  readFile(path: string): Buffer | null;
  /** Starts reading the waiting rows (one at a time) if nothing else is being read. */
  pump(): void;
}

const PICTURE_TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

function send(res: ServerResponse, status: number, body: unknown, type = 'application/json'): void {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(type === 'application/json' ? JSON.stringify(body) : (body as Buffer));
}

/** Calls from the laptop itself only: another device on the network gets nothing. */
export function fromLaptop(req: IncomingMessage): boolean {
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
}

/** A change may come only from the game's own pages: a page of another site carries its own `Origin`. */
export function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return req.headers['sec-fetch-site'] === undefined || req.headers['sec-fetch-site'] === 'same-origin';
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function bodyOf(req: IncomingMessage): Promise<Buffer | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_FILE) chunks.push(chunk);
    });
    req.on('end', () => resolve(size > MAX_FILE ? null : Buffer.concat(chunks)));
    req.on('error', () => resolve(null));
  });
}

export function managerHandler(server: ManagerServer): (req: IncomingMessage, res: ServerResponse, next: () => void) => void {
  return (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== `${MANAGER_API}/rows` && !url.pathname.startsWith(`${MANAGER_API}/rows/`)) return next();
    if (!fromLaptop(req)) return send(res, 403, { ok: false, reason: 'only on the laptop itself' });
    void (async () => {
      const [, id = '', what = ''] = url.pathname.slice(`${MANAGER_API}/rows`.length).split('/');
      if (req.method === 'GET' && id === '') return send(res, 200, { rows: server.queue.rows(), audiveris: server.available() });
      if (req.method === 'GET' && what === 'picture') {
        const row = server.queue.rows().find((r) => r.id === id);
        const type = row ? PICTURE_TYPES[extname(row.name).toLowerCase()] : undefined;
        const bytes = row && type ? server.readFile(row.path) : null;
        return bytes && type ? send(res, 200, bytes, type) : send(res, 404, { ok: false });
      }
      if (req.method !== 'POST') return send(res, 404, { ok: false, reason: 'no such request' });
      if (!sameOrigin(req)) return send(res, 403, { ok: false, reason: 'only the game itself may change the queue' });
      if (id === '') {
        const bytes = await bodyOf(req);
        if (bytes === null) return send(res, 413, { ok: false, reason: 'larger than 60 MB' });
        const added = server.queue.add(url.searchParams.get('name') ?? '', url.searchParams.get('title') ?? '', bytes);
        if (added.ok) server.pump();
        return send(res, 200, added);
      }
      if (what === 'retry') {
        const ok = server.queue.retry(id);
        if (ok) server.pump();
        return send(res, 200, { ok });
      }
      if (what === 'remove') return send(res, 200, { ok: server.queue.remove(id) });
      return send(res, 404, { ok: false, reason: 'no such request' });
    })().catch(() => send(res, 500, { ok: false }));
  };
}
