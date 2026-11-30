import type { ErrandBook, Refusal, Step } from '../../core/errands/errands';
import { errandBookSchema } from '../../core/errands/errands';

/**
 * Errands from home over HTTP (ft_Y_17): the game talks to its own server under `/home-api/` (with the `X-Pianor-Home`
 * header), the parent's page to the home port's `/api/book` (with the paired key). Both change the book only through a rule
 * of `core/errands`: read, apply, write with the `rev` read; a stale write reads again and applies the rule again.
 * The protocol: `tools/home/server.ts`.
 */

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export type Who = { readonly kind: 'game' } | { readonly kind: 'parent'; readonly key: string };

/** Why a call gave nothing: Pianor not running or the network gone, a phone not (or no longer) paired, the port paused, a server without the helper. */
export type Trouble = 'offline' | 'not-paired' | 'paused' | 'unavailable' | 'busy';
export type Got<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly why: Trouble };
export type BookRead = { readonly ok: true; readonly rev: number; readonly book: ErrandBook } | { readonly ok: false; readonly why: Trouble | 'broken' };
export type Changed = { readonly ok: true } | { readonly ok: false; readonly why: Trouble | Refusal | 'broken' };

export interface HomeStatus {
  readonly on: boolean;
  readonly paired: boolean;
  readonly homePort: number;
  /** The laptop's private addresses: the pairing code points the phone at the first. */
  readonly addresses: readonly string[];
}

export interface HomeClient {
  readBook(): Promise<BookRead>;
  /** Applies `rule` to the current book and writes it; tries again (a few times) when someone wrote in between. */
  change(rule: (book: ErrandBook) => Step): Promise<Changed>;
  /** The game only. */
  status(): Promise<Got<HomeStatus>>;
  setHelper(on: boolean): Promise<Got<HomeStatus>>;
  /** A new pairing key: every phone paired before is unpaired. */
  pair(): Promise<Got<string>>;
}

function trouble(status: number): Trouble {
  if (status === 401) return 'not-paired';
  if (status === 429) return 'paused';
  if (status === 409) return 'busy';
  return 'unavailable';
}

/** `base` is the server's address ('' for the page's own origin). */
export function createHomeClient(who: Who, fetch: Fetch = globalThis.fetch.bind(globalThis), base = ''): HomeClient {
  const headers: Record<string, string> = who.kind === 'game' ? { 'X-Pianor-Home': '1' } : { 'X-Pianor-Key': who.key };
  const bookUrl = `${base}${who.kind === 'game' ? '/home-api/book' : '/api/book'}`;

  async function call<T>(url: string, init: RequestInit = {}): Promise<Got<T>> {
    let res: Response;
    try {
      res = await fetch(url, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) } });
    } catch {
      return { ok: false, why: 'offline' };
    }
    if (!res.ok) return { ok: false, why: trouble(res.status) };
    try {
      return { ok: true, value: (await res.json()) as T };
    } catch {
      return { ok: false, why: 'unavailable' };
    }
  }

  async function readBook(): Promise<BookRead> {
    const got = await call<{ rev: number; errands: unknown }>(bookUrl);
    if (!got.ok) return got;
    const parsed = errandBookSchema.safeParse(got.value.errands);
    return parsed.success ? { ok: true, rev: got.value.rev, book: parsed.data } : { ok: false, why: 'broken' };
  }

  const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

  return {
    readBook,
    async change(rule) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const read = await readBook();
        if (!read.ok) return read;
        const step = rule(read.book);
        if (!step.ok) return step;
        const wrote = await call<{ rev: number }>(bookUrl, { ...json({ rev: read.rev, errands: step.book }), method: 'PUT' });
        if (wrote.ok) return { ok: true };
        if (wrote.why !== 'busy') return wrote;
      }
      return { ok: false, why: 'busy' };
    },
    status: () => call<HomeStatus>(`${base}/home-api/status`),
    setHelper: (on) => call<HomeStatus>(`${base}/home-api/helper`, json({ on })),
    async pair() {
      const got = await call<{ key: string }>(`${base}/home-api/pair`, json({}));
      return got.ok ? { ok: true, value: got.value.key } : got;
    },
  };
}
