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
  /** The parts of a number in parts, in their order, those turned off left out while another is on. */
  readonly parts: ReadonlyMap<number, readonly { readonly piece: Piece; readonly learned: boolean }[]>;
  readonly learned: ReadonlySet<number>;
  readonly next: number | null;
}

type Player = Pick<GameContext, 'pieces' | 'profiles'>;

const learnedBy = ({ profiles }: Player, { chart }: Piece): boolean => pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings);

/** The parts of a number that count: one turned off is passed over while another is on. */
const partsOn = ({ profiles }: Player, parts: readonly Piece[]): readonly Piece[] => {
  const on = parts.filter(({ chart }) => profiles.isPieceOn(chart.id));
  return on.length > 0 ? on : parts;
};

export function bookStanding(player: Player, book: OriginalBook): BookStanding {
  const { pieces, profiles } = player, isOn = ({ chart }: Piece) => profiles.isPieceOn(chart.id);
  const held = new Map<number, Piece>(), parts = new Map<number, { piece: Piece; learned: boolean }[]>(), learned = new Set<number>();
  for (const [number, all] of pieces.bookNumbers(book.id)) {
    const open = partsOn(player, all).map((piece) => ({ piece, learned: learnedBy(player, piece), plays: profiles.recordFor(piece.chart.id)?.completions ?? 0 }));
    held.set(number, open[partToOpen(open)]!.piece);
    if (open.length > 1) parts.set(number, open);
    if (open.every((p) => p.learned)) learned.add(number);
  }
  // a number turned off keeps its place in the book and is never the next one
  const next = nextNumber([...held].filter(([, p]) => isOn(p)).map(([number, { chart }]) => ({ number, demand: demandOn(chart), learned: learned.has(number) })), profiles.ladderLevels);
  return { held, parts, learned, next };
}

/** How many of a book's numbers the player has learned: `bookStanding`'s `learned`, without the rest of its reading. */
export function learnedNumbers(player: Player, book: string): number {
  return [...player.pieces.bookNumbers(book).values()].filter((parts) => partsOn(player, parts).every((p) => learnedBy(player, p))).length;
}

/** The book open last in this visit and whose it was: another player on the same device does not get it. */
let last: { readonly player: string; readonly book: string } | null = null;
export const keepLastBook = ({ profiles }: Player, book: string): void => void (last = { player: profiles.profile.id, book });

/** The book a press on the stack opens (`bookToOpen`). */
export function bookOnTop(player: Player): string {
  const books = ORIGINAL_BOOKS.map(({ id }) => {
    const pieces = [...player.pieces.bookNumbers(id).values()].flat();
    return { id, inHand: pieces.some((p) => p.chart.id === player.profiles.chosenInHand), learned: pieces.filter((p) => learnedBy(player, p)).length };
  });
  return bookToOpen(books, last?.player === player.profiles.profile.id ? last.book : undefined)!;
}
