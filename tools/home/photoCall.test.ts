import { mkdtempSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encode as encodeJpeg } from 'jpeg-js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { encKey, open, seal } from '../../src/io/home/seal';
import { macKey, newNonce, requestBase, sign } from '../../src/io/home/sign';
import { MAX_PHOTOS_WAITING } from './photoCheck';
import { HomeServer, type PhotoInbox } from './server';

/**
 * A sheet photo from the paired phone (ft_Y_18 step 2, SEC-14) on the Node server of `start:local`: signed and sealed as
 * every call (SEC-07, SEC-08), checked by its own bytes, and handed to the manager's queue. The Windows release takes no
 * photos yet (ft_Y_18 step 6), so this is not in the two-server protocol test.
 */

interface Reply { status: number; body: string }

function call(port: number, method: string, path: string, headers: Record<string, string> = {}, body?: string): Promise<Reply> {
  return new Promise((resolve) => {
    const req = request({ agent: false, host: '127.0.0.1', port, method, path, headers: { Host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => (text += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: text }));
    });
    req.on('error', () => resolve({ status: 0, body: '' }));
    req.end(body);
  });
}

async function freePort(): Promise<number> {
  const server = createNetServer();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const port = (server.address() as { port: number }).port;
  await new Promise<void>((r) => server.close(() => r()));
  return port;
}

const jpeg = (width: number, height: number) => Buffer.from(encodeJpeg({ data: Buffer.alloc(width * height * 4, 180), width, height }, 80).data);

