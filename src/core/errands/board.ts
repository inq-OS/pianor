/**
 * The student's board (ft_Y_17 step 6): the desk left of the piano, from the first list on. Its close-up shows, in pictures
 * and numbers only, the open list's boxes, the finished lists, the coins, the level and the minutes played on each day of
 * this week. Pure; the scene draws it.
 */
import { coinBalance, openListOf, type ErrandBook, type ErrandState } from './errands';
import { everSent } from './visit';

/** What the game knows of the player besides the book: the copper coins, the level and its share filled, the week's minutes. */
export interface BoardPlay {
  readonly gameCoins: number;
  readonly level: number;
  /** The share of the level's XP filled, 0 to 1. */
  readonly progress: number;
  /** Minutes played on each day of this week, Monday first. */
  readonly minutes: readonly number[];
  /** Today's place in `minutes`. */
  readonly today: number;
}

export interface StudentBoard extends BoardPlay {
  /** The open list's errands as boxes (its picture and its state), or null when no list lies on the desk. */
  readonly open: readonly { readonly picture: string; readonly state: ErrandState }[] | null;
  /** Lists done to the end (their prize given). */
  readonly finished: number;
  readonly errandCoins: number;
}

/** The board of `player`, or null before the first list (ft_Y_17.AC7: then the desk is only a desk). */
export function studentBoard(book: ErrandBook, player: string, play: BoardPlay): StudentBoard | null {
  if (!everSent(book, player)) return null;
  const list = openListOf(book, player);
  return {
    open: list && list.state !== 'sent' ? list.errands.map((e) => ({ picture: e.picture, state: e.state })) : null,
    finished: book.lists.filter((l) => l.player === player && l.state === 'prized').length,
    errandCoins: coinBalance(book, player),
    ...play,
  };
}
