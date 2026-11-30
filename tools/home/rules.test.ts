import { describe, expect, it } from 'vitest';
import { emptyBook, setPlayers, type ErrandBook } from '../../src/core/errands/errands';
import { MAX_BODY, PAUSE_MS, WrongKeyGate, hostAllowed, isPrivateAddress, keyHash, keyMatches, parseBookWrite, sameOrigin } from './rules';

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

  it('keys are 32 hex digits, kept only as their SHA-256 and compared in constant time', () => {
    const key = '0123456789abcdef0123456789abcdef';
    expect(keyHash(key)).toMatch(/^[0-9a-f]{64}$/);
    expect(keyMatches(key, keyHash(key))).toBe(true);
    expect(keyMatches('f'.repeat(32), keyHash(key))).toBe(false);
    expect(keyMatches(key.toUpperCase(), keyHash(key.toUpperCase()))).toBe(false);
    expect(keyMatches(undefined, keyHash(key))).toBe(false);
    expect(keyMatches(key, undefined)).toBe(false);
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

