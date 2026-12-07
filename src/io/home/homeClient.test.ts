import { describe, expect, it } from 'vitest';
import { emptyBook, setCoinCents } from '../../core/errands/errands';
import { createHomeClient, type Fetch } from './homeClient';
import { encKey, open, seal } from './seal';
import { ANSWER_SIG_HEADER, NONCE_HEADER, SIG_HEADER, TIME_HEADER, answerBase, macKey, requestBase, sign } from './sign';

const KEY = 'k'.repeat(32);

/**
 * A pretend server: the book at a rev, answering as tools/home/server.ts does; a call signed with KEY (at the server's
 * clock, `clock`) gets a signed answer with a sealed body (SEC-08), any other parent call 401 with the server's time.
 */
const SEAL = encKey(macKey(KEY));

function fakeServer(start = 0, clock = 1000) {
  const state = { rev: start, errands: emptyBook(), calls: [] as { url: string; method: string; headers: Record<string, string>; body?: string }[] };
  const fetch: Fetch = (url, init = {}) => {
    const method = init.method ?? 'GET';
    const headers = (init.headers ?? {}) as Record<string, string>;
    const raw = typeof init.body === 'string' ? init.body : '';
    state.calls.push({ url, method, headers, ...(raw === '' ? {} : { body: raw }) });
    const signed = headers[SIG_HEADER] !== undefined;
    const nonce = headers[NONCE_HEADER] ?? '';
    const answer = (status: number, body?: unknown) => {
      const plain = body === undefined ? '' : JSON.stringify(body);
      const text = signed && plain !== '' ? seal(SEAL, plain) : plain;
      const out: Record<string, string> = signed ? { [ANSWER_SIG_HEADER]: sign(macKey(KEY), answerBase(status, nonce, text)) } : {};
      return Promise.resolve(new Response(text === '' ? null : text, { status, headers: out }));
    };
    if (signed) {
      const path = url.replace(/^https?:\/\/[^/]+/u, '');
      const time = Number(headers[TIME_HEADER]);
      const good = headers[SIG_HEADER] === sign(macKey(KEY), requestBase(method, path, time, nonce, raw));
      if (!good || Math.abs(time - clock) > 60_000) return Promise.resolve(new Response(null, { status: 401, headers: { [TIME_HEADER]: String(clock) } }));
    }
    const sentText = signed && raw !== '' ? open(SEAL, raw) : raw;
    if (sentText === null) return answer(400);
    if (url.endsWith('/book') && method === 'GET') return answer(200, { rev: state.rev, errands: state.errands });
    if (url.endsWith('/book') && method === 'PUT') {
      const sent = JSON.parse(sentText) as { rev: number; errands: typeof state.errands };
      if (sent.rev !== state.rev) return answer(409, { rev: state.rev });
      state.rev++;
      state.errands = sent.errands;
      return answer(200, { rev: state.rev });
    }
    if (url.endsWith('/status')) return answer(200, { on: false, paired: false, homePort: 4174, addresses: ['192.168.1.5'] });
    if (url.endsWith('/pair')) return answer(200, { key: 'a'.repeat(32) });
    return answer(404);
  };
  return { state, fetch };
}

