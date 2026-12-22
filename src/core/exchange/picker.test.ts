import { describe, expect, it } from 'vitest';
import { EXCHANGE_RULES } from './answer';
import { pickQuestions, pieceDues, weekPiece, pairsNeeded } from './picker';

const rules = { ...EXCHANGE_RULES };
const pairs = (piece: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${piece}@${i}`, piece }));

describe('the question picker (ft_1_21.AC24)', () => {
  it('ft_1_21.AC24 holds a visitor back while fewer than minPairs (three, d362) pairs can be asked', () => {
    expect(pickQuestions({ askable: pairs('a', 2), rules, seed: 'p|v|d' })).toBeNull();
    expect(pickQuestions({ askable: pairs('a', 3), rules, seed: 'p|v|d' })).toHaveLength(5);
  });

  it('ft_1_21.AC24 with fewer pairs than turns a pair comes back once, never twice in a row (d362)', () => {
    for (const n of [3, 4]) {
      for (const seed of ['1', '2', '3', '4', '5', '6', '7', '8']) {
        const q = pickQuestions({ askable: pairs('a', n), rules, seed })!;
        expect(q).toHaveLength(5);
        expect(new Set(q).size).toBe(n);
        for (const id of new Set(q)) expect(q.filter((x) => x === id).length).toBeLessThanOrEqual(2);
        for (let i = 1; i < q.length; i++) expect(q[i], `${seed} ${q.join(' ')}`).not.toBe(q[i - 1]);
      }
    }
  });

  it('ft_1_21.AC24 with enough pairs never asks one twice, and the same player, visitor and day draw the same', () => {
    const askable = [...pairs('a', 6), ...pairs('b', 6)];
    const one = pickQuestions({ askable, rules, seed: 'p|v|2000-01-10' })!;
    expect(new Set(one).size).toBe(5);
    expect(pickQuestions({ askable, rules, seed: 'p|v|2000-01-10' })).toEqual(one);
    const others = ['p|v|2000-01-11', 'p|w|2000-01-10', 'q|v|2000-01-10'].map((seed) => pickQuestions({ askable, rules, seed }));
    expect(others.some((o) => JSON.stringify(o) !== JSON.stringify(one))).toBe(true);
  });

  it('ft_1_21.AC24 at least half the questions come from the week\'s piece when it has enough pairs', () => {
    const askable = [...pairs('week', 4), ...pairs('old', 20)];
    for (const seed of ['1', '2', '3', '4', '5', '6']) {
      const q = pickQuestions({ askable, weekPiece: 'week', rules, seed })!;
      expect(q.filter((id) => id.startsWith('week@')).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('ft_1_21.AC24 a week\'s piece with too few pairs gives all it has, the rest from other pieces', () => {
    const q = pickQuestions({ askable: [...pairs('week', 1), ...pairs('old', 8)], weekPiece: 'week', rules, seed: 's' })!;
    expect(q).toContain('week@0');
    expect(q).toHaveLength(5);
  });

  it('ft_1_52.AC9 the week\'s pairs with mistakes are asked first, the most mistakes before fewer, in a full book and a thin one', () => {
    const mistakes = new Map([['week@4', 2], ['week@1', 5], ['old@0', 9]]);
    for (const askable of [[...pairs('week', 6), ...pairs('old', 8)], [...pairs('week', 2), { id: 'week@4', piece: 'week' }, ...pairs('old', 1)]]) {
      for (const seed of ['1', '2', '3', '4', '5', '6']) {
        const q = pickQuestions({ askable, weekPiece: 'week', mistakes, rules, seed })!;
        // another piece's mistakes wait for their own week
        expect(q.slice(0, 2)).toEqual(['week@1', 'week@4']);
        expect(q).toHaveLength(5);
        for (let i = 1; i < q.length; i++) expect(q[i]).not.toBe(q[i - 1]);
      }
    }
  });

  it('ft_1_52.AC9 with no mistakes the draw is as it was', () => {
    const askable = [...pairs('week', 6), ...pairs('old', 8)];
    for (const seed of ['1', '2', '3']) expect(pickQuestions({ askable, weekPiece: 'week', mistakes: new Map(), rules, seed })).toEqual(pickQuestions({ askable, weekPiece: 'week', rules, seed }));
  });

  it('ft_1_21.AC24 the week\'s piece is the assigned one due soonest, else the one played last', () => {
    expect(weekPiece({ due: { a: '2000-01-20', b: '2000-01-12', c: '2000-01-01' }, today: '2000-01-10', lastPlayed: 'z' })).toBe('b');
    expect(weekPiece({ due: { c: '2000-01-01' }, today: '2000-01-10', lastPlayed: 'z' })).toBe('z');
    expect(weekPiece({ due: {}, today: '2000-01-10' })).toBeUndefined();
  });

  it('ft_1_21.AC24 the piece in hand comes before any due day (program-concepts section 10)', () => {
    expect(weekPiece({ inHand: 'h', due: { b: '2000-01-12' }, today: '2000-01-10', lastPlayed: 'z' })).toBe('h');
    expect(weekPiece({ due: { b: '2000-01-12' }, today: '2000-01-10', lastPlayed: 'z' })).toBe('b');
  });

  it('ft_1_63 with tunables that make an exchange longer than twice its pairs, the visitor waits for more pairs', () => {
    const long = { ...rules, tokensToWin: 5, minPairs: 3 };
    expect(pairsNeeded(long)).toBe(5);
    expect(pickQuestions({ askable: pairs('a', 4), rules: long, seed: 's' })).toBeNull();
    expect(pickQuestions({ askable: pairs('a', 5), rules: long, seed: 's' })).toHaveLength(9);
    expect(pairsNeeded(rules)).toBe(3);
  });

  it('ft_1_21.AC24 the due days come from the piece nodes of the player\'s roads, the earliest not yet past kept', () => {
    const roads = [
      { plan: { nodes: [{ id: 'n1', kind: 'piece', ref: 'a' }, { id: 'n2', kind: 'lesson', ref: 'x' }, { id: 'n3', kind: 'piece', ref: 'b' }] }, due: { n1: '2000-01-20', n2: '2000-01-01' } },
      { plan: { nodes: [{ id: 'm1', kind: 'piece', ref: 'a' }, { id: 'm2', kind: 'piece', ref: 'a' }] }, due: { m1: '2000-01-15', m2: '2000-01-02' } },
    ];
    // a node already past is left out, so a later one of the same piece still counts
    expect(pieceDues('2000-01-10', roads)).toEqual({ a: '2000-01-15' });
  });
});
