import type { ErrandBook, Refusal, Step } from '../../core/errands/errands';
import type { PairedPhone } from '../../core/errands/homeFile';
import { errandBookSchema } from '../../core/errands/errands';
import { encKey, open, seal } from './seal';
import { ANSWER_SIG_HEADER, NONCE_HEADER, PRE_SIG_HEADER, SIGN_WINDOW_MS, SIG_HEADER, TIME_HEADER, answerBase, macKey, newNonce, requestBase, sign } from './sign';

/**
 * Errands from home over HTTP (ft_Y_17): the game talks to its own server under `/home-api/` (with the `X-Pianor-Home`
 * header), the parent's page to the home port's `/api/book`, each call signed with the paired key and each answer checked
 * against the laptop's signature (SEC-07; the key itself never travels), and every body both ways sealed under the key
 * (SEC-08), so another device on the Wi-Fi reads nothing of the book. Both change the book only through a rule
 * of `core/errands`: read, apply, write with the `rev` read; a stale write reads again and applies the rule again.
 * The protocol: `tools/home/server.ts`.
 */

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export type Who = { readonly kind: 'game' } | { readonly kind: 'parent'; readonly key: string };

/** Why a call gave nothing: Pianor not running or the network gone, a phone not (or no longer) paired, the port paused, a server without the helper. */
export type Trouble = 'offline' | 'not-paired' | 'paused' | 'unavailable' | 'busy' | 'public-network';
export type Got<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly why: Trouble };
/** Whose phone this is, as the laptop says (SEC-09): the power user it was paired for; empty for one paired before owners. */
export interface PhoneOwner { readonly owner: string; readonly name: string }
export type BookRead = { readonly ok: true; readonly rev: number; readonly book: ErrandBook; readonly me?: PhoneOwner } | { readonly ok: false; readonly why: Trouble | 'broken' };
export type Changed = { readonly ok: true } | { readonly ok: false; readonly why: Trouble | Refusal | 'broken' };

export interface HomeStatus {
  readonly on: boolean;
  readonly paired: boolean;
  readonly homePort: number;
  /** The laptop's private addresses: the pairing code points the phone at the first. */
  readonly addresses: readonly string[];
  /** The paired phones, each with its owner (SEC-09); an older server sends none. */
  readonly phones?: readonly PairedPhone[];
}

/** What the laptop did with a sheet photo (ft_Y_18 step 2): queued, with how many from the phone wait, or why not. */
export type PhotoAnswer = { readonly ok: true; readonly waiting: number } | { readonly ok: false; readonly why: 'kind' | 'large' | 'pixels' | 'full' | 'failed' };

export interface HomeClient {
  readBook(): Promise<BookRead>;
  /** Applies `rule` to the current book and writes it; tries again (a few times) when someone wrote in between. */
  change(rule: (book: ErrandBook) => Step): Promise<Changed>;
  /** The game only. */
  status(): Promise<Got<HomeStatus>>;
  setHelper(on: boolean): Promise<Got<HomeStatus>>;
  /** A new pairing key for a phone of this power user; the phones paired before stay paired (SEC-09). */
  pair(owner: { readonly owner: string; readonly name: string }): Promise<Got<string>>;
  /** One phone unpaired by its id, or every phone (and the coin record) with `all`. */
  unpair(which: { readonly id: string } | { readonly all: true }): Promise<Got<HomeStatus>>;
  /** The parent's page only: a sheet photo (base64 JPEG or PNG) for the manager's queue; a laptop that reads no photos answers `unavailable`. */
  sendPhoto(title: string, data: string): Promise<Got<PhotoAnswer>>;
  /** The security log since the errand manager last looked: refused calls and new codes (SEC-15); this is a look. */
  look(): Promise<Got<{ refused: number; paired: number }>>;
}

function trouble(status: number): Trouble {
  if (status === 401) return 'not-paired';
  if (status === 429) return 'paused';
  if (status === 409) return 'busy';
  // the Windows release will not open the home port on a network Windows calls Public (SEC-19)
  if (status === 412) return 'public-network';
  return 'unavailable';
}

