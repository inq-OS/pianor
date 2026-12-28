import czernyOp599 from '../../content/books/czerny-op599.json';
import gurlittOp82 from '../../content/books/gurlitt-op82.json';
import { bookToOpen, loadOriginalBook, nextNumber, partToOpen, type OriginalBook } from '../core/books/originalBook';
import { pieceLearned } from '../core/learn/route';
import type { GameContext } from './context';
import { demandOn } from './pieceMap/suggestion';
import type { Piece } from './pieceList';

/** The old teaching books on the stack by the room's door (ft_1_59 rule 8), the first on top. */
export const ORIGINAL_BOOKS: readonly OriginalBook[] = [czernyOp599, gurlittOp82].map(loadOriginalBook);

export const originalBook = (id: string): OriginalBook | undefined => ORIGINAL_BOOKS.find((b) => b.id === id);

/** An old book as it stands for the active player: the numbers the game has, those learned (with every part), and the one marked next. */
export interface BookStanding {
  /** Each number by what its row shows and opens: of a number in parts, one of them (`partToOpen`). */
  readonly held: ReadonlyMap<number, Piece>;
  /** Which part that is, from 1 on, and of how many; only for a number in parts. */
  readonly parts: ReadonlyMap<number, { readonly at: number; readonly of: number }>;
  readonly learned: ReadonlySet<number>;
  readonly next: number | null;
}

type Player = Pick<GameContext, 'pieces' | 'profiles'>;

export function bookStanding({ pieces, profiles }: Player, book: OriginalBook): BookStanding {
  const held = new Map<number, Piece>(), parts = new Map<number, { at: number; of: number }>(), learned = new Set<number>();
  for (const [number, all] of pieces.bookNumbers(book.id)) {
    const known = all.map(({ chart }) => ({ learned: pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings), plays: profiles.recordFor(chart.id)?.completions ?? 0 }));
    const at = partToOpen(known);
    held.set(number, all[at]!);
    if (all.length > 1) parts.set(number, { at: at + 1, of: all.length });
    if (known.every((k) => k.learned)) learned.add(number);
  }
  const next = nextNumber([...held].map(([number, { chart }]) => ({ number, demand: demandOn(chart), learned: learned.has(number) })), profiles.ladderLevels);
  return { held, parts, learned, next };
}

/** The book a press on the stack opens (`bookToOpen`), `last` the one open last in this visit. */
export function bookOnTop(player: Player, last?: string): string {
  const inHand = player.profiles.chosenInHand;
  const books = ORIGINAL_BOOKS.map(({ id }) => ({ id, pieces: [...player.pieces.bookNumbers(id).values()].flat() }));
  return bookToOpen(books.map(({ id, pieces }) => ({
    id, inHand: pieces.some((p) => p.chart.id === inHand),
    learned: pieces.filter(({ chart }) => pieceLearned(chart, player.profiles.learnProgressOf(chart.id), player.profiles.learnSettings)).length,
  })), last)!;
}
