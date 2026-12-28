import { nextNumber, type OriginalBook } from '../core/books/originalBook';
import { pieceLearned } from '../core/learn/route';
import type { GameContext } from './context';
import type { Piece } from './pieceList';
import { demandOn } from './pieceMap/demand';

/** An old book as it stands for the active player: the numbers the game has, those learned, and the one marked next. */
export interface BookStanding {
  readonly held: ReadonlyMap<number, Piece>;
  readonly learned: ReadonlySet<number>;
  readonly next: number | null;
}

export function bookStanding({ pieces, profiles }: Pick<GameContext, 'pieces' | 'profiles'>, book: OriginalBook): BookStanding {
  const held = pieces.bookNumbers(book.id);
  const learned = new Set([...held].filter(([, { chart }]) => pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings)).map(([n]) => n));
  // a number turned off keeps its place in the book and is never the next one
  const next = nextNumber([...held].filter(([, { chart }]) => profiles.isPieceOn(chart.id)).map(([number, { chart }]) => ({ number, demand: demandOn(chart), learned: learned.has(number) })), profiles.ladderLevels);
  return { held, learned, next };
}
