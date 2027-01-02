import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freePorts } from '../../tests/helpers/freePorts';
import { emptyBook, sendList, setPlayers } from '../../src/core/errands/errands';
import { parseHomeFile } from '../../src/core/errands/homeFile';
import { encKey, open, seal } from '../../src/io/home/seal';
import { ANSWER_SIG_HEADER, answerBase, macKey, newNonce, requestBase, sign } from '../../src/io/home/sign';
import { logPath } from './securityLog';
import { HomeServer } from './server';

/**
 * One protocol, two servers (ft_Y_17 step 2): the Node helper of `npm run start:local` (`server.ts`) and the Windows launcher
 * (`tools/release/windows/pianor.ps1`, run by `pwsh` where it is installed: on the CI runner, not on every machine). Both get
 * the same calls and must give the same answers. A public address cannot be sent over a real socket, so the address rules
 * are unit tests (`rules.test.ts`, and the PowerShell functions below).
 */

const PS1 = 'tools/release/windows/pianor.ps1';
const hasPwsh = spawnSync('pwsh', ['-NoProfile', '-Command', 'exit 0']).status === 0;

interface Reply { status: number; body: string; headers?: Record<string, string | string[] | undefined> }

/** The headers of a call signed with the pairing key (SEC-07); the key itself is never sent. */
function signed(key: string, method: string, path: string, body = '', time = Date.now(), nonce = newNonce()): Record<string, string> {
  return { 'X-Pianor-Time': String(time), 'X-Pianor-Nonce': nonce, 'X-Pianor-Sig': sign(macKey(key), requestBase(method, path, time, nonce, body)) };
}

/**
 * A call from the paired phone: the body sealed under the key (SEC-08) and signed (SEC-07); `body` of the answer is the
 * opened text, `sealed` what travelled.
 */
async function phone(port: number, key: string, method: string, value?: string, path = '/api/book'): Promise<Reply & { sealed: string }> {
  const sealKey = encKey(macKey(key));
  const body = value === undefined ? '' : seal(sealKey, value);
  const got = await call(port, method, path, signed(key, method, path, body), body);
  return { ...got, sealed: got.body, body: got.body === '' ? '' : (open(sealKey, got.body) ?? '<not sealed>') };
}

/**
 * A plain HTTP call (fetch may not set Host) on a connection of its own (no keep-alive: a refused call never shares a
 * socket with the next one); a refused or dropped connection is status 0.
 */
function call(port: number, method: string, path: string, headers: Record<string, string> = {}, body?: string, host = '127.0.0.1'): Promise<Reply> {
  return new Promise((resolve) => {
    const req = request({ agent: false, host, port, method, path, headers: { Host: `${host}:${port}`, ...headers } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => (text += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: text, headers: res.headers }));
    });
    req.on('error', () => resolve({ status: 0, body: '' }));
    req.end(body);
  });
}

/** `gameHost`: the name the game's port answers to (the release's HttpListener listens on `localhost` only). */
interface Running { gamePort: number; gameHost: string; homePort: number; dataFile: string; stop: () => Promise<void>; said?: () => string; left?: () => Promise<boolean> }

/** A call on the game's port, by the name it answers to. */
const onGame = (s: Running, method: string, path: string, headers: Record<string, string> = {}, body?: string) => call(s.gamePort, method, path, headers, body, s.gameHost);

/** A game folder with the parent's page in `home/` and one game file the home port must never serve. */
function gameFolder(): { root: string; data: string } {
  const dir = mkdtempSync(join(tmpdir(), 'pianor-home-'));
  const root = join(dir, 'game');
  mkdirSync(join(root, 'home'), { recursive: true });
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'index.html'), '<title>Pianor</title>game');
  writeFileSync(join(root, 'assets', 'game.js'), 'game code');
  writeFileSync(join(root, 'home', 'index.html'), '<title>Home</title>parent page');
  return { root, data: join(dir, 'data') };
}

async function startNode(quit?: () => void): Promise<Running> {
  const { root, data } = gameFolder();
  const [gamePort, homePort] = (await freePorts(2)) as [number, number];
  const dataFile = join(data, 'home.json');
  const home = new HomeServer({ dataFile, pageDir: join(root, 'home'), localPort: gamePort, homePort, listenHost: '127.0.0.1', ...(quit ? { quit } : {}) });
  const game: Server = createServer((req, res) => void home.local(req, res, () => {
    res.statusCode = 404;
    res.end();
  }));
  await new Promise<void>((r) => game.listen(gamePort, '127.0.0.1', () => r()));
  await home.start();
  return {
    gamePort, gameHost: '127.0.0.1', homePort, dataFile,
    stop: async () => {
      await home.close();
      game.closeAllConnections();
      await new Promise<void>((r) => game.close(() => r()));
    },
  };
}

