import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { errandBookSchema } from '../../src/core/errands/errands.ts';
import { emptyHomeFile, homeFileSchema, pairedPhones, parseHomeFile, phoneHashes, withPhone, withoutPhone, withoutPhones, type HomeFile } from '../../src/core/errands/homeFile.ts';
import { z } from 'zod';
import { MAX_PHOTO_BYTES, MAX_PHOTOS_WAITING, checkPhoto } from './photoCheck.ts';
import { SecurityLog, logPath } from './securityLog.ts';
import { encKey, open, seal } from '../../src/io/home/seal.ts';
import { ANSWER_SIG_HEADER, TIME_HEADER, answerBase, sign } from '../../src/io/home/sign.ts';
import { MAX_BODY, NonceBook, WrongKeyGate, callShaped, hostAllowed, isPrivateAddress, keyHash, parsePairAsk, rankAddresses, pageOpened, parseBookWrite, preSignedAny, sameOrigin, verifyAny } from './rules.ts';

/**
 * The home helper of `npm run start:local` and the dev server (ft_Y_17 step 2): the game's own calls under `/home-api/` on the
 * game's port (loopback only), and the home port the parent's phone opens while the helper is on. The home port serves only
 * the parent's page (the files of `pageDir`) and the book; it answers only private-network addresses, checks the Host header,
 * wants each book call signed with the paired key (SEC-07: the key never travels, `src/io/home/sign.ts`), and pauses after repeated wrong keys. The state is one JSON
 * file (`src/core/errands/homeFile.ts`), checked on every read and write (SEC-10); refused calls go into the security log
 * (SEC-15). `tools/release/windows/pianor.ps1` does the same in PowerShell; `protocol.test.ts` holds both to one protocol.
 * The security model: `docs/home-network-security.md`.
 */

export interface HomeOptions {
  /** The home state file (`home.json` in Pianor's own folder). */
  readonly dataFile: string;
  /** The parent's page: its files only, never the game's. */
  readonly pageDir: string;
  /** The game's port: the game's home calls must name it in their Host header. */
  readonly localPort: number;
  readonly homePort: number;
  /** Where the home port listens: every interface in use, loopback in tests. */
  readonly listenHost?: string;
  readonly now?: () => number;
  /** Where a sheet photo from the phone goes (ft_Y_18 step 2): the manager's queue; none where photos cannot be read. */
  readonly photos?: PhotoInbox;
  /** The main menu's door (leave the game): stops the server that serves the game; none where the server must go on (the dev server). */
  readonly quit?: () => void;
}

/** The manager's queue as the home port sees it: a checked photo in, and how many from the phone wait to be read. */
export interface PhotoInbox {
  add(name: string, title: string, bytes: Uint8Array): boolean;
  waiting(): number;
}

/** A photo call's body: the photo as base64 in JSON, sealed (base64 again), so about 1.8 times the photo's bytes. */
const PHOTO_BODY = Math.ceil(MAX_PHOTO_BYTES * 1.8) + 4096;
/** A photo takes longer to arrive than a book over a slow Wi-Fi. */
const PHOTO_MS = 120_000;

const photoCallSchema = z.strictObject({ title: z.string().max(80), data: z.string().min(1) });

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json',
};

/** The machine's own private IPv4 addresses: what the Home page shows and what a Host header may name. */
export function ownAddresses(): string[] {
  return rankAddresses(Object.entries(networkInterfaces()).flatMap(([name, list]) => (list ?? []).map((n) => ({ ...n, name })))
    .filter((n) => n.family === 'IPv4' && !n.internal && isPrivateAddress(n.address)));
}

/**
 * A signed call's answer is signed too (SEC-07): under the call's key, over the status, the call's nonce and the body;
 * its body is sealed first (SEC-08), so the signature is over the sealed text.
 */
interface Signer { readonly key: Uint8Array; readonly nonce: string; readonly seal: Uint8Array }

