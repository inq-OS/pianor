import { describe, expect, it } from 'vitest';
import { answer, answersToday, exchangeRecord, exchangeXp, EXCHANGE_RULES, bookXp, madeXp, leave, maxTurns, startExchange, tokenNow, type ExchangeRules, type MadeAt } from './answer';

const rules: ExchangeRules = { ...EXCHANGE_RULES };
const questions = ['a', 'b', 'c', 'd', 'e'];
const start = () => startExchange({ visitor: 'wanderer', seed: 's', questions }, rules);
const turn = (wrong: number, notes = 8) => ({ wrong, firstTry: notes - Math.min(wrong, notes), notes, worth: 3 });

describe('the exchange rules (ft_1_21.AC23)', () => {
  it('ft_1_21.AC23 its numbers are the System config tunables\' defaults (ft_1_63)', () => {
    expect(rules).toEqual({ tokensToWin: 3, wrongToLose: 2, weekShare: 0.5, minPairs: 3, moves: 1 });
    expect(maxTurns(rules)).toBe(5);
  });

  it('ft_1_21.AC23 the token is whole, cracked by the first wrong key, the visitor\'s at the second', () => {
    expect(tokenNow(0, rules)).toBe('whole');
    expect(tokenNow(1, rules)).toBe('cracked');
    expect(tokenNow(2, rules)).toBe('visitor');
    expect(tokenNow(7, rules)).toBe('visitor');
  });

  it('ft_1_21.AC23 an answer with at most one wrong key gives the token to the student, cracked if one', () => {
    let s = answer(start(), turn(0), rules);
    expect(s.turns[0]).toMatchObject({ pair: 'a', token: 'student', cracked: false });
    s = answer(s, turn(1), rules);
    expect(s.turns[1]).toMatchObject({ pair: 'b', token: 'student', cracked: true });
    s = answer(s, turn(2), rules);
    expect(s.turns[2]).toMatchObject({ pair: 'c', token: 'visitor', cracked: true });
    expect([s.student, s.visitorTokens]).toEqual([2, 1]);
  });

  it('ft_1_21.AC23 first to three tokens ends it, at most five turns', () => {
    let won = start();
    for (let i = 0; i < 3; i++) won = answer(won, turn(0), rules);
    expect(won.done).toBe('won');
    expect(won.turns).toHaveLength(3);
    let lost = start();
    for (const w of [0, 3, 0, 2, 5]) lost = answer(lost, turn(w), rules);
    expect(lost.done).toBe('lost');
    expect(lost.turns).toHaveLength(5);
    expect(() => answer(lost, turn(0), rules)).toThrow();
  });

  it('ft_1_21.AC23 asks each turn the next question; a pair comes back at most once, never twice in a row (d362)', () => {
    expect(() => startExchange({ visitor: 'v', seed: 's', questions: ['a', 'a', 'b', 'c', 'd'] }, rules)).toThrow();
    expect(() => startExchange({ visitor: 'v', seed: 's', questions: ['a', 'b', 'a', 'c', 'a'] }, rules)).toThrow();
    expect(startExchange({ visitor: 'v', seed: 's', questions: ['a', 'b', 'c', 'a', 'b'] }, rules).questions).toHaveLength(5);
    expect(() => startExchange({ visitor: 'v', seed: 's', questions: ['a', 'b'] }, rules)).toThrow();
    let s = start();
    s = answer(s, turn(0), rules);
    s = answer(s, turn(3), rules);
    expect(s.turns.map((t) => t.pair)).toEqual(['a', 'b']);
  });

  it('ft_1_21.AC28 leaving keeps what was played; the record pays the worth of the answers by the share right first try, win or lose', () => {
    let s = answer(start(), turn(3, 8), rules);
    s = leave(s);
    expect(s.done).toBe('left');
    expect(exchangeXp(s)).toBe(5);
    let lost = start();
    for (const w of [2, 2, 2]) lost = answer(lost, turn(w, 6), rules);
    expect(exchangeRecord(lost, '2000-01-10T08:00:00Z')).toEqual({ at: '2000-01-10T08:00:00Z', visitor: 'wanderer', outcome: 'lost', turns: lost.turns, xp: 16 });
  });

  it('ft_1_21.AC28 a made question pays by its level: a harder one always more, whatever its notes, a pair of the book by its worth', () => {
    for (let level = 1; level < 20; level++) expect(madeXp(level + 1, 1)).toBeGreaterThan(madeXp(level, 1));
    // a level of a far reading branch pays by its place, after the ground the branch grows from (ft_1_52 rule 11)
    const paid = (made: MadeAt) => exchangeXp({ turns: [{ pair: 'a', firstTry: 4, notes: 4, made }] });
    expect([paid({ ladder: 'reading-c2', level: 6, place: 21 }), paid({ ladder: 'reading-c4', level: 6, place: 6 }), paid({ ladder: 'values', level: 6 })]).toEqual([23, 8, 8]);
    let s = start();
    for (const t of [turn(0, 12), turn(0, 6), turn(1, 8)]) s = answer(s, t, rules);
    const made = new Map([['a', { ladder: 'intervals', level: 3 }], ['b', { ladder: 'intervals', level: 10 }]]);
    // 5 for twelve notes of level 3, 12 for six of level 10, and 7 of the 8 notes right of a pair of the book that holds 8
    expect(exchangeRecord(s, '2000-01-10T08:00:00Z', made)!.xp).toBe(5 + 12 + 7);
  });

  it('ft_1_21.AC28 ft_0_10.AC14 an answer from the book pays by how hard it was, never by its number of notes', () => {
    const paid = (notes: number, worth: number, firstTry = notes) => exchangeXp({ turns: [{ pair: 'a', firstTry, notes, worth }] });
    // fifteen easy notes against five hard ones
    expect([paid(15, 2.2), paid(5, 12.1)]).toEqual([7, 17]);
    expect(paid(30, 2.2)).toBe(paid(6, 2.2));
    expect(paid(6, 15, 3)).toBe(10);
    expect([bookXp(3, 0), bookXp(3, 1)]).toEqual([0, 8]);
  });

  it('ft_1_21.AC28 a made question pays the share right first try; one note right pays at least 1, none pays nothing', () => {
    const made = new Map([['a', { ladder: 'intervals', level: 6 }]]);
    const xp = (firstTry: number) => exchangeRecord(leave(answer(start(), { wrong: 3, firstTry, notes: 32 }, rules)), '2000-01-10T08:00:00Z', made)!.xp;
    expect([32, 16, 1, 0].map(xp)).toEqual([8, 4, 1, 0]);
  });

  it('ft_1_21.AC28 a question answered in more exchanges the same day pays in full in two, then half the time before, a made one and a pair of the book alike', () => {
    const [t] = answer(start(), turn(0, 16), rules).turns;
    const again = (made?: MadeAt) => [0, 1, 2, 3, 9].map((times) => exchangeXp({ turns: [{ ...t!, ...(made ? { made } : {}) }] }, new Map([['a', times]])));
    expect(again({ ladder: 'intervals', level: 6 })).toEqual([8, 8, 4, 2, 1]);
    expect(again()).toEqual([8, 8, 4, 2, 1]);
  });

  it('ft_1_21.AC28 a book of three pairs, asked twice each in an exchange, pays in full again when it is tried again', () => {
    let s = startExchange({ visitor: 'wanderer', seed: 's', questions: ['a', 'b', 'c', 'a', 'b'] }, rules);
    for (const wrong of [0, 0, 2, 2, 0]) s = answer(s, turn(wrong), rules);
    const day = (iso: string) => iso.slice(0, 10);
    const kept = [exchangeRecord(s, '2000-01-10T08:00:00Z')!];
    const again = () => exchangeXp(s, answersToday(kept, '2000-01-10', day));
    expect([exchangeXp(s), again()]).toEqual([36, 36]);
    kept.push(kept[0]!);
    expect(again()).toBe(18);
  });

  it('ft_1_21.AC28 the answers of the day are counted by question, over every exchange of that day; one with no note right uses up nothing', () => {
    const kept = (at: string, ...turns: [string, number][]) => ({ at, turns: turns.map(([pair, firstTry]) => ({ pair, firstTry })) });
    const day = (iso: string) => iso.slice(0, 10);
    const exchanges = [kept('1999-12-31T20:00:00Z', ['a', 8]), kept('2000-01-01T08:00:00Z', ['a', 8], ['b', 0]), kept('2000-01-01T09:00:00Z', ['a', 1], ['c', 4])];
    expect([...answersToday(exchanges, '2000-01-01', day)]).toEqual([['a', 2], ['c', 1]]);
    expect(answersToday(undefined, '2000-01-01', day).size).toBe(0);
  });

  it('core_22.AC24 the record says for which ladder and level a question was made, and nothing for a pair of the book', () => {
    let s = answer(start(), turn(0, 8), rules);
    s = leave(answer(s, turn(1, 8), rules));
    const [first, second] = s.turns;
    const made = new Map([[s.questions[0]!, { ladder: 'intervals', level: 3 }]]);
    const both = { ...s, turns: [{ ...first!, pair: s.questions[0]! }, { ...second!, pair: 'book#1' }] };
    expect(exchangeRecord(both, '2000-01-10T08:00:00Z', made)!.turns.map((t) => t.made)).toEqual([{ ladder: 'intervals', level: 3 }, undefined]);
  });

  it('ft_1_21.AC36 a left exchange is kept as left, with its XP, even before its first answer', () => {
    const s = leave(answer(start(), turn(3, 8), rules));
    expect(exchangeRecord(s, '2000-01-10T08:00:00Z')).toEqual({ at: '2000-01-10T08:00:00Z', visitor: 'wanderer', outcome: 'left', turns: s.turns, xp: 5 });
    expect(exchangeRecord(leave(start()), '2000-01-10T08:00:00Z')).toMatchObject({ outcome: 'left', turns: [], xp: 0 });
    expect(exchangeRecord(start(), '2000-01-10T08:00:00Z')).toBeNull();
  });

  it('ft_1_21.AC36 an answer keeps the keys pressed in the visitor\'s turn and the echoes of the question', () => {
    const s = answer(start(), { ...turn(2), outOfTurn: 3, echoes: 2 }, rules);
    expect(s.turns[0]).toMatchObject({ outOfTurn: 3, echoes: 2 });
    expect(answer(start(), turn(0), rules).turns[0]).not.toHaveProperty('outOfTurn');
  });
});
