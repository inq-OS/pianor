import { createHash, timingSafeEqual } from 'node:crypto';
import { SIGN_WINDOW_MS, isNonce, requestBase, sign } from '../../src/io/home/sign.ts';

/**
 * The home port's rules (ft_Y_17, Security in its feature file), shared by the Node server (`server.ts`); the Windows
 * launcher (`tools/release/windows/pianor.ps1`) has the same rules in PowerShell, and `protocol.test.ts` holds both to them.
 * Node only, no I/O.
 */

/**
 * Largest request body the home port and the game's home calls take (SEC-05: 1.5 MB, so 1 MB of JSON fits once sealed).
 * A write carries the whole book, which keeps every list, cash-in and coin line: about 380 KB after a year of daily lists. AX-3 provisional (TODO in ft_Y_17).
 */
export const MAX_BODY = 1536 * 1024;
/** Wrong keys in a row that pause the port, and for how long. */
export const WRONG_KEYS = 5;
export const PAUSE_MS = 60_000;

/** The address as four numbers, for a dotted IPv4 or an IPv4-mapped IPv6 one (`::ffff:192.168.1.5`); else null. */
function ipv4(address: string): number[] | null {
  const m = /^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/iu.exec(address);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((p) => p <= 255) ? parts : null;
}

/** Loopback, the private IPv4 ranges (10/8, 172.16/12, 192.168/16), link-local, and IPv6 loopback, unique-local and link-local. */
export function isPrivateAddress(address: string): boolean {
  const v4 = ipv4(address);
  if (v4) {
    const [a, b] = v4 as [number, number];
    return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
  }
  const v6 = address.toLowerCase();
  return v6 === '::1' || /^f[cd][0-9a-f]{0,2}:/u.test(v6) || /^fe[89ab][0-9a-f]?:/u.test(v6);
}

/** Adapter names of virtual networks a phone cannot reach (WSL, Hyper-V, VirtualBox, VMware, Docker, VPNs). */
const VIRTUAL_ADAPTER = /vethernet|wsl|hyper-v|virtualbox|vmware|vmnet|docker|^br-|virbr|^veth|tailscale|zerotier|wireguard|^utun|^tun|^tap/iu;

/**
 * The machine's private addresses, the one a phone most likely reaches first (the pairing code points at the first):
 * an adapter with a default gateway (where the system tells), then one whose name is not a virtual network's, then
 * 192.168.x.x (home routers) before 10.x.x.x before 172.16-31.x.x (the range WSL and Docker take).
 */
export function rankAddresses(found: readonly { name: string; address: string; gateway?: boolean }[]): string[] {
  const prefix = (a: string) => (a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : a.startsWith('172.') ? 2 : 3);
  const score = (n: { name: string; address: string; gateway?: boolean }) => (n.gateway === false ? 20 : 0) + (VIRTUAL_ADAPTER.test(n.name) ? 10 : 0) + prefix(n.address);
  return [...found].sort((a, b) => score(a) - score(b)).map((n) => n.address).filter((a, i, all) => all.indexOf(a) === i);
}

/**
 * Whether a Host header names this machine on the port (against DNS rebinding): `localhost`, a loopback address or one of
 * the machine's own addresses, with the port.
 */
export function hostAllowed(host: string | undefined, ownAddresses: readonly string[], port: number): boolean {
  if (host === undefined) return false;
  const m = /^(\[[0-9a-f:.]+\]|[^:[\]]+):(\d+)$/iu.exec(host.trim());
  if (!m || Number(m[2]) !== port) return false;
  const name = m[1]!.replace(/^\[|\]$/gu, '').toLowerCase();
  return name === 'localhost' || name === '127.0.0.1' || name === '::1' || ownAddresses.includes(name);
}

/** SHA-256 hex of a key: what the home file keeps (`keyHash`). */
export function keyHash(key: string): string {
  return createHash('sha256').update(key, 'utf8').digest('hex');
}

/** Why a call's signature was refused, or `ok` (SEC-07). */
export type CallCheck = 'ok' | 'bad-sig' | 'stale' | 'replay';

/**
 * Nonces seen within the signing window: a call's nonce is taken once. Old ones are forgotten; a full book refuses (it
 * fails closed), which only a flood of correctly signed calls can cause.
 */
export class NonceBook {
  private readonly seen = new Map<string, number>();

  constructor(private readonly max = 10_000) {}

  /** Takes the nonce if it was not seen in the window. */
  fresh(nonce: string, now: number): boolean {
    for (const [n, until] of this.seen) if (until < now) this.seen.delete(n);
    if (this.seen.has(nonce) || this.seen.size >= this.max) return false;
    this.seen.set(nonce, now + 2 * SIGN_WINDOW_MS);
    return true;
  }
}

const header = (headers: Record<string, string | string[] | undefined>, name: string) => {
  const v = headers[name];
  return typeof v === 'string' ? v : undefined;
};

/** Whether a call carries a time, a nonce and a signature of the right shape: checked before its body is read. */
export function callShaped(headers: Record<string, string | string[] | undefined>): boolean {
  const time = header(headers, 'x-pianor-time');
  const sig = header(headers, 'x-pianor-sig');
  return time !== undefined && /^\d{1,15}$/u.test(time) && isNonce(header(headers, 'x-pianor-nonce')) && sig !== undefined && /^[0-9a-f]{64}$/u.test(sig);
}

/**
 * A call to the home port against the stored key hash (SEC-07): the signature first (in constant time), then the time
 * window, then the nonce, so unsigned calls never fill the nonce book.
 */
