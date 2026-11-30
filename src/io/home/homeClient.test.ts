import { describe, expect, it } from 'vitest';
import { emptyBook, setCoinCents } from '../../core/errands/errands';
import { createHomeClient, type Fetch } from './homeClient';

/** A pretend server: the book at a rev, answering as tools/home/server.ts does. */
function fakeServer(start = 0) {
  const state = { rev: start, errands: emptyBook(), calls: [] as { url: string; method: string; headers: Record<string, string> }[] };
  const fetch: Fetch = (url, init = {}) => {
    const method = init.method ?? 'GET';
    const headers = (init.headers ?? {}) as Record<string, string>;
    state.calls.push({ url, method, headers });
    const answer = (status: number, body?: unknown) => Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status }));
    if (url.endsWith('/book') && method === 'GET') return answer(200, { rev: state.rev, errands: state.errands });
    if (url.endsWith('/book') && method === 'PUT') {
      const sent = JSON.parse(init.body as string) as { rev: number; errands: typeof state.errands };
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
  it('the game calls /home-api/ with its header; the parent page calls /api/book with the key', async () => {
    const server = fakeServer();
    await createHomeClient({ kind: 'game' }, server.fetch).readBook();
    await createHomeClient({ kind: 'parent', key: 'k'.repeat(32) }, server.fetch).readBook();
    expect(server.state.calls.map((c) => [c.url, c.headers])).toEqual([
      ['/home-api/book', { 'X-Pianor-Home': '1' }],
      ['/api/book', { 'X-Pianor-Key': 'k'.repeat(32) }],
    ]);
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
  });

  it('the game reads the status, turns the helper on and makes a pairing key', async () => {
    const server = fakeServer();
    const client = createHomeClient({ kind: 'game' }, server.fetch);
    expect(await client.status()).toEqual({ ok: true, value: { on: false, paired: false, homePort: 4174, addresses: ['192.168.1.5'] } });
    expect(await client.pair()).toEqual({ ok: true, value: 'a'.repeat(32) });
    await client.setHelper(true);
    expect(server.state.calls.at(-1)).toMatchObject({ url: '/home-api/helper', method: 'POST' });
  });
});
