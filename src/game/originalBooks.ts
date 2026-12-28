import czernyOp599 from '../../content/books/czerny-op599.json';
import { loadOriginalBook, nextNumber, type OriginalBook } from '../core/books/originalBook';
import { pieceLearned } from '../core/learn/route';
import type { GameContext } from './context';
import { demandOn } from './pieceMap/suggestion';
import type { Piece } from './pieceList';

/** The old teaching books on the stack by the room's door (ft_1_59 rule 8), the first on top. */
export const ORIGINAL_BOOKS: readonly OriginalBook[] = [czernyOp599].map(loadOriginalBook);

export const originalBook = (id: string): OriginalBook | undefined => ORIGINAL_BOOKS.find((b) => b.id === id);

/** An old book as it stands for the active player: the numbers the game has, those learned, and the one marked next. */
export interface BookStanding {
  readonly held: ReadonlyMap<number, Piece>;
  readonly learned: ReadonlySet<number>;
  readonly next: number | null;
}

export function bookStanding({ pieces, profiles }: Pick<GameContext, 'pieces' | 'profiles'>, book: OriginalBook): BookStanding {
  const held = pieces.bookNumbers(book.id);
  const learned = new Set([...held].filter(([, { chart }]) => pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings)).map(([n]) => n));
  const next = nextNumber([...held].map(([number, { chart }]) => ({ number, demand: demandOn(chart), learned: learned.has(number) })), profiles.ladderLevels);
  return { held, learned, next };
}