async function startPowerShell(): Promise<Running> {
  let gone = false;
  const { root, data } = gameFolder();
  const [gamePort, homePort] = (await freePorts(2)) as [number, number];
  const child: ChildProcess = spawn('pwsh', ['-NoProfile', '-NonInteractive', '-File', PS1, '-Root', root, '-DataDir', data, '-Port', String(gamePort), '-HomePort', String(homePort), '-NoBrowser'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  child.on('exit', () => (gone = true));
  child.stdout?.on('data', (c: Buffer) => (said += c.toString()));
  child.stderr?.on('data', (c: Buffer) => (said += c.toString()));
  let up = false;
  for (let i = 0; i < 100 && !up; i++) {
    up = (await call(gamePort, 'GET', '/index.html', {}, undefined, 'localhost')).status === 200;
    if (!up) await new Promise((r) => setTimeout(r, 200));
  }
  // a launcher that never answered says why
  if (!up) throw new Error(`pianor.ps1 did not start: ${said}`);
  return {
    gamePort, gameHost: 'localhost', homePort, dataFile: join(data, 'home.json'), said: () => said,
    // the launcher ends itself once the door's call is answered
    left: async () => {
      for (let i = 0; i < 30 && !gone; i++) await new Promise((r) => setTimeout(r, 100));
      return gone;
    },
    stop: async () => {
      child.kill();
      await new Promise((r) => setTimeout(r, 200));
    },
  };
}

const LOCAL = { 'X-Pianor-Home': '1' };
/** A pairing for a power user (SEC-09): the game sends the profile id and name of whose it is. */
const pairFor = (s: Running, owner = 'p1', name = 'Ema') => onGame(s, 'POST', '/home-api/pair', { ...LOCAL, 'Content-Type': 'application/json' }, JSON.stringify({ owner, name }));
const json = (r: Reply) => JSON.parse(r.body) as Record<string, unknown>;

function protocol(name: string, start: () => Promise<Running>, skip: boolean) {
  // one server and one paired phone from first to last, as in a home: the tests are its story, told in order
  describe.skipIf(skip)(`the home protocol: ${name}`, { shuffle: false }, () => {
    let s: Running;
    let key = '';
    beforeAll(async () => {
      s = await start();
    }, 30_000);
    afterAll(async () => {
      await s?.stop();
    });

    // Covers ft_Y_17.AC2.
    it('ft_Y_17.AC2 the home port is closed while the helper is off, and starts unpaired', async () => {
      expect((await call(s.homePort, 'GET', '/')).status).toBe(0);
      expect(json(await onGame(s, 'GET', '/home-api/status', LOCAL))).toMatchObject({ on: false, paired: false, phones: [], homePort: s.homePort });
    });

    // Covers ft_Y_17.AC9.
    it('ft_Y_17.AC9 the game\'s calls want the X-Pianor-Home header and the game\'s own Host', async () => {
      expect((await onGame(s, 'GET', '/home-api/status')).status).toBe(403);
      // refused with no data: by the server's own Host check, or before it by HttpListener's (no prefix names that host)
      const evil = await onGame(s, 'GET', '/home-api/status', { ...LOCAL, Host: `evil.example:${s.gamePort}` });
      expect([400, 403, 404]).toContain(evil.status);
      expect(evil.body).not.toContain('homePort');
      expect((await onGame(s, 'POST', '/home-api/helper', LOCAL, '{"on":"yes"}')).status).toBe(400);
    });

    // Covers ft_Y_17.AC9.
    it('ft_Y_17.AC9 a page of another origin gets nothing from the game\'s calls, even with the header', async () => {
      for (const extra of [{ Origin: 'http://localhost:9' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
        const r = await onGame(s, 'POST', '/home-api/pair', { ...LOCAL, ...extra });
        expect(r.status).toBe(403);
        expect(r.body).not.toContain('key');
      }
      expect((await onGame(s, 'GET', '/home-api/status', { ...LOCAL, Origin: `http://${s.gameHost}:${s.gamePort}` })).status).toBe(200);
    });

    // Covers ft_Y_17.AC1.
    it('ft_Y_17.AC1 a pairing code gives a 128-bit key; the helper turned on opens the home port with the parent\'s page', async () => {
      expect((await onGame(s, 'POST', '/home-api/pair', LOCAL)).status).toBe(400);
      key = String(json(await pairFor(s)).key);
      expect(key).toMatch(/^[0-9a-f]{32}$/);
      expect(json(await onGame(s, 'POST', '/home-api/helper', LOCAL, '{"on":true}'))).toMatchObject({ on: true, paired: true });
      const page = await call(s.homePort, 'GET', '/');
      // a launcher that does not answer says why
      expect(page.status, s.said?.()).toBe(200);
      expect(page.body).toContain('parent page');
    });

    // Covers ft_Y_17.AC2.
    it('ft_Y_17.AC2 the home port serves nothing of the game, and the book only with the key', async () => {
      expect((await call(s.homePort, 'GET', '/assets/game.js')).status).toBe(404);
      expect((await call(s.homePort, 'GET', '/INDEX.HTML')).status).toBe(404);
      expect((await call(s.homePort, 'GET', '/../index.html')).status).toBe(404);
      expect((await call(s.homePort, 'GET', '/%2e%2e/index.html')).status).toBe(404);
      expect((await call(s.homePort, 'GET', '/home-api/status', LOCAL)).status).toBe(404);
      expect((await call(s.homePort, 'GET', '/api/book')).status).toBe(401);
      const book = await phone(s.homePort, key, 'GET');
      expect(book.status).toBe(200);
      expect(json(book)).toMatchObject({ rev: 0, errands: { coinCents: 50, lists: [] } });
    });

    // Covers ft_Y_17.AC9.
    it('ft_Y_17.AC9 the home port refuses a Host that is not this machine, and a body over 16 KB', async () => {
      expect((await call(s.homePort, 'GET', '/api/book', { ...signed(key, 'GET', '/api/book'), Host: `rebind.example:${s.homePort}` })).status).toBe(403);
      expect((await call(s.homePort, 'GET', '/api/book', { ...signed(key, 'GET', '/api/book'), Origin: 'http://evil.example' })).status).toBe(403);
      const big = JSON.stringify({ rev: 0, errands: { pad: 'x'.repeat(1600 * 1024) } });
      expect((await call(s.homePort, 'PUT', '/api/book', { ...signed(key, 'PUT', '/api/book', big), 'Content-Type': 'application/json' }, big)).status).toBe(413);
    });

    it('a write names the rev it read: the server raises it, and a stale write gets 409 with the current one', async () => {
      const book = setPlayers(emptyBook(), [{ id: 'p1', name: 'Ä' }]);
      if (!book.ok) throw new Error('setPlayers');
      const sent = sendList(book.book, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'token', token: 'ticket', words: 'üks' }, errands: [{ picture: 'bed', words: 'voodi' }] });
      if (!sent.ok) throw new Error('sendList');
      const write = (rev: number) => phone(s.homePort, key, 'PUT', JSON.stringify({ rev, errands: sent.book }));
      expect(json(await write(0))).toEqual({ rev: 1 });
      const stale = await write(0);
      expect(stale.status).toBe(409);
      expect(json(stale)).toEqual({ rev: 1 });
      expect((await phone(s.homePort, key, 'PUT', 'not json')).status).toBe(400);
      // both servers hold a written book to the rules' limits: words longer than the page allows are refused
      const bad = { ...sent.book, lists: [{ ...sent.book.lists[0]!, errands: [{ ...sent.book.lists[0]!.errands[0]!, words: 'x'.repeat(61) }] }] };
      expect((await phone(s.homePort, key, 'PUT', JSON.stringify({ rev: 1, errands: bad }))).status).toBe(400);
      // and a step's words (ft_Y_17.AC23) the same way
      const step = { id: 'p1', words: 'x'.repeat(61), state: 'open' };
      const badStep = { ...sent.book, lists: [{ ...sent.book.lists[0]!, errands: [{ ...sent.book.lists[0]!.errands[0]!, steps: [step] }] }] };
      expect((await phone(s.homePort, key, 'PUT', JSON.stringify({ rev: 1, errands: badStep }))).status).toBe(400);
      // and an errand's stamp, who set it (ft_Y_17.AC28): an owner and a name, both short, and nothing beside them
      const stamped = (by: unknown) => ({ ...sent.book, lists: [{ ...sent.book.lists[0]!, errands: [{ ...sent.book.lists[0]!.errands[0]!, by }] }] });
      const stamps = ['p9', [], {}, { owner: 'p9' }, { owner: '', name: 'NOOR' }, { owner: 'x'.repeat(65), name: 'NOOR' }, { owner: 'p9', name: 'x'.repeat(41) }, { owner: 'p9', name: 7 }, { owner: 'p9', name: 'NOOR', more: 1 }];
      for (const by of stamps) expect((await phone(s.homePort, key, 'PUT', JSON.stringify({ rev: 1, errands: stamped(by) }))).status, JSON.stringify(by)).toBe(400);
      // the same on a task on the whiteboard, a courier's offer and a list that repeats
      const boarded = { ...sent.book, board: [{ id: 't1', errands: [{ picture: 'bed', words: 'make the bed' }], carrier: { kind: 'kiur' }, prize: { kind: 'none' }, by: { owner: 'p9' } }] };
      expect((await phone(s.homePort, key, 'PUT', JSON.stringify({ rev: 1, errands: boarded }))).status).toBe(400);
      for (const place of ['offers', 'schedules']) expect((await phone(s.homePort, key, 'PUT', JSON.stringify({ rev: 1, errands: { ...sent.book, [place]: [{ by: { owner: 'p9' } }] } }))).status, place).toBe(400);
      expect(json(await onGame(s, 'GET', '/home-api/book', LOCAL))).toEqual({ rev: 1, errands: sent.book });
      const file = parseHomeFile(JSON.parse(readFileSync(s.dataFile, 'utf8')));
      expect(file.ok && file.file.errands).toEqual(sent.book);
    });

    it('SEC-04 another site may open the page itself (as the errand manager does), never call the book or fetch a file', async () => {
      const opened = { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' };
      expect((await call(s.homePort, 'GET', '/', opened)).status).toBe(200);
      expect((await call(s.homePort, 'GET', '/api/book', { ...signed(key, 'GET', '/api/book'), ...opened })).status).toBe(403);
      expect((await call(s.homePort, 'GET', '/', { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'no-cors', 'Sec-Fetch-Dest': 'script' })).status).toBe(403);
      expect((await call(s.homePort, 'GET', '/', { ...opened, Origin: 'http://evil.example' })).status).toBe(403);
    });

    // Covers ft_Y_17.AC20.
    it('ft_Y_17.AC20 a second phone is paired beside the first; each is told whose it is; one is unpaired alone', async () => {
      const dad = String(json(await pairFor(s, 'p2', 'Isa')).key);
      expect((await call(s.homePort, 'GET', '/api/book', signed(key, 'GET', '/api/book'))).status).toBe(200);
      expect(json(await phone(s.homePort, dad, 'GET'))).toMatchObject({ me: { owner: 'p2', name: 'Isa' } });
      expect(json(await phone(s.homePort, key, 'GET'))).toMatchObject({ me: { owner: 'p1', name: 'Ema' } });
      const phones = json(await onGame(s, 'GET', '/home-api/status', LOCAL)).phones as { id: string; owner: string; name: string }[];
      expect(phones.map((p) => [p.owner, p.name])).toEqual([['p1', 'Ema'], ['p2', 'Isa']]);
      const unpaired = await onGame(s, 'POST', '/home-api/unpair', { ...LOCAL, 'Content-Type': 'application/json' }, JSON.stringify({ id: phones[1]!.id }));
      expect((json(unpaired).phones as unknown[]).length).toBe(1);
      expect((await call(s.homePort, 'GET', '/api/book', signed(dad, 'GET', '/api/book'))).status).toBe(401);
      expect((await call(s.homePort, 'GET', '/api/book', signed(key, 'GET', '/api/book'))).status).toBe(200);
      expect((await onGame(s, 'POST', '/home-api/unpair', { ...LOCAL, 'Content-Type': 'application/json' }, JSON.stringify({ id: phones[1]!.id }))).status).toBe(404);
      expect((await onGame(s, 'POST', '/home-api/unpair', { ...LOCAL, 'Content-Type': 'application/json' }, '{}')).status).toBe(400);
    });

    it('SEC-07 the key itself gets nothing; a replayed, stale or changed call gets 401; the answer is signed by the laptop', async () => {
      const path = '/api/book';
      expect((await call(s.homePort, 'GET', path, { 'X-Pianor-Key': key })).status).toBe(401);
      // a call with no signature is refused before its body is read or its size counted
      expect((await call(s.homePort, 'PUT', path, {}, 'x'.repeat(1024 * 1024 + 10))).status).toBe(401);
      expect((await call(s.homePort, 'GET', path, signed(key, 'GET', path))).status).toBe(200);
      const nonce = newNonce();
      const first = await call(s.homePort, 'GET', path, signed(key, 'GET', path, '', Date.now(), nonce));
      expect(first.status).toBe(200);
      expect(first.headers?.[ANSWER_SIG_HEADER.toLowerCase()]).toBe(sign(macKey(key), answerBase(200, nonce, first.body)));
      expect((await call(s.homePort, 'GET', path, signed(key, 'GET', path, '', Date.now(), nonce))).status).toBe(401);
      const stale = await call(s.homePort, 'GET', path, signed(key, 'GET', path, '', Date.now() - 120_000));
      expect(stale.status).toBe(401);
      expect(Number(stale.headers?.['x-pianor-time'])).toBeGreaterThan(Date.now() - 10_000);
      expect((await call(s.homePort, 'GET', path, signed(key, 'GET', path))).status).toBe(200);
      const body = JSON.stringify({ rev: 0, errands: emptyBook() });
      expect((await call(s.homePort, 'PUT', path, signed(key, 'PUT', path, body), body.replace('50', '100'))).status).toBe(401);
      expect((await call(s.homePort, 'GET', path, signed(key, 'GET', path))).status).toBe(200);
    });

    it('SEC-12 both servers keep the phones\' coin record as it is written, and refuse one of the wrong shape', async () => {
      const read = JSON.parse((await phone(s.homePort, key, 'GET')).body) as { rev: number; errands: Record<string, unknown> };
      const ledger = { seq: 2, entries: [{ kind: 'granted', player: 'p1', ref: 'l1', coins: 3 }], mac: 'a'.repeat(64) };
      const wrote = await phone(s.homePort, key, 'PUT', JSON.stringify({ rev: read.rev, errands: { ...read.errands, ledger } }));
      expect(wrote.status).toBe(200);
      expect((JSON.parse((await phone(s.homePort, key, 'GET')).body) as { errands: { ledger: unknown } }).errands.ledger).toEqual(ledger);
      const rev = (JSON.parse(wrote.body) as { rev: number }).rev;
      expect((await phone(s.homePort, key, 'PUT', JSON.stringify({ rev, errands: { ...read.errands, ledger: { ...ledger, mac: 'not hex' } } }))).status).toBe(400);
      expect((await phone(s.homePort, key, 'PUT', JSON.stringify({ rev, errands: { ...read.errands, ledger: { ...ledger, entries: [{ ...ledger.entries[0], coins: 0 }] } } }))).status).toBe(400);
      // a phone paired beside keeps the record; unpairing every phone drops it, and the old key with it
      const next = String(json(await pairFor(s, 'p2', 'Isa')).key);
      expect((JSON.parse((await phone(s.homePort, next, 'GET')).body) as { errands: Record<string, unknown> }).errands).toHaveProperty('ledger');
      expect(json(await onGame(s, 'POST', '/home-api/unpair', { ...LOCAL, 'Content-Type': 'application/json' }, '{"all":true}'))).toMatchObject({ paired: false, phones: [] });
      expect((await call(s.homePort, 'GET', '/api/book', signed(next, 'GET', '/api/book'))).status).toBe(401);
      key = String(json(await pairFor(s)).key);
      expect((JSON.parse((await phone(s.homePort, key, 'GET')).body) as { errands: Record<string, unknown> }).errands).not.toHaveProperty('ledger');
    });

    it('ft_Y_18.AC6 both servers keep each player\'s week as the game writes it, and refuse one of the wrong shape', async () => {
      const read = JSON.parse((await phone(s.homePort, key, 'GET')).body) as { rev: number; errands: Record<string, unknown> };
      const piece = { title: 'A piece', deadline: '2000-01-01', level: 40, expected: 88 };
      const week = { player: 'p1', written: 4_000_000_000_000, minutes: [1, 2, 3, 0, 0, 0, 0], today: 2, level: 3, progress: 0.5, pieces: [piece] };
      const wrote = await phone(s.homePort, key, 'PUT', JSON.stringify({ rev: read.rev, errands: { ...read.errands, weeks: [week] } }));
      expect(wrote.status).toBe(200);
      expect((JSON.parse((await phone(s.homePort, key, 'GET')).body) as { errands: { weeks: unknown } }).errands.weeks).toEqual([week]);
      const rev = (JSON.parse(wrote.body) as { rev: number }).rev;
      const broken = [
        Array.from({ length: 17 }, (_, i) => ({ ...week, player: `p${i}` })),
        [{ ...week, minutes: [1, 2, 3, 0, 0, 0] }],
        [{ ...week, pieces: Array.from({ length: 13 }, () => piece) }],
      ];
      for (const weeks of broken) expect((await phone(s.homePort, key, 'PUT', JSON.stringify({ rev, errands: { ...read.errands, weeks } }))).status).toBe(400);
    });

    it('SEC-15 the errand manager reads the security log since its last look: refused calls and new codes', async () => {
      await onGame(s, 'POST', '/home-api/look', LOCAL);
      expect((await call(s.homePort, 'GET', '/api/book', signed('f'.repeat(32), 'GET', '/api/book'))).status).toBe(401);
      expect(json(await onGame(s, 'POST', '/home-api/look', LOCAL))).toEqual({ refused: 1, paired: 0 });
      expect(json(await onGame(s, 'POST', '/home-api/look', LOCAL))).toEqual({ refused: 0, paired: 0 });
      expect((await onGame(s, 'POST', '/home-api/look', {})).status).toBe(403);
    });

    it('SEC-08 every body between phone and laptop is sealed: nothing of the book can be read on the Wi-Fi, and a body that does not open is refused', async () => {
      const path = '/api/book';
      const read = await phone(s.homePort, key, 'GET');
      expect(read.status).toBe(200);
      expect(read.headers?.['content-type']).toBe('text/plain');
      expect(read.sealed).toMatch(/^[A-Za-z0-9+/]+=*$/u);
      expect(read.sealed).not.toContain('coinCents');
      expect(JSON.parse(read.body)).toMatchObject({ errands: { coinCents: 50 } });
      // the same answer twice is sealed differently (a fresh IV), so a listener cannot tell that nothing changed
      expect((await phone(s.homePort, key, 'GET')).sealed).not.toBe(read.sealed);
      const rev = Number((JSON.parse(read.body) as { rev: number }).rev);
      const plain = JSON.stringify({ rev, errands: emptyBook() });
      // a plain body, or one sealed under another key, is refused even though its signature is right
      expect((await call(s.homePort, 'PUT', path, signed(key, 'PUT', path, plain), plain)).status).toBe(400);
      const other = seal(encKey(macKey('f'.repeat(32))), plain);
      expect((await call(s.homePort, 'PUT', path, signed(key, 'PUT', path, other), other)).status).toBe(400);
      // one changed byte of a sealed body breaks the signature
      const sealed = seal(encKey(macKey(key)), plain);
      const changed = (sealed[20] === 'A' ? 'B' : 'A');
      expect((await call(s.homePort, 'PUT', path, signed(key, 'PUT', path, sealed), sealed.slice(0, 20) + changed + sealed.slice(21))).status).toBe(401);
      expect(JSON.parse((await phone(s.homePort, key, 'GET')).body)).toMatchObject({ rev });
    });

    it('SEC-18 random calls never get the book or change it without a valid signature', async () => {
      let seed = 7;
      const rnd = (n: number) => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed % n;
      };
      const pick = <T,>(list: readonly T[]) => list[rnd(list.length)]!;
      const before = readFileSync(s.dataFile, 'utf8');
      const rounds = name.startsWith('Node') ? 120 : 30;
      for (let i = 0; i < rounds; i++) {
        // a good call every third one starts the wrong-key count over, so the port never pauses
        if (i % 3 === 2) {
          expect((await call(s.homePort, 'GET', '/api/book', signed(key, 'GET', '/api/book'))).status).toBe(200);
          continue;
        }
        const method = pick(['GET', 'PUT', 'POST', 'DELETE', 'HEAD']);
        const path = pick(['/api/book', '/api/book/', '/API/BOOK', '/api/book?x=1', '/api//book', '/home-api/book', '/home-api/pair']);
        const body = pick(['', '{}', JSON.stringify({ rev: 0, errands: emptyBook() }), 'x'.repeat(rnd(300))]);
        const headers: Record<string, string> = pick([
          {},
          { 'X-Pianor-Key': key },
          signed('f'.repeat(32), method, '/api/book', body),
          signed(key, method, '/api/other', body),
          signed(key, 'GET', '/api/book', 'other body'),
          { ...signed(key, method, '/api/book', body), 'X-Pianor-Sig': '0'.repeat(64) },
          { ...signed(key, method, '/api/book', body), 'X-Pianor-Time': String(rnd(1e9)) },
          { ...signed(key, method, '/api/book', body), 'X-Pianor-Nonce': 'zz' },
          { 'X-Pianor-Time': 'NaN', 'X-Pianor-Nonce': 'a'.repeat(32), 'X-Pianor-Sig': 'b'.repeat(64) },
          { 'X-Pianor-Home': '1' },
        ]);
        const r = await call(s.homePort, method, path, headers, method === 'GET' || method === 'HEAD' ? undefined : body);
        expect(r.status === 200 && r.body.includes('errands'), `${method} ${path} ${JSON.stringify(headers)}`).toBe(false);
        expect(r.status >= 200 && r.status < 300 && method !== 'GET' && method !== 'HEAD', `${method} ${path}`).toBe(false);
      }
      expect(readFileSync(s.dataFile, 'utf8')).toBe(before);
    }, 60_000);

    // Covers ft_Y_17.AC9.
    it('ft_Y_17.AC9 five wrong keys in a row pause the port: even the right key gets nothing', async () => {
      for (let i = 0; i < 5; i++) expect((await call(s.homePort, 'GET', '/api/book', signed('f'.repeat(32), 'GET', '/api/book'))).status).toBe(401);
      expect((await call(s.homePort, 'GET', '/api/book', signed(key, 'GET', '/api/book'))).status).toBe(429);
    });

    it('SEC-15 refused calls, pairings and the switch go into the security log, never a key', async () => {
      const log = readFileSync(logPath(s.dataFile), 'utf8');
      const events = log.trim().split(/\r?\n/).map((l) => (JSON.parse(l) as { event: string }).event);
      for (const event of ['paired', 'unpaired', 'helper-on', 'wrong-key', 'paused', 'bad-host', 'cross-origin', 'too-big', 'refused-local']) expect(events).toContain(event);
      expect(log).not.toContain(key);
      expect(log).not.toContain('f'.repeat(32));
    });

    it('SEC-10 a home file of a newer version, not JSON, with a key too many or a bad key hash is refused and kept as it is', async () => {
      const kept = readFileSync(s.dataFile, 'utf8');
      const good = JSON.parse(kept) as Record<string, unknown>;
      const broken = [
        JSON.stringify({ ...good, schemaVersion: 99 }),
        JSON.stringify({ ...good, schemaVersion: '1' }),
        '{"schemaVersion":1,',
        JSON.stringify({ ...good, extra: true }),
        JSON.stringify({ ...good, keyHash: 'not-a-hash' }),
        JSON.stringify({ ...good, keys: [{ hash: 'not-a-hash', owner: 'p1', name: 'Ema', added: 1 }] }),
        JSON.stringify({ ...good, keys: Array.from({ length: 9 }, (_, i) => ({ hash: String(i).repeat(64), owner: 'p1', name: 'Ema', added: 1 })) }),
        JSON.stringify({ ...good, helper: { on: 'yes' } }),
      ];
      try {
        for (const text of broken) {
          writeFileSync(s.dataFile, text);
          expect((await onGame(s, 'GET', '/home-api/book', LOCAL)).status, text).toBe(500);
          expect((await onGame(s, 'PUT', '/home-api/book', LOCAL, JSON.stringify({ rev: 1, errands: emptyBook() }))).status, text).toBe(500);
          expect((await pairFor(s)).status, text).toBe(500);
          expect(readFileSync(s.dataFile, 'utf8'), text).toBe(text);
        }
        // turned off while the file is broken: the port closes all the same, and the file is kept
        expect((await onGame(s, 'POST', '/home-api/helper', LOCAL, '{"on":false}')).status).toBe(500);
        await new Promise((r) => setTimeout(r, 700));
        expect((await call(s.homePort, 'GET', '/')).status).toBe(0);
        expect(readFileSync(s.dataFile, 'utf8')).toBe(broken.at(-1));
      } finally {
        writeFileSync(s.dataFile, kept);
      }
    });

    // Covers ft_Y_17.AC2.
    it('ft_Y_17.AC2 the helper turned off closes the home port', async () => {
      expect(json(await onGame(s, 'POST', '/home-api/helper', LOCAL, '{"on":false}'))).toMatchObject({ on: false });
      await new Promise((r) => setTimeout(r, 700));
      expect((await call(s.homePort, 'GET', '/')).status).toBe(0);
    });

    // Covers ft_Y_17.AC16.
    it('ft_Y_17.AC16 a home file of a newer or no version is neither served nor overwritten', async () => {
      const current = JSON.parse(readFileSync(s.dataFile, 'utf8')) as Record<string, unknown>;
      for (const file of [{ ...current, schemaVersion: 99 }, { ...current, schemaVersion: undefined }]) {
        const text = JSON.stringify(file);
        writeFileSync(s.dataFile, text);
        const read = await onGame(s, 'GET', '/home-api/book', LOCAL);
        expect(read.status).toBe(500);
        expect(read.body).not.toContain('coinCents');
        const rev = Number(current['rev']);
        expect((await onGame(s, 'PUT', '/home-api/book', { ...LOCAL, 'Content-Type': 'application/json' }, JSON.stringify({ rev, errands: emptyBook() }))).status).toBe(500);
        expect(readFileSync(s.dataFile, 'utf8')).toBe(text);
      }
      writeFileSync(s.dataFile, JSON.stringify(current));
      expect((await onGame(s, 'GET', '/home-api/book', LOCAL)).status).toBe(200);
    });
  });
}

protocol('Node (npm run start:local)', startNode, false);

/** The main menu's door: a call from the game's own page stops the server; anything else does not. */
function door(name: string, start: (quit: () => void) => Promise<Running>, skip: boolean) {
  describe.skipIf(skip)(`the door (leave the game): ${name}`, () => {
    it('stops the server only for the game\'s own POST', async () => {
      let stopped = 0;
      const s = await start(() => stopped++);
      try {
        expect((await onGame(s, 'POST', '/home-api/quit')).status).toBe(403);
        expect((await onGame(s, 'GET', '/home-api/quit', LOCAL)).status).toBe(405);
        expect((await onGame(s, 'POST', '/home-api/quit', { ...LOCAL, Host: `evil.example:${s.gamePort}` })).status).not.toBe(200);
        await new Promise((r) => setTimeout(r, 400));
        expect(stopped).toBe(0);
        if (s.left) expect(await s.left()).toBe(false);
        expect((await onGame(s, 'POST', '/home-api/quit', LOCAL)).status).toBe(200);
        if (s.left) expect(await s.left()).toBe(true);
        else {
          await new Promise((r) => setTimeout(r, 400));
          expect(stopped).toBe(1);
        }
      } finally {
        await s.stop();
      }
    }, 30_000);
  });
}
door('Node', startNode, false);
door('PowerShell', () => startPowerShell(), !hasPwsh);
protocol('PowerShell (the Windows release)', startPowerShell, !hasPwsh);

describe.skipIf(!hasPwsh)('the address and key rules in PowerShell', () => {
  it('match tools/home/rules.ts and src/io/home/sign.ts', () => {
    const script = [
      `. ./${PS1} -LoadOnly -DataDir .`,
      "@('127.0.0.1','10.1.2.3','172.16.0.1','192.168.1.20','::ffff:192.168.1.20','169.254.1.1','::1','fd12::1','fe80::1','8.8.8.8','172.32.0.1','::ffff:8.8.8.8','2001:db8::1','300.1.1.1') | ForEach-Object { [int](Test-PrivateAddress $_) }",
      "[int](Test-HostAllowed '192.168.1.20:4174' @('192.168.1.20') 4174); [int](Test-HostAllowed 'evil.example:4174' @() 4174); [int](Test-HostAllowed 'localhost:80' @() 4174)",
      "$k = '0123456789abcdef0123456789abcdef'; Get-Hmac (Get-KeyHash $k) 'pianor'; Get-AnswerBase 200 'n' ([System.Text.Encoding]::UTF8.GetBytes('{}'))",
    ].join('; ');
    const out = spawnSync('pwsh', ['-NoProfile', '-Command', script], { encoding: 'utf8' });
    expect(out.stderr).toBe('');
    const lines = out.stdout.trim().split(/\r?\n/);
    expect(lines.slice(0, 17)).toEqual('1 1 1 1 1 1 1 1 1 0 0 0 0 0 1 0 0'.split(' '));
    // the signing of SEC-07 is the same as src/io/home/sign.ts
    expect(lines[17]).toBe(sign(macKey('0123456789abcdef0123456789abcdef'), 'pianor'));
    expect(lines.slice(18).join('\n')).toBe(answerBase(200, 'n', '{}'));
  });

  it('SEC-19 the helper stays off on a network Windows calls Public', () => {
    const script = [
      `. ./${PS1} -LoadOnly -DataDir .`,
      "[int](Test-PublicNetwork @('Private', 'Public')); [int](Test-PublicNetwork @('Private', 'DomainAuthenticated')); [int](Test-PublicNetwork @())",
    ].join('; ');
    const out = spawnSync('pwsh', ['-NoProfile', '-Command', script], { encoding: 'utf8' });
    expect(out.stderr).toBe('');
    expect(out.stdout.trim().split(/\r?\n/)).toEqual(['1', '0', '0']);
  });

  it('SEC-08 seal and open the same way as src/io/home/seal.ts', () => {
    const k = '0123456789abcdef0123456789abcdef';
    const sealKey = encKey(macKey(k));
    const fromNode = seal(sealKey, '{"words":"Kõik"}');
    const script = [
      `. ./${PS1} -LoadOnly -DataDir .`,
      `$h = Get-KeyHash '${k}'; $s = Get-SealKey $h`,
      "($s | ForEach-Object { $_.ToString('x2') }) -join ''",
      `[System.Text.Encoding]::UTF8.GetString((Unprotect-Body $s ([System.Text.Encoding]::ASCII.GetBytes('${fromNode}'))))`,
      "[System.Text.Encoding]::ASCII.GetString((Protect-Body $s ([System.Text.Encoding]::UTF8.GetBytes('{\"rev\":1}'))))",
      "[int]($null -eq (Unprotect-Body $s ([System.Text.Encoding]::ASCII.GetBytes('not sealed'))))",
    ].join('; ');
    const out = spawnSync('pwsh', ['-NoProfile', '-Command', script], { encoding: 'utf8' });
    expect(out.stderr).toBe('');
    const lines = out.stdout.trim().split(/\r?\n/);
    expect(lines[0]).toBe(Buffer.from(sealKey).toString('hex'));
    expect(lines[1]).toBe('{"words":"Kõik"}');
    expect(open(sealKey, lines[2] ?? '')).toBe('{"rev":1}');
    expect(lines[3]).toBe('1');
  });
});
