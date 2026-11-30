import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * The home port's rules (ft_Y_17, Security in its feature file), shared by the Node server (`server.ts`); the Windows
 * launcher (`tools/release/windows/pianor.ps1`) has the same rules in PowerShell, and `protocol.test.ts` holds both to them.
 * Node only, no I/O.
 */

/**
 * Largest request body the home port and the game's home calls take (Security: 1 MB). A write carries the whole book, which
 * keeps every list, cash-in and coin line: about 380 KB after a year of daily lists. AX-3 provisional (TODO(architect) in ft_Y_17).
 */
export const MAX_BODY = 1024 * 1024;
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

/** A sent key against the stored hash, in constant time. No stored hash (never paired) matches nothing. */
export function keyMatches(sent: string | undefined, stored: string | undefined): boolean {
  if (sent === undefined || stored === undefined || !/^[0-9a-f]{32}$/u.test(sent)) return false;
  return timingSafeEqual(Buffer.from(keyHash(sent), 'hex'), Buffer.from(stored, 'hex'));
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
export function sameOrigin(headers: Record<string, string | string[] | undefined>): boolean {
  const origin = headers['origin'];
  if (origin !== undefined && origin !== `http://${String(headers['host'])}`) return false;
  const site = headers['sec-fetch-site'];
  return site === undefined || site === 'same-origin' || site === 'none';
}