describe('a sheet photo sent from the phone (ft_Y_18.AC3, ft_Y_18.AC4, SEC-14)', () => {
  const taken: { name: string; title: string; bytes: number }[] = [];
  let waiting = 0;
  const inbox: PhotoInbox = {
    add: (name, title, bytes) => {
      taken.push({ name, title, bytes: bytes.length });
      waiting += 1;
      return true;
    },
    waiting: () => waiting,
  };
  let home: HomeServer;
  let game: Server;
  let homePort = 0;
  let gamePort = 0;
  let key = '';

  /** A call from the paired phone: sealed and signed; the answer opened. */
  function signed(path: string, value: unknown, preKey = key): { headers: Record<string, string>; body: string } {
    const body = seal(encKey(macKey(key)), JSON.stringify(value));
    const time = Date.now();
    const nonce = newNonce();
    const headers = {
      'X-Pianor-Time': String(time),
      'X-Pianor-Nonce': nonce,
      'X-Pianor-Sig': sign(macKey(key), requestBase('POST', path, time, nonce, body)),
      'X-Pianor-Pre': sign(macKey(preKey), requestBase('POST', path, time, nonce, '')),
    };
    return { headers, body };
  }

  async function phone(path: string, value: unknown, preKey = key): Promise<{ status: number; answer: unknown }> {
    const sealKey = encKey(macKey(key));
    const { headers, body } = signed(path, value, preKey);
    const got = await call(homePort, 'POST', path, headers, body);
    const text = got.body === '' ? '' : open(sealKey, got.body);
    return { status: got.status, answer: text ? (JSON.parse(text) as unknown) : null };
  }

  beforeAll(async () => {
    gamePort = await freePort();
    homePort = await freePort();
    const dir = mkdtempSync(join(tmpdir(), 'pianor-photo-'));
    home = new HomeServer({ dataFile: join(dir, 'home.json'), pageDir: dir, localPort: gamePort, homePort, listenHost: '127.0.0.1', photos: inbox });
    game = createServer((req, res) => void home.local(req, res, () => res.end()));
    await new Promise<void>((r) => game.listen(gamePort, '127.0.0.1', () => r()));
    await home.start();
    const local = (path: string, body: string) => call(gamePort, 'POST', path, { 'X-Pianor-Home': '1', Host: `127.0.0.1:${gamePort}` }, body);
    key = String((JSON.parse((await local('/home-api/pair', '{"owner":"p1","name":"Ema"}')).body) as { key: string }).key);
    await local('/home-api/helper', '{"on":true}');
  });
  afterAll(async () => {
    await home.close();
    game.closeAllConnections();
    await new Promise<void>((r) => game.close(() => r()));
  });

  // each test starts with an empty queue, whatever the one before it sent
  beforeEach(() => {
    waiting = 0;
    taken.length = 0;
  });

  it('ft_Y_18.AC4 a JPEG goes into the queue under a name the server makes, with the title typed', async () => {
    const got = await phone('/api/photo', { title: 'Polka', data: jpeg(40, 30).toString('base64') });
    expect(got).toEqual({ status: 200, answer: { ok: true, waiting: 1 } });
    expect(taken.at(-1)).toMatchObject({ name: 'phone-photo.jpg', title: 'Polka' });
  });

  it('ft_Y_18.AC3 a text file, a PNG claiming too many pixels or a photo past 20 waiting gets no place', async () => {
    const before = taken.length;
    expect((await phone('/api/photo', { title: '', data: Buffer.from('not a photo').toString('base64') })).answer).toEqual({ ok: false, why: 'kind' });
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 1, 0x86, 0xa0, 0, 1, 0x86, 0xa0, 8, 0, 0, 0, 0]);
    expect((await phone('/api/photo', { title: '', data: png.toString('base64') })).answer).toEqual({ ok: false, why: 'pixels' });
    expect((await phone('/api/photo', { title: '', name: '../../x.jpg', data: jpeg(4, 4).toString('base64') })).answer).toEqual({ ok: false, why: 'kind' });
    waiting = MAX_PHOTOS_WAITING;
    expect((await phone('/api/photo', { title: '', data: jpeg(4, 4).toString('base64') })).answer).toEqual({ ok: false, why: 'full' });
    expect(taken.length).toBe(before);
  });

  const refusedCount = async () => (JSON.parse((await call(gamePort, 'POST', '/home-api/look', { 'X-Pianor-Home': '1', Host: `127.0.0.1:${gamePort}` }, '')).body) as { refused: number }).refused;

  it('SEC-14 a body past the book\'s limit is read only when the call is already signed with the key', async () => {
    // 1.2 MB of photo, about 2.1 MB once in base64 and sealed: past the book's 1.5 MB
    const big = { title: 'Big', data: Buffer.concat([jpeg(40, 30), Buffer.alloc(1_200_000)]).toString('base64') };
    expect((await phone('/api/photo', big)).answer).toEqual({ ok: true, waiting: 1 });
    await refusedCount(); // the refusals of other tests are looked at: the next look counts from here
    expect((await phone('/api/photo', big, 'a key this phone never had')).status).toBe(413);
    expect(await refusedCount()).toBe(1);
  });

  it('SEC-14 shaped but wrongly signed headers declaring 20 MB, and a signed call declaring more than a photo, get 413 unread', async () => {
    const wrong = signed('/api/photo', { title: '', data: '' }, 'a key this phone never had');
    expect((await call(homePort, 'POST', '/api/photo', { ...wrong.headers, 'Content-Length': String(20 * 1024 * 1024) }, 'x')).status).toBe(413);
    const right = signed('/api/photo', { title: '', data: '' });
    expect((await call(homePort, 'POST', '/api/photo', { ...right.headers, 'Content-Length': String(30 * 1024 * 1024) }, 'x')).status).toBe(413);
  });

  it('SEC-14 one photo arrives at a time: a second while the first is coming gets 409', async () => {
    const first = signed('/api/photo', { title: 'Slow', data: jpeg(8, 8).toString('base64') });
    let firstDone = (): void => undefined;
    const firstTaken = new Promise<void>((done) => (firstDone = done));
    const second = new Promise<number>((resolve) => {
      const req = request({ agent: false, host: '127.0.0.1', port: homePort, method: 'POST', path: '/api/photo', headers: { Host: `127.0.0.1:${homePort}`, ...first.headers, 'Content-Length': String(first.body.length) } }, (res) => res.resume().on('end', firstDone));
      req.on('error', () => undefined);
      req.write(first.body.slice(0, 10));
      setTimeout(() => {
        void phone('/api/photo', { title: 'Second', data: jpeg(8, 8).toString('base64') }).then((got) => {
          req.end(first.body.slice(10));
          resolve(got.status);
        });
      }, 100);
    });
    expect(await second).toBe(409);
    // the first is in before the next test sends its own
    await firstTaken;
  });

  it('SEC-07 a photo without the key\'s signature is refused before its body is read', async () => {
    expect((await call(homePort, 'POST', '/api/photo', {}, 'x'.repeat(1000))).status).toBe(401);
  });
});
