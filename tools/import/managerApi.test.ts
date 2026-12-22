import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it } from 'vitest';
import { MANAGER_API, managerHandler, type ManagerServer } from './managerApi';
import { SheetQueue } from './queue';

interface Answer { status: number; body: unknown; type: string }

/** One call to the handler with a pretend request: from `address`, with these headers and body. */
function call(server: ManagerServer, method: string, path: string, opts: { address?: string; headers?: Record<string, string>; body?: Uint8Array } = {}): Promise<Answer | 'next'> {
  return new Promise((resolve) => {
    const req = Object.assign(new EventEmitter(), {
      method, url: path, headers: { host: '127.0.0.1:5173', ...opts.headers }, socket: { remoteAddress: opts.address ?? '127.0.0.1' },
    }) as unknown as IncomingMessage;
    const headers: Record<string, string> = {};
    const res = {
      statusCode: 0,
      setHeader: (k: string, v: string) => void (headers[k.toLowerCase()] = v),
      end(this: { statusCode: number }, data: string | Buffer) {
        const type = headers['content-type'] ?? '';
        resolve({ status: this.statusCode, type, body: type === 'application/json' ? JSON.parse(String(data)) : data });
      },
    } as unknown as ServerResponse;
    managerHandler(server)(req, res, () => resolve('next'));
    setImmediate(() => {
      if (opts.body) req.emit('data', Buffer.from(opts.body));
      req.emit('end');
    });
  });
}

/** Paths written with forward slashes on every system, so the test reads the same on Windows. */
const slash = (path: string) => path.replaceAll('\\', '/');

function laptop() {
  const files = new Map<string, Uint8Array>();
  let pumped = 0;
  const queue = new SheetQueue({
    load: () => null, save: () => undefined, setAside: () => undefined, exists: () => false, writeFile: (p, b) => void files.set(slash(p), b),
    read: () => Promise.resolve({ ok: false, code: 'unread', reason: 'not here' }), free: () => false, inDir: 'in', outDir: 'out',
  });
  const server: ManagerServer = {
    queue, available: () => ({ ok: true }), readFile: (p) => (files.has(slash(p)) ? Buffer.from(files.get(slash(p))!) : null), pump: () => {
      pumped++;
    },
  };
  return { server, pumped: () => pumped };
}

const rows = `${MANAGER_API}/rows`;

