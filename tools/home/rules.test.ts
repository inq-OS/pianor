import { describe, expect, it } from 'vitest';
import { emptyBook, setPlayers, type ErrandBook } from '../../src/core/errands/errands';
import { macKey, requestBase, sign } from '../../src/io/home/sign';
import { MAX_BODY, NonceBook, PAUSE_MS, WrongKeyGate, hostAllowed, isPrivateAddress, keyHash, parsePairAsk, rankAddresses, pageOpened, parseBookWrite, preSignedAny, sameOrigin, verifyAny, verifyCall } from './rules';

describe('the home port rules (ft_Y_17 Security)', () => {
  // Covers ft_Y_17.AC2.
  it('ft_Y_17.AC2 private addresses only: loopback, 10/8, 172.16/12, 192.168/16, link-local, IPv6 local', () => {
    for (const a of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.20', '::ffff:192.168.1.20', '169.254.1.1', '::1', 'fd12::1', 'fe80::1']) {
      expect(isPrivateAddress(a), a).toBe(true);
    }
    for (const a of ['8.8.8.8', '172.32.0.1', '172.15.0.1', '192.169.0.1', '::ffff:8.8.8.8', '2001:db8::1', '300.1.1.1', '']) {
      expect(isPrivateAddress(a), a).toBe(false);
    }
  });

  // Covers ft_Y_17.AC9.
  it('ft_Y_17.AC9 a Host header must name this machine with the port (against DNS rebinding)', () => {
    const own = ['192.168.1.20'];
    expect(hostAllowed('192.168.1.20:4174', own, 4174)).toBe(true);
    expect(hostAllowed('localhost:4174', own, 4174)).toBe(true);
    expect(hostAllowed('[::1]:4174', own, 4174)).toBe(true);
    expect(hostAllowed('evil.example:4174', own, 4174)).toBe(false);
    expect(hostAllowed('192.168.1.20:80', own, 4174)).toBe(false);
    expect(hostAllowed('192.168.1.20', own, 4174)).toBe(false);
    expect(hostAllowed(undefined, own, 4174)).toBe(false);
  });

  it('keys are 32 hex digits, kept only as their SHA-256', () => {
    expect(keyHash('0123456789abcdef0123456789abcdef')).toMatch(/^[0-9a-f]{64}$/);
  });

  // Covers ft_Y_17.AC9.
  it('ft_Y_17.AC9 five wrong keys in a row pause the port for a minute; a right key starts the count over', () => {
    let now = 0;
    const gate = new WrongKeyGate(() => now);
    for (let i = 0; i < 4; i++) gate.miss();
    gate.hit();
    for (let i = 0; i < 4; i++) gate.miss();
    expect(gate.paused()).toBe(false);
    gate.miss();
    expect(gate.paused()).toBe(true);
    now = PAUSE_MS - 1;
    expect(gate.paused()).toBe(true);
    now = PAUSE_MS;
    expect(gate.paused()).toBe(false);
  });

  it('a write of the book is an object with a whole rev and an errands object', () => {
    expect(parseBookWrite('{"rev":3,"errands":{"lists":[]}}')).toEqual({ rev: 3, errands: { lists: [] } });
    for (const bad of ['nope', 'null', '[]', '{"rev":1.5,"errands":{}}', '{"rev":-1,"errands":{}}', '{"rev":1,"errands":[]}', '{"rev":1}']) {
      expect(parseBookWrite(bad), bad).toBeNull();
    }
  });

  // Covers ft_Y_17.AC9.
  it('ft_Y_17.AC9 a call from a page of another origin (another site, another local port) is refused', () => {
    const host = 'localhost:4173';
    expect(sameOrigin({ host })).toBe(true);
    expect(sameOrigin({ host, origin: 'http://localhost:4173', 'sec-fetch-site': 'same-origin' })).toBe(true);
    expect(sameOrigin({ host, origin: 'http://localhost:9' })).toBe(false);
    expect(sameOrigin({ host, origin: 'https://evil.example' })).toBe(false);
    expect(sameOrigin({ host, 'sec-fetch-site': 'same-site' })).toBe(false);
    expect(sameOrigin({ host, 'sec-fetch-site': 'cross-site' })).toBe(false);
    const opened = { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' };
    expect(pageOpened(opened, 'GET', '/')).toBe(true);
    expect(pageOpened(opened, 'GET', '/api/book')).toBe(false);
    expect(pageOpened(opened, 'POST', '/')).toBe(false);
    expect(pageOpened({ ...opened, 'sec-fetch-dest': 'iframe' }, 'GET', '/')).toBe(false);
  });
});

describe('the book a write carries (ft_Y_17)', () => {
  it('ft_Y_17.AC2 a year of daily lists, with their coins and cash-ins, still fits one write', () => {
    let book: ErrandBook = { ...emptyBook(), players: setPlayersOk() };
    const words = 'x'.repeat(30), line = 'y'.repeat(60);
    for (let day = 0; day < 365; day++) {
      const id = `l${day}`;
      book = {
        ...book,
        lists: [...book.lists, {
          id, player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'errand-coins', count: 2 }, state: 'prized',
          errands: Array.from({ length: 4 }, (_, i) => ({ id: `e${i + 1}`, picture: 'bed' as const, words, line, state: 'confirmed' as const, lineOwed: false })),
        }],
        cashIns: [...book.cashIns, { id: `c${day}`, player: 'p1', item: { kind: 'errand-coins', count: 2 }, state: 'paid' }],
        history: [...book.history, { kind: 'granted', player: 'p1', ref: id, coins: 2, balance: 2 }, { kind: 'paid', player: 'p1', ref: `c${day}`, coins: 2, balance: 0 }],
      };
    }
    expect(JSON.stringify({ rev: 999_999, errands: book }).length).toBeLessThan(MAX_BODY);
  });
});