export function verifyCall(headers: Record<string, string | string[] | undefined>, method: string, path: string, body: Uint8Array, stored: string | undefined, now: number, nonces: NonceBook): CallCheck {
  if (stored === undefined || !/^[0-9a-f]{64}$/u.test(stored) || !callShaped(headers)) return 'bad-sig';
  const nonce = header(headers, 'x-pianor-nonce')!;
  const sig = header(headers, 'x-pianor-sig')!;
  const time = Number(header(headers, 'x-pianor-time'));
  const expected = sign(Buffer.from(stored, 'hex'), requestBase(method, path, time, nonce, body));
  if (!timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(sig, 'hex'))) return 'bad-sig';
  if (Math.abs(now - time) > SIGN_WINDOW_MS) return 'stale';
  return nonces.fresh(nonce, now) ? 'ok' : 'replay';
}

/**
 * A call against every paired phone's key hash (SEC-09): the first hash whose signature holds decides (time window, nonce);
 * a signature that holds under none is `bad-sig`. A hash that does not sign the call never touches the nonce book.
 */
export function verifyAny(headers: Record<string, string | string[] | undefined>, method: string, path: string, body: Uint8Array, hashes: readonly string[], now: number, nonces: NonceBook): { check: CallCheck; hash?: string } {
  for (const hash of hashes) {
    const check = verifyCall(headers, method, path, body, hash, now, nonces);
    if (check !== 'bad-sig') return { check, hash };
  }
  return { check: 'bad-sig' };
}

/** `preSigned` under any paired phone's key hash. */
export function preSignedAny(headers: Record<string, string | string[] | undefined>, method: string, path: string, hashes: readonly string[], now: number): boolean {
  return hashes.some((hash) => preSigned(headers, method, path, hash, now));
}

/** A pairing's owner as the game sends it: the power user's profile id and name, plain text. */
export function parsePairAsk(text: string | null): { owner: string; name: string } | null {
  let value: unknown;
  try {
    value = JSON.parse(text ?? '');
  } catch {
    return null;
  }
  const { owner, name } = (value ?? {}) as { owner?: unknown; name?: unknown };
  const plain = (v: unknown, max: number) => typeof v === 'string' && v.length >= 1 && v.length <= max && ![...v].some((c) => c < ' ' || c === '\u007f');
  return plain(owner, 64) && plain(name, 40) ? { owner: owner as string, name: name as string } : null;
}

/**
 * Before a large body is read (a photo, SEC-14): the `X-Pianor-Pre` signature over an empty body, under the stored key and
 * in the time window. A device without the key never gets the laptop to hold more than `MAX_BODY`; `verifyCall` still
 * checks the whole call and its nonce once the body is in.
 */
export function preSigned(headers: Record<string, string | string[] | undefined>, method: string, path: string, stored: string | undefined, now: number): boolean {
  const pre = header(headers, 'x-pianor-pre');
  if (stored === undefined || !/^[0-9a-f]{64}$/u.test(stored) || !callShaped(headers) || pre === undefined || !/^[0-9a-f]{64}$/u.test(pre)) return false;
  const time = Number(header(headers, 'x-pianor-time'));
  const expected = sign(Buffer.from(stored, 'hex'), requestBase(method, path, time, header(headers, 'x-pianor-nonce')!, ''));
  return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(pre, 'hex')) && Math.abs(now - time) <= SIGN_WINDOW_MS;
}

/** Counts wrong keys in a row; after `WRONG_KEYS` the port answers nothing for `PAUSE_MS`. The clock is injected. */
export class WrongKeyGate {
  private wrong = 0;
  private until = 0;

  constructor(private readonly now: () => number) {}

  paused(): boolean {
    return this.now() < this.until;
  }

  /** A call with a wrong or missing key. */
  miss(): void {
    this.wrong++;
    if (this.wrong >= WRONG_KEYS) {
      this.wrong = 0;
      this.until = this.now() + PAUSE_MS;
    }
  }

  /** A call with the right key: the count starts over. */
  hit(): void {
    this.wrong = 0;
  }
}

/** What a write of the book must look like: a JSON object with the `rev` it was read at and the `errands` object. */
export function parseBookWrite(text: string): { rev: number; errands: Record<string, unknown> } | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { rev, errands } = value as Record<string, unknown>;
  if (typeof rev !== 'number' || !Number.isInteger(rev) || rev < 0) return null;
  if (typeof errands !== 'object' || errands === null || Array.isArray(errands)) return null;
  return { rev, errands: errands as Record<string, unknown> };
}

/**
 * Whether a request comes from a page of this same origin, or from no page at all: an `Origin` header must be `http://` and
 * the request's own Host, and a `Sec-Fetch-Site` must be `same-origin` or `none`. A page of another site or another local
 * port gets nothing, even where a preflight was answered.
 */
/**
 * A top-level open of one of the page's own files (not a call): another site may open the page, as the errand manager on the
 * game's port does (SEC-11), since the page holds nothing a site can read and cannot be framed (`frame-ancestors 'self'`).
 */
export function pageOpened(headers: Record<string, string | string[] | undefined>, method: string | undefined, path: string): boolean {
  return (method === 'GET' || method === 'HEAD') && !path.startsWith('/api/')
    && headers['sec-fetch-mode'] === 'navigate' && headers['sec-fetch-dest'] === 'document' && headers['origin'] === undefined;
}

export function sameOrigin(headers: Record<string, string | string[] | undefined>): boolean {
  const origin = headers['origin'];
  if (origin !== undefined && origin !== `http://${String(headers['host'])}`) return false;
  const site = headers['sec-fetch-site'];
  return site === undefined || site === 'same-origin' || site === 'none';
}