function send(res: ServerResponse, code: number, body?: unknown, signer?: Signer, extra: Record<string, string> = {}): void {
  let text = body === undefined ? '' : JSON.stringify(body);
  if (signer && text !== '') text = seal(signer.seal, text);
  const headers: Record<string, string | number> = { 'Content-Type': signer ? 'text/plain' : 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Length': Buffer.byteLength(text), ...extra };
  if (signer) headers[ANSWER_SIG_HEADER] = sign(signer.key, answerBase(code, signer.nonce, text));
  res.writeHead(code, headers);
  res.end(text);
}

type Answer = (code: number, body?: unknown) => void;

function tryJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** The request body as bytes, or null when it is over the limit (the request is then answered 413). */
async function readBody(req: IncomingMessage, max = MAX_BODY): Promise<Buffer | null> {
  const declared = Number(req.headers['content-length'] ?? 0);
  if (declared > max) return null;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > max) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

export class HomeServer {
  private port: Server | null = null;
  private readonly gate: WrongKeyGate;
  private readonly nonces = new NonceBook();
  /** A photo's body is being read (SEC-14): one at a time. */
  private photoArriving = false;
  private readonly log: SecurityLog;
  /** A broken file is logged once, not on every call that reads it. */
  private brokenLogged = false;

  constructor(private readonly options: HomeOptions) {
    this.gate = new WrongKeyGate(options.now ?? Date.now);
    this.log = new SecurityLog(logPath(options.dataFile), options.now ?? Date.now);
  }

  /** Opens the home port if the file says the helper is on. */
  async start(): Promise<void> {
    if (this.read().helper.on) await this.open();
  }

  async close(): Promise<void> {
    await this.shut();
  }

  /**
   * The file, migrated and checked (SEC-10), or a fresh one when there is none. A broken or newer file throws (the call gets
   * 500) and is never overwritten: it holds the coin history.
   */
  private read(): HomeFile {
    let text: string;
    try {
      text = readFileSync(this.options.dataFile, 'utf8');
    } catch {
      return emptyHomeFile();
    }
    let parsed: ReturnType<typeof parseHomeFile>;
    try {
      parsed = parseHomeFile(JSON.parse(text));
    } catch {
      parsed = { ok: false, error: 'the home file is not JSON' };
    }
    if (!parsed.ok) {
      if (!this.brokenLogged) this.log.write('broken-file', {});
      this.brokenLogged = true;
      throw new Error(parsed.error);
    }
    return parsed.file;
  }

  /** Writes the whole file, checked against its schema first (SEC-10), through a temporary file. */
  private write(file: HomeFile): void {
    if (!homeFileSchema.safeParse(file).success) throw new Error('refusing to write a home file that breaks its schema');
    mkdirSync(dirname(this.options.dataFile), { recursive: true });
    const temp = `${this.options.dataFile}.tmp`;
    writeFileSync(temp, JSON.stringify(file, null, 1));
    renameSync(temp, this.options.dataFile);
  }

  private status(file: HomeFile) {
    return { on: file.helper.on, paired: phoneHashes(file).length > 0, phones: pairedPhones(file), homePort: this.options.homePort, addresses: ownAddresses() };
  }

  private async open(): Promise<void> {
    if (this.port) return;
    // the answer to an error is itself a call on a connection that may be gone: never an unhandled rejection
    const server = createServer((req, res) => void this.onHome(req, res).catch(() => res.destroy()));
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(this.options.homePort, this.options.listenHost ?? '0.0.0.0', () => resolve());
    });
    this.port = server;
  }

  private async shut(): Promise<void> {
    const server = this.port;
    if (!server) return;
    this.port = null;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  /** Reads or writes the book: `{ rev, errands }`; a write names the `rev` it read, else 409 with the current one. */
  private book(method: string | undefined, body: Buffer, answer: Answer, signer?: string): void {
    if (method === 'GET') {
      const file = this.read();
      // a phone is told whose it is (SEC-09): the power user it was paired for, none for one paired before owners
      const me = signer === undefined ? undefined : (file.keys ?? []).find((k) => k.hash === signer);
      return answer(200, { rev: file.rev, errands: file.errands, ...(signer === undefined ? {} : { me: { owner: me?.owner ?? '', name: me?.name ?? '' } }) });
    }
    if (method !== 'PUT') return answer(405);
    const change = parseBookWrite(body.toString('utf8'));
    // the rules' own check (lengths, states, the coin history's shape); the PowerShell server checks less (TODO in ft_Y_17)
    if (!change || !errandBookSchema.safeParse(change.errands).success) return answer(400);
    // read after the body has come, with no await until the write: two writes can never both pass the rev
    const file = this.read();
    if (change.rev !== file.rev) return answer(409, { rev: file.rev });
    const next = { ...file, rev: file.rev + 1, errands: change.errands as HomeFile['errands'] };
    this.write(next);
    return answer(200, { rev: next.rev });
  }

  /** The body of a call, or null after answering 413 and logging it. */
  private async body(req: IncomingMessage, res: ServerResponse, at: { address: string; path: string }, max = MAX_BODY): Promise<Buffer | null> {
    const body = await readBody(req, max);
    if (body === null) {
      this.log.write('too-big', at);
      send(res, 413);
    }
    return body;
  }

  /**
   * The game's calls, mounted on the game's server (`vitePlugin.ts`): loopback only, the game's own Host, the `X-Pianor-Home`
   * header, and no `Origin` or `Sec-Fetch-Site` of another page (Vite answers preflights from any localhost port, so the
   * header alone does not keep out a page on another local port).
   */
  readonly local = async (req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> => {
    const path = (req.url ?? '').split('?')[0]!;
    if (!path.startsWith('/home-api/')) return next();
    try {
      const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
      if (!loopback || !hostAllowed(req.headers.host, [], this.options.localPort) || req.headers['x-pianor-home'] !== '1' || !sameOrigin(req.headers)) {
        this.log.write('refused-local', { address: req.socket.remoteAddress ?? '', path });
        return send(res, 403);
      }
      if (path === '/home-api/book') {
        const body = await this.body(req, res, { address: req.socket.remoteAddress ?? '', path });
        if (body === null) return;
        return this.book(req.method, body, (code, value) => send(res, code, value));
      }
      if (req.method !== 'POST' && path !== '/home-api/status') return send(res, 405);
      // the body first, then the file, with no await until the write (a call in between would be overwritten)
      const bytes = req.method === 'POST' ? await readBody(req) : Buffer.alloc(0);
      const body = bytes?.toString('utf8') ?? null;
      // the main menu's door: answer first, then stop (the answer reaches the page before the server goes)
      if (path === '/home-api/quit') {
        const stop = this.options.quit;
        if (!stop) return send(res, 404);
        send(res, 200);
        return void setTimeout(stop, 200);
      }
      if (path === '/home-api/helper') return await this.helper(body, (code, value) => send(res, code, value));
      // the security log's counts since the manager last looked (SEC-15): the log only, not the home file
      if (path === '/home-api/look') return send(res, 200, this.log.look());
      const file = this.read();
      if (path === '/home-api/status' && req.method === 'GET') return send(res, 200, this.status(file));
      if (path === '/home-api/pair' || path === '/home-api/unpair') return this.phones(path, body, file, (code, value) => send(res, code, value));
      return send(res, 404);
    } catch {
      return send(res, 500);
    }
  };

  /** Turns the home port on or off (ft_Y_17 step 2). */
  private async helper(body: string | null, answer: Answer): Promise<void> {
    let on: unknown;
    try {
      on = (JSON.parse(body ?? '') as { on?: unknown }).on;
    } catch {
      on = undefined;
    }
    if (typeof on !== 'boolean') return answer(400);
    // on: the file is checked first (a broken file opens nothing), then the port (one that cannot open leaves the file
    // off, an error, 500); off: the port closes first, so it closes even while the file is broken (SEC-10)
    if (on) {
      this.read();
      await this.open();
    } else await this.shut();
    const next = { ...this.read(), helper: { on } };
    this.write(next);
    this.log.write(on ? 'helper-on' : 'helper-off', {});
    return answer(200, this.status(next));
  }

  /** Pairs a phone for the power user who asks (SEC-09: the others stay paired), or unpairs one by its id, or every phone with `all`. */
  private phones(path: string, body: string | null, file: HomeFile, answer: Answer): void {
    if (path === '/home-api/pair') {
      const ask = parsePairAsk(body);
      if (!ask) return answer(400);
      const key = randomBytes(16).toString('hex');
      const next = withPhone(file, { hash: keyHash(key), owner: ask.owner, name: ask.name, added: Date.now() });
      if (!next) return answer(409);
      this.write(next);
      this.log.write('paired', {});
      return answer(200, { key });
    }
    // every phone takes the coin record with it (SEC-12); one phone leaves it to the others
    const ask = tryJson(body ?? '') as { id?: unknown; all?: unknown } | null;
    const next = ask?.all === true ? withoutPhones(file) : typeof ask?.id === 'string' ? withoutPhone(file, ask.id) : null;
    if (!next) return answer(ask?.all === true || typeof ask?.id === 'string' ? 404 : 400);
    this.write(next);
    this.log.write('unpaired', {});
    return answer(200, this.status(next));
  }

  /** The home port: the parent's page and the book, for private addresses with the paired key. */
  private async onHome(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const address = req.socket.remoteAddress ?? '';
    const path = (req.url ?? '').split('?')[0]!;
    try {
      if (!isPrivateAddress(address)) {
        this.log.write('not-private', { address, path });
        req.socket.destroy();
        return;
      }
      if (!hostAllowed(req.headers.host, ownAddresses(), this.options.homePort)) {
        this.log.write('bad-host', { address, path });
        return send(res, 403);
      }
      if (!sameOrigin(req.headers) && !pageOpened(req.headers, req.method, path)) {
        this.log.write('cross-origin', { address, path });
        return send(res, 403);
      }
      if (this.gate.paused()) {
        this.log.write('paused', { address, path });
        return send(res, 429);
      }
      const photo = path === '/api/photo' && this.options.photos !== undefined && req.method === 'POST';
      if (path === '/api/book' || photo) {
        const now = (this.options.now ?? Date.now)();
        const stored = phoneHashes(this.read());
        // a photo's large body only for a call already signed with the key, and one photo at a time (SEC-14): a device
        // without the key gets the book's limit, and the signature check below refuses it
        const large = photo && preSignedAny(req.headers, req.method ?? '', path, stored, now);
        if (large && this.photoArriving) return send(res, 409);
        if (large) {
          this.photoArriving = true;
          req.setTimeout(PHOTO_MS, () => req.socket.destroy());
        }
        let body: Buffer | null;
        try {
          // a call with no signature of the right shape is refused before its body is read
          body = callShaped(req.headers) ? await this.body(req, res, { address, path }, large ? PHOTO_BODY : MAX_BODY) : Buffer.alloc(0);
        } finally {
          if (large) this.photoArriving = false;
        }
        if (body === null) return;
        const { check, hash } = verifyAny(req.headers, req.method ?? '', path, body, stored, now, this.nonces);
        if (check !== 'ok') {
          this.log.write(check === 'bad-sig' ? 'wrong-key' : check === 'stale' ? 'stale-call' : 'replayed-call', { address, path });
          this.gate.miss();
          // the laptop's time, so a phone whose clock is off can sign again with it
          return send(res, 401, undefined, undefined, { [TIME_HEADER]: String(now) });
        }
        this.gate.hit();
        const mac = Buffer.from(hash!, 'hex');
        const signer = { key: mac, nonce: String(req.headers['x-pianor-nonce']), seal: encKey(mac) };
        // the body is sealed under the key (SEC-08); one that does not open is refused, though its signature was right
        const plain = body.length === 0 ? '' : open(signer.seal, body.toString('latin1'));
        if (plain === null) return send(res, 400, undefined, signer);
        if (photo) return this.photo(Buffer.from(plain, 'utf8'), { address, path }, (code, value) => send(res, code, value, signer));
        return this.book(req.method, Buffer.from(plain, 'utf8'), (code, value) => send(res, code, value, signer), hash);
      }
      return this.page(req, res, path);
    } catch {
      return send(res, 500);
    }
  }

  /**
   * A sheet photo from the phone (ft_Y_18 step 2, SEC-14): a JPEG or PNG by its own first bytes, its size read from the
   * header, at most 20 waiting; the file name is the server's. Into the manager's queue, where it is read as any photo.
   */
  private photo(body: Buffer, at: { address: string; path: string }, answer: Answer): void {
    const parsed = photoCallSchema.safeParse(tryJson(body.toString('utf8')));
    const bytes = parsed.success ? Buffer.from(parsed.data.data, 'base64') : Buffer.alloc(0);
    const check = checkPhoto(bytes);
    const inbox = this.options.photos!;
    const why = !parsed.success ? 'kind' : !check.ok ? check.why : inbox.waiting() >= MAX_PHOTOS_WAITING ? 'full' : null;
    if (why !== null || !check.ok || !parsed.success) {
      this.log.write('refused-upload', at);
      return answer(200, { ok: false, why: why ?? 'kind' });
    }
    const title = [...parsed.data.title].map((c) => (c < ' ' || c === '\u007f' ? ' ' : c)).join('').trim();
    if (!inbox.add(`phone-photo.${check.kind === 'png' ? 'png' : 'jpg'}`, title, bytes)) return answer(200, { ok: false, why: 'failed' });
    return answer(200, { ok: true, waiting: inbox.waiting() });
  }

  /** A file of the parent's page by its plain name (no folders); `/` is its index.html. */
  private page(req: IncomingMessage, res: ServerResponse, path: string): void {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405);
    const name = path === '/' ? 'index.html' : path.slice(1);
    const type = TYPES[extname(name).toLowerCase()];
    if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/u.test(name) || type === undefined) return send(res, 404);
    // only a name the folder lists: the request's text never becomes a path
    let listed: string | undefined;
    try {
      listed = readdirSync(this.options.pageDir).find((file) => file === name);
    } catch {
      listed = undefined;
    }
    if (listed === undefined) return send(res, 404);
    const bytes = readFileSync(join(this.options.pageDir, listed));
    const headers: Record<string, string | number> = {
      'Content-Type': type, 'Content-Length': bytes.length, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    };
    if (type.startsWith('text/html')) headers['Content-Security-Policy'] = "default-src 'self'; img-src 'self' data:; frame-ancestors 'self'";
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : bytes);
  }
}