describe('the home client (ft_Y_17)', () => {
  it('the game calls /home-api/ with its header; the parent page signs its /api/book calls and never sends the key (SEC-07)', async () => {
    const server = fakeServer();
    await createHomeClient({ kind: 'game' }, server.fetch).readBook();
    expect(await createHomeClient({ kind: 'parent', key: KEY }, server.fetch, '', () => 1000).readBook()).toMatchObject({ ok: true, rev: 0 });
    expect(server.state.calls.map((c) => [c.url, Object.keys(c.headers).sort()])).toEqual([
      ['/home-api/book', ['X-Pianor-Home']],
      ['/api/book', [NONCE_HEADER, SIG_HEADER, TIME_HEADER]],
    ]);
    expect(JSON.stringify(server.state.calls)).not.toContain(KEY);
  });

  it('a phone whose clock is off signs once more with the laptop\'s time (SEC-07)', async () => {
    const server = fakeServer(0, 10_000_000);
    expect(await createHomeClient({ kind: 'parent', key: KEY }, server.fetch, '', () => 1000).readBook()).toMatchObject({ ok: true });
    expect(server.state.calls).toHaveLength(2);
  });

  it('a wrong key with the clock right is asked once, not twice: one miss on the laptop\'s count (SEC-07)', async () => {
    const server = fakeServer(0, 1000);
    expect(await createHomeClient({ kind: 'parent', key: 'f'.repeat(32) }, server.fetch, '', () => 1000).readBook()).toEqual({ ok: false, why: 'not-paired' });
    expect(server.state.calls).toHaveLength(1);
  });

  it('the parent page seals what it writes and opens what it reads: no book in plain text on the Wi-Fi (SEC-08)', async () => {
    const server = fakeServer();
    const client = createHomeClient({ kind: 'parent', key: KEY }, server.fetch, '', () => 1000);
    expect(await client.change((book) => setCoinCents(book, 100))).toEqual({ ok: true });
    const put = server.state.calls.find((c) => c.method === 'PUT');
    expect(put?.body).toMatch(/^[A-Za-z0-9+/]+=*$/u);
    expect(put?.body).not.toContain('coinCents');
    expect(server.state.errands.coinCents).toBe(100);
    expect(await client.readBook()).toMatchObject({ ok: true, book: { coinCents: 100 } });
  });

  it('a signed answer whose body does not open is not used (SEC-08)', async () => {
    const text = JSON.stringify({ rev: 0, errands: emptyBook() });
    const plain: Fetch = (_url, init = {}) => {
      const nonce = ((init.headers ?? {}) as Record<string, string>)[NONCE_HEADER] ?? '';
      return Promise.resolve(new Response(text, { status: 200, headers: { [ANSWER_SIG_HEADER]: sign(macKey(KEY), answerBase(200, nonce, text)) } }));
    };
    expect(await createHomeClient({ kind: 'parent', key: KEY }, plain).readBook()).toEqual({ ok: false, why: 'unavailable' });
  });

  it('an answer not signed with the key is not used: it is not the laptop (SEC-07)', async () => {
    const forged: Fetch = () => Promise.resolve(new Response(JSON.stringify({ rev: 0, errands: emptyBook() }), { status: 200 }));
    expect(await createHomeClient({ kind: 'parent', key: KEY }, forged).readBook()).toEqual({ ok: false, why: 'unavailable' });
  });

  it('a change reads, applies a rule and writes; a stale write reads again and applies it again', async () => {
    const server = fakeServer(3);
    const client = createHomeClient({ kind: 'game' }, server.fetch);
    let first = true;
    const result = await client.change((book) => {
      if (first) {
        first = false;
        server.state.rev = 4; // someone else wrote meanwhile
      }
      return setCoinCents(book, 100);
    });
    expect(result).toEqual({ ok: true });
    expect(server.state.errands.coinCents).toBe(100);
    expect(server.state.calls.filter((c) => c.method === 'PUT')).toHaveLength(2);
  });

  it('a rule that refuses writes nothing and says why', async () => {
    const server = fakeServer();
    const result = await createHomeClient({ kind: 'game' }, server.fetch).change((book) => setCoinCents(book, 0));
    expect(result).toEqual({ ok: false, why: 'bad-value' });
    expect(server.state.calls.some((c) => c.method === 'PUT')).toBe(false);
  });

  it('a status the server cannot give (no helper on this server, Pianor not running) is a reason, not a throw', async () => {
    const down: Fetch = () => Promise.reject(new TypeError('failed to fetch'));
    expect(await createHomeClient({ kind: 'game' }, down).readBook()).toEqual({ ok: false, why: 'offline' });
    const answer = (status: number): Fetch => () => Promise.resolve(new Response(null, { status }));
    expect(await createHomeClient({ kind: 'parent', key: 'x' }, answer(401)).readBook()).toEqual({ ok: false, why: 'not-paired' });
    expect(await createHomeClient({ kind: 'parent', key: 'x' }, answer(429)).readBook()).toEqual({ ok: false, why: 'paused' });
    expect(await createHomeClient({ kind: 'game' }, answer(404)).status()).toEqual({ ok: false, why: 'unavailable' });
    // SEC-19: the Windows release keeps the port shut on a network Windows calls Public
    expect(await createHomeClient({ kind: 'game' }, answer(412)).setHelper(true)).toEqual({ ok: false, why: 'public-network' });
  });

  it('the game reads the status, turns the helper on and makes a pairing key', async () => {
    const server = fakeServer();
    const client = createHomeClient({ kind: 'game' }, server.fetch);
    expect(await client.status()).toEqual({ ok: true, value: { on: false, paired: false, homePort: 4174, addresses: ['192.168.1.5'] } });
    expect(await client.pair({ owner: 'p1', name: 'Mom' })).toEqual({ ok: true, value: 'a'.repeat(32) });
    expect(server.state.calls.at(-1)).toMatchObject({ url: '/home-api/pair', method: 'POST' });
    await client.setHelper(true);
    expect(server.state.calls.at(-1)).toMatchObject({ url: '/home-api/helper', method: 'POST' });
  });
});
