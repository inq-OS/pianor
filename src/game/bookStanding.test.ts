// Covers ft_1_59.AC14: what an old book holds for the player, a number in parts among its numbers, and the book the stack opens.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS } from '../core/learn/progress';
import { keepLastBook } from './bookNumber';
import { bookOnTop, bookStanding, learnedNumbers } from './bookStanding';
import { ORIGINAL_BOOKS } from './originalBooks';
import type { Piece } from './pieceList';

const piece = (id: string) => ({ chart: { ...chartWith([{ tick: 0, dur: 480, midi: 60 }]), id }, status: 'approved' }) as unknown as Piece;
const PARTS = ['a', 'b', 'c'].map((p) => piece(`two-${p}`));
const book = ORIGINAL_BOOKS[1]!;

function player({ learned = [], off = [], plays = {}, inHand, id = 'one' }: { learned?: string[]; off?: string[]; plays?: Record<string, number>; inHand?: string; id?: string } = {}) {
  return {
    pieces: { bookNumbers: (of: string) => (of === book.id ? new Map([[1, [piece('one')]], [2, PARTS]]) : new Map()) },
    profiles: {
      profile: { id }, chosenInHand: inHand, learnSettings: DEFAULT_LEARN_SETTINGS, ladderLevels: {}, isPieceOn: (p: string) => !off.includes(p), recordFor: (p: string) => ({ completions: plays[p] ?? 0 }),
      learnProgressOf: (p: string) => (learned.includes(p) ? { ...START_PROGRESS, learnedAt: '2000-01-01T10:00:00.000Z' } : START_PROGRESS),
    },
  } as unknown as Parameters<typeof bookStanding>[0];
}
const two = (over: Parameters<typeof player>[0]) => {
  const { held, parts, learned, next } = bookStanding(player(over), book);
  return { opens: held.get(2)!.chart.id, parts: parts.get(2)?.map((p) => p.learned), learned: learned.has(2), next };
};

describe('an old book for a player (ft_1_59)', () => {
  it('ft_1_59.AC14 a number in parts opens the first not learned, and is learned with the last one', () => {
    expect(two({ learned: ['one'] })).toEqual({ opens: 'two-a', parts: [false, false, false], learned: false, next: 2 });
    expect(two({ learned: ['one', 'two-a', 'two-c'] })).toEqual({ opens: 'two-b', parts: [true, false, true], learned: false, next: 2 });
    expect(two({ learned: ['one', 'two-a', 'two-b', 'two-c'], plays: { 'two-a': 2, 'two-b': 1, 'two-c': 1 } })).toEqual({ opens: 'two-b', parts: [true, true, true], learned: true, next: null });
  });

  it('ft_1_59.AC14 a part turned off is passed over, and with every part off the number is never next', () => {
    expect(two({ learned: ['one', 'two-b'], off: ['two-a'] })).toEqual({ opens: 'two-c', parts: [true, false], learned: false, next: 2 });
    expect(two({ learned: ['one', 'two-c'], off: ['two-a', 'two-b'] })).toMatchObject({ opens: 'two-c', learned: true, next: null });
    expect(two({ learned: ['one'], off: ['two-a', 'two-b', 'two-c'] })).toMatchObject({ opens: 'two-a', learned: false, next: null });
  });

  it('ft_1_59.AC18 the list of books counts a book\'s learned numbers as its title page does', () => {
    for (const over of [{}, { learned: ['one', 'two-a'] }, { learned: ['one', 'two-b'], off: ['two-a', 'two-c'] }, { learned: ['two-a', 'two-b', 'two-c'] }]) {
      expect(learnedNumbers(player(over), book.id), JSON.stringify(over)).toBe(bookStanding(player(over), book).learned.size);
    }
    expect(learnedNumbers(player({ learned: ['one', 'two-b'], off: ['two-a', 'two-c'] }), book.id)).toBe(2);
  });

  it('ft_1_59.AC14 the stack opens the book this player read last, never the one another player did', () => {
    const [top, other] = ORIGINAL_BOOKS.map((b) => b.id);
    keepLastBook(player({ id: 'another' }), other!);
    expect(bookOnTop(player())).toBe(top);
    expect(bookOnTop(player({ inHand: 'two-c' }))).toBe(other);
    keepLastBook(player(), top!);
    expect(bookOnTop(player({ inHand: 'two-c' }))).toBe(top);
  });
});
