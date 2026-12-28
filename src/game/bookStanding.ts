import { bookToOpen, nextNumber, partToOpen, type OriginalBook } from '../core/books/originalBook';
import { pieceLearned } from '../core/learn/route';
import type { GameContext } from './context';
import { ORIGINAL_BOOKS } from './originalBooks';
import type { Piece } from './pieceList';
import { demandOn } from './pieceMap/demand';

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

const learnedBy = ({ profiles }: Player, { chart }: Piece): boolean => pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings);

export function bookStanding(player: Player, book: OriginalBook): BookStanding {
  const { pieces, profiles } = player, isOn = ({ chart }: Piece) => profiles.isPieceOn(chart.id);
  const held = new Map<number, Piece>(), parts = new Map<number, { at: number; of: number }>(), learned = new Set<number>();
  for (const [number, all] of pieces.bookNumbers(book.id)) {
    // a part turned off is passed over while another is on
    const open = all.some(isOn) ? all.filter(isOn) : all;
    const piece = open[partToOpen(open.map((p) => ({ learned: learnedBy(player, p), plays: profiles.recordFor(p.chart.id)?.completions ?? 0 })))]!;
    held.set(number, piece);
    if (all.length > 1) parts.set(number, { at: all.indexOf(piece) + 1, of: all.length });
    if (open.every((p) => learnedBy(player, p))) learned.add(number);
  }
  // a number turned off keeps its place in the book and is never the next one
  const next = nextNumber([...held].filter(([, p]) => isOn(p)).map(([number, { chart }]) => ({ number, demand: demandOn(chart), learned: learned.has(number) })), profiles.ladderLevels);
  return { held, parts, learned, next };
}

/** The book a press on the stack opens (`bookToOpen`), `last` the one open last in this visit. */
export function bookOnTop(player: Player, last?: string): string {
  const books = ORIGINAL_BOOKS.map(({ id }) => {
    const pieces = [...player.pieces.bookNumbers(id).values()].flat();
    return { id, inHand: pieces.some((p) => p.chart.id === player.profiles.chosenInHand), learned: pieces.filter((p) => learnedBy(player, p)).length };
  });
  return bookToOpen(books, last)!;
}
