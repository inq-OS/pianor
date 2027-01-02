import { numbersOfLessons } from '../core/books/lessonTies';
import { numberToPractise } from '../core/books/practise';
import { partToOpen, type OriginalBook } from '../core/books/originalBook';
import { pieceLearned } from '../core/learn/route';
import { contextOf, type GameContext } from './context';
import { ORIGINAL_BOOKS } from './originalBooks';
import type { Piece } from './pieceList';
import { demandOn } from './pieceMap/demand';
import { startScene } from './scenes';
import type { OriginalBookReturn } from './songReturn';

type Player = Pick<GameContext, 'pieces' | 'profiles'>;

export const learnedBy = ({ profiles }: Pick<Player, 'profiles'>, { chart }: Piece): boolean => pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings);

/** The book a number was opened of last in this visit, and whose it was: another player on the same device does not get it. A look at a book's pages is not enough, so the student's own stays on top of the stack (ft_1_59 rule 8). */
let last: { readonly player: string; readonly book: string } | null = null;
export const keepLastBook = ({ profiles }: Pick<Player, 'profiles'>, book: string): void => void (last = { player: profiles.profile.id, book });
export const lastBookOf = ({ profiles }: Pick<Player, 'profiles'>): string | undefined => (last?.player === profiles.profile.id ? last.book : undefined);

/** A number of an old book opened from it or from a lesson: one not learned yet is learned bar by bar, and is the piece in hand from then on; a learned one is played. The way back is its page. */
export function openBookNumber(scene: Phaser.Scene, { chart }: Piece, back: OriginalBookReturn, learned: boolean): void {
  const learn = contextOf(scene).flags.learn && !learned;
  keepLastBook(contextOf(scene), back.original);
  startScene(scene, 'practice', { chartId: chart.id, fromSong: back, ...(learn ? { learn: true } : {}) });
}

/** A number of a book on the shelf that practises a lesson. */
export interface LessonNumber {
  readonly book: OriginalBook;
  readonly number: number;
  readonly piece: Piece;
  readonly learned: boolean;
}

/** The number a lesson's end offers (ft_1_59 rule 12): the one the student came from when it practises the topic, of one in parts the part its row opens, else the one `numberToPractise` picks among the shelf's books; none turned off. */
export function numberForLesson(player: Player, topic: string, from: OriginalBookReturn | null): LessonNumber | null {
  const all = ORIGINAL_BOOKS.flatMap((book) => [...player.pieces.bookNumbers(book.id)].flatMap(([number, parts]) => parts.map((piece) => ({ book, number, piece }))))
    .filter(({ piece }) => player.profiles.isPieceOn(piece.chart.id));
  const ids = all.map(({ piece }) => piece.chart.id);
  const practise = (numbersOfLessons(ids, ids.map((id) => ({ ties: player.pieces.lessonsOf(id) }))).get(topic) ?? []).map((id) => all[ids.indexOf(id)]!);
  const offers = practise.map((n) => ({ ...n, learned: learnedBy(player, n.piece), demand: demandOn(n.piece.chart) }));
  const cameFrom = offers.filter((n) => n.book.id === from?.original && n.number === from.number)
    .sort((a, b) => ids.indexOf(a.piece.chart.id) - ids.indexOf(b.piece.chart.id));
  if (cameFrom.length > 0) return cameFrom[partToOpen(cameFrom.map((n) => ({ learned: n.learned, plays: player.profiles.recordFor(n.piece.chart.id)?.completions ?? 0 })))]!;
  return numberToPractise(offers, player.profiles.ladderLevels);
}