function setPlayersOk(): ErrandBook['players'] {
  const step = setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]);
  if (!step.ok) throw new Error(step.why);
  return step.book.players;
}


describe('signed calls on the home port (SEC-07)', () => {
  const key = '0123456789abcdef0123456789abcdef';
  const stored = keyHash(key);
  const T = 946684800000;
  const headers = (over: Record<string, string> = {}, body = '', time = T, nonce = 'a'.repeat(32), method = 'PUT', path = '/api/book') => ({
    'x-pianor-time': String(time), 'x-pianor-nonce': nonce, 'x-pianor-sig': sign(macKey(key), requestBase(method, path, time, nonce, body)), ...over,
  });

  it('a call signed with the key passes once; the same nonce again does not', () => {
    const nonces = new NonceBook();
    expect(verifyCall(headers({}, '{"a":1}'), 'PUT', '/api/book', Buffer.from('{"a":1}'), stored, T, nonces)).toBe('ok');
    expect(verifyCall(headers({}, '{"a":1}'), 'PUT', '/api/book', Buffer.from('{"a":1}'), stored, T, nonces)).toBe('replay');
  });

  it('a changed body, method or path, another key, a missing header or a time out of the window fails', () => {
    const v = (h: Record<string, string>, body = '{"a":1}', method = 'PUT', path = '/api/book', now = T) => verifyCall(h, method, path, Buffer.from(body), stored, now, new NonceBook());
    expect(v(headers({}, '{"a":1}'), '{"a":2}')).toBe('bad-sig');
    expect(v(headers({}, '{"a":1}'), '{"a":1}', 'GET')).toBe('bad-sig');
    expect(v(headers({}, '{"a":1}'), '{"a":1}', 'PUT', '/api/other')).toBe('bad-sig');
    expect(v(headers({ 'x-pianor-sig': sign(macKey('f'.repeat(32)), requestBase('PUT', '/api/book', T, 'a'.repeat(32), '{"a":1}')) }))).toBe('bad-sig');
    expect(v({ 'x-pianor-time': String(T), 'x-pianor-nonce': 'a'.repeat(32) })).toBe('bad-sig');
    expect(v(headers({}, '{"a":1}'), '{"a":1}', 'PUT', '/api/book', T + 60_001)).toBe('stale');
    expect(verifyCall(headers({}, '{"a":1}'), 'PUT', '/api/book', Buffer.from('{"a":1}'), undefined, T, new NonceBook())).toBe('bad-sig');
  });

  it('ft_Y_17.AC20 with several phones paired, a call signed by any one passes and names its key; none of them, bad-sig', () => {
    const others = [keyHash('f'.repeat(32)), keyHash('e'.repeat(32))];
    const nonces = new NonceBook();
    expect(verifyAny(headers({}, '{"a":1}'), 'PUT', '/api/book', Buffer.from('{"a":1}'), [...others, stored], T, nonces)).toEqual({ check: 'ok', hash: stored });
    expect(verifyAny(headers({}, '{"a":1}'), 'PUT', '/api/book', Buffer.from('{"a":1}'), [...others, stored], T, nonces)).toEqual({ check: 'replay', hash: stored });
    expect(verifyAny(headers({}, '{"a":1}', T, 'b'.repeat(32)), 'PUT', '/api/book', Buffer.from('{"a":1}'), others, T, nonces)).toEqual({ check: 'bad-sig' });
    expect(verifyAny(headers({}, '{"a":1}', T, 'c'.repeat(32)), 'PUT', '/api/book', Buffer.from('{"a":1}'), [], T, nonces)).toEqual({ check: 'bad-sig' });
    // a call refused for its key takes no nonce: the same call under the right key is still taken
    expect(verifyAny(headers({}, '{"a":1}', T, 'b'.repeat(32)), 'PUT', '/api/book', Buffer.from('{"a":1}'), [stored], T, nonces)).toEqual({ check: 'ok', hash: stored });
    const pre = { ...headers({}, '', T, 'd'.repeat(32), 'POST', '/api/photo'), 'x-pianor-pre': sign(macKey(key), requestBase('POST', '/api/photo', T, 'd'.repeat(32), '')) };
    expect(preSignedAny(pre, 'POST', '/api/photo', [...others, stored], T)).toBe(true);
    expect(preSignedAny(pre, 'POST', '/api/photo', others, T)).toBe(false);
  });

  it('ft_Y_17.AC20 a pairing names its owner: a profile id and a name, plain text of their lengths', () => {
    expect(parsePairAsk('{"owner":"p1","name":"Mom"}')).toEqual({ owner: 'p1', name: 'Mom' });
    for (const bad of [null, '', 'x', '{}', '{"owner":"","name":"M"}', '{"owner":"p1","name":"a\\nb"}', `{"owner":"p1","name":"${'n'.repeat(41)}"}`, '{"owner":1,"name":"M"}']) {
      expect(parsePairAsk(bad), String(bad)).toBeNull();
    }
  });

  it('the nonce book forgets nonces older than the window and refuses when full', () => {
    const book = new NonceBook(2);
    expect(book.fresh('1'.repeat(32), T)).toBe(true);
    expect(book.fresh('2'.repeat(32), T)).toBe(true);
    expect(book.fresh('3'.repeat(32), T)).toBe(false);
    // kept up to and including the last moment the window still takes it
    expect(book.fresh('1'.repeat(32), T + 2 * 60_000)).toBe(false);
    expect(book.fresh('3'.repeat(32), T + 2 * 60_001)).toBe(true);
    expect(book.fresh('1'.repeat(32), T + 2 * 60_001)).toBe(true);
  });
});

describe('the address the pairing code points at', () => {
  it('puts the home Wi-Fi first, before the virtual network of WSL or Hyper-V', () => {
    expect(rankAddresses([
      { name: 'vEthernet (WSL (Hyper-V firewall))', address: '172.29.176.1' },
      { name: 'Wi-Fi', address: '192.168.1.23' },
    ])).toEqual(['192.168.1.23', '172.29.176.1']);
    // an adapter the system says has no gateway goes last, whatever its name
    expect(rankAddresses([{ name: 'Ethernet 2', address: '192.168.56.1', gateway: false }, { name: 'Ethernet', address: '10.0.0.5', gateway: true }])).toEqual(['10.0.0.5', '192.168.56.1']);
    expect(rankAddresses([{ name: 'docker0', address: '172.17.0.1' }, { name: 'eth0', address: '10.1.2.3' }, { name: 'wlan0', address: '192.168.0.9' }])).toEqual(['192.168.0.9', '10.1.2.3', '172.17.0.1']);
    expect(rankAddresses([{ name: 'a', address: '10.0.0.1' }, { name: 'b', address: '10.0.0.1' }])).toEqual(['10.0.0.1']);
  });
});