/** `base` is the server's address ('' for the page's own origin). */
export function createHomeClient(who: Who, fetch: Fetch = globalThis.fetch.bind(globalThis), base = '', now: () => number = Date.now): HomeClient {
  const bookPath = who.kind === 'game' ? '/home-api/book' : '/api/book';
  const key = who.kind === 'parent' ? macKey(who.key) : null;
  const sealKey = key ? encKey(key) : null;
  /** The laptop's clock minus this phone's, learnt from a refused call, so a phone with its clock off can still sign. */
  let offset = 0;

  async function once(url: string, path: string, init: RequestInit): Promise<{ res: Response; text: string; nonce: string } | null> {
    let body = typeof init.body === 'string' ? init.body : '';
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    const nonce = newNonce();
    if (key && sealKey) {
      if (body !== '') {
        body = seal(sealKey, body);
        headers['Content-Type'] = 'text/plain';
      }
      const time = now() + offset;
      headers[TIME_HEADER] = String(time);
      headers[NONCE_HEADER] = nonce;
      headers[SIG_HEADER] = sign(key, requestBase(init.method ?? 'GET', path, time, nonce, body));
      // a photo is larger than the laptop takes unsigned: the key's signature over no body comes first (SEC-14)
      if (path === '/api/photo') headers[PRE_SIG_HEADER] = sign(key, requestBase(init.method ?? 'GET', path, time, nonce, ''));
    } else headers['X-Pianor-Home'] = '1';
    try {
      const res = await fetch(url, { ...init, headers, ...(init.body === undefined ? {} : { body }) });
      return { res, text: await res.text(), nonce };
    } catch {
      return null;
    }
  }

  async function call<T>(path: string, init: RequestInit = {}): Promise<Got<T>> {
    const url = `${base}${path}`;
    let got = await once(url, path, init);
    if (!got) return { ok: false, why: 'offline' };
    const laptopTime = Number(got.res.headers.get(TIME_HEADER));
    if (key && got.res.status === 401 && Number.isFinite(laptopTime) && laptopTime > 0 && Math.abs(laptopTime - (now() + offset)) > SIGN_WINDOW_MS) {
      // refused and this phone's clock is off by more than the window: sign once more with the laptop's time
      offset = laptopTime - now();
      got = await once(url, path, init);
      if (!got) return { ok: false, why: 'offline' };
    }
    const { res, text, nonce } = got;
    // an answer not signed with the key is not from the laptop (SEC-07): nothing in it is used
    if (key && res.status !== 401 && res.status !== 429 && res.headers.get(ANSWER_SIG_HEADER) !== sign(key, answerBase(res.status, nonce, text))) return { ok: false, why: 'unavailable' };
    if (!res.ok) return { ok: false, why: trouble(res.status) };
    // a signed answer's body is sealed (SEC-08): one that does not open is not used
    const plain = sealKey ? open(sealKey, text) : text;
    if (plain === null) return { ok: false, why: 'unavailable' };
    try {
      return { ok: true, value: JSON.parse(plain) as T };
    } catch {
      return { ok: false, why: 'unavailable' };
    }
  }

  async function readBook(): Promise<BookRead> {
    const got = await call<{ rev: number; errands: unknown; me?: { owner?: unknown; name?: unknown } }>(bookPath);
    if (!got.ok) return got;
    const parsed = errandBookSchema.safeParse(got.value.errands);
    if (!parsed.success) return { ok: false, why: 'broken' };
    const me = got.value.me;
    const owner = typeof me?.owner === 'string' && typeof me.name === 'string' ? { owner: me.owner.slice(0, 64), name: me.name.slice(0, 40) } : undefined;
    return { ok: true, rev: got.value.rev, book: parsed.data, ...(owner ? { me: owner } : {}) };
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
        const wrote = await call<{ rev: number }>(bookPath, { ...json({ rev: read.rev, errands: step.book }), method: 'PUT' });
        if (wrote.ok) return { ok: true };
        if (wrote.why !== 'busy') return wrote;
      }
      return { ok: false, why: 'busy' };
    },
    sendPhoto: (title, data) => call<PhotoAnswer>('/api/photo', json({ title, data })),
    status: () => call<HomeStatus>('/home-api/status'),
    setHelper: (on) => call<HomeStatus>('/home-api/helper', json({ on })),
    look: () => call<{ refused: number; paired: number }>('/home-api/look', json({})),
    unpair: (which) => call<HomeStatus>('/home-api/unpair', json(which)),
    async pair(owner) {
      const got = await call<{ key: string }>('/home-api/pair', json({ owner: owner.owner, name: owner.name }));
      return got.ok ? { ok: true, value: got.value.key } : got;
    },
  };
}