describe('the manager\'s calls (ft_Y_19)', () => {
  it('ft_Y_19.AC1 answers only the laptop itself; a change only from the game\'s own pages', async () => {
    const { server } = laptop();
    expect(await call(server, 'GET', rows, { address: '192.168.1.20' })).toMatchObject({ status: 403 });
    expect(await call(server, 'POST', `${rows}?name=a.jpg`, { address: '::ffff:192.168.1.20', body: new Uint8Array([1]) })).toMatchObject({ status: 403 });
    expect(await call(server, 'POST', `${rows}?name=a.jpg`, { headers: { origin: 'http://evil.example' }, body: new Uint8Array([1]) })).toMatchObject({ status: 403 });
    expect(await call(server, 'POST', `${rows}?name=a.jpg`, { headers: { 'sec-fetch-site': 'cross-site' }, body: new Uint8Array([1]) })).toMatchObject({ status: 403 });
    // a page of another site that renamed itself to the laptop (DNS rebinding) is from the laptop, but not by its own name
    expect(await call(server, 'POST', `${rows}?name=a.jpg`, { headers: { host: 'evil.example:5173', origin: 'http://evil.example:5173' }, body: new Uint8Array([1]) })).toMatchObject({ status: 403 });
    expect(await call(server, 'POST', `${rows}?name=a.jpg`, { headers: { 'content-length': String(61 * 1024 * 1024) } })).toMatchObject({ status: 413 });
    expect(server.queue.rows()).toHaveLength(0);
    expect(await call(server, 'GET', `${rows}`, { headers: { host: 'localhost:5180' } })).toMatchObject({ status: 200 });
    expect(await call(server, 'GET', '/index.html', { address: '192.168.1.20' })).toBe('next');
  });

  it('ft_Y_19.AC2 a file brought in becomes a row and starts the reading; it can be thrown away', async () => {
    const { server, pumped } = laptop();
    const added = await call(server, 'POST', `${rows}?name=page%201.jpg&title=Polka`, { headers: { origin: 'http://127.0.0.1:5173' }, body: new Uint8Array([1, 2]) });
    expect(added).toMatchObject({ status: 200, body: { ok: true, row: { id: 'q-1', name: 'page-1.jpg', title: 'Polka', state: 'waiting' } } });
    expect(pumped()).toBe(1);
    expect(await call(server, 'GET', rows)).toMatchObject({ status: 200, body: { rows: [{ id: 'q-1' }], audiveris: { ok: true } } });
    expect(await call(server, 'GET', `${rows}/q-1/picture`)).toMatchObject({ status: 200, type: 'image/jpeg' });
    expect(await call(server, 'GET', `${rows}/q-9/picture`)).toMatchObject({ status: 404 });
    expect(await call(server, 'POST', `${rows}/q-1/retry`)).toMatchObject({ body: { ok: false } });
    expect(await call(server, 'POST', `${rows}/q-1/remove`)).toMatchObject({ body: { ok: true } });
    expect(server.queue.rows()).toHaveLength(0);
  });

  it('ft_Y_19.AC4 ft_Y_19.AC5 gives a read row\'s piece and records the own piece it became', async () => {
    const files = new Map<string, Uint8Array>();
    const queue = new SheetQueue({
      load: () => null, save: () => undefined, setAside: () => undefined, exists: () => false, writeFile: (p, b) => void files.set(slash(p), b),
      read: async (_p, title) => {
        files.set('out/q-1/own-polka.pianor-piece.json', new TextEncoder().encode('{"piece":"polka"}'));
        const piece = { title, bars: 4, beats: 4, fifths: 0, mode: 'major', hands: 'both' };
        return { ok: true, imported: { id: 'own-polka', piece, problems: [] }, saved: 'out/q-1/own-polka.pianor-piece.json', lines: [] } as never;
      },
      free: () => true, inDir: 'in', outDir: 'out',
    });
    const server: ManagerServer = { queue, available: () => ({ ok: true }), readFile: (p) => (files.has(slash(p)) ? Buffer.from(files.get(slash(p))!) : null), pump: () => undefined };
    expect(await call(server, 'GET', `${rows}/q-1/piece`)).toMatchObject({ status: 404 });
    queue.add('polka.mxl', 'Polka', new Uint8Array([1]));
    await queue.pump();
    const piece = await call(server, 'GET', `${rows}/q-1/piece`);
    expect(piece).toMatchObject({ status: 200 });
    expect(String((piece as Answer).body)).toBe('{"piece":"polka"}');
    expect(await call(server, 'POST', `${rows}/q-1/out?own=../x`)).toMatchObject({ body: { ok: false } });
    expect(await call(server, 'POST', `${rows}/q-1/out?own=own-polka`)).toMatchObject({ body: { ok: true } });
    expect(queue.rows()[0]?.out).toEqual({ kind: 'own', id: 'own-polka' });
  });

  it('refuses a file that is not a sheet and a request it does not know', async () => {
    const { server, pumped } = laptop();
    expect(await call(server, 'POST', `${rows}?name=notes.txt`, { body: new Uint8Array([1]) })).toMatchObject({ body: { ok: false } });
    expect(pumped()).toBe(0);
    expect(await call(server, 'DELETE', `${rows}/q-1`)).toMatchObject({ status: 404 });
    expect(await call(server, 'POST', `${rows}/q-1/burn`)).toMatchObject({ status: 404 });
  });
});
