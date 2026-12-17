/**
 * The student's board (ft_Y_17 step 6): the desk left of the piano, from the first list or repeating list on. Its close-up
 * shows, in pictures and numbers only, the open list's boxes, the clock with the repeating errands of the day (AC31), the
 * level and the minutes played on each day of this week; the coins and prizes are in the backpack. Pure; the scene draws it.
 */
import type { DayString, PieceId } from '../contracts';
import type { CurriculumPiece } from '../curriculum/curriculum';
import { dayNumber } from '../curriculum/evaluate';
import type { PieceStatus } from '../curriculum/play';
import { openListOf, type ErrandBook } from './errands';
import type { DeskErrand } from './deskTable';
import { clockMarks, type ClockMark, type Today } from './schedules';
import { everSent } from './visit';

/** What the game knows of the player besides the book: the laptop's clock, the level and its share filled, the week's minutes. */
export interface BoardPlay {
  /** Now, for the clock's hands and the day's repeating errands. */
  readonly clock: Today;
  readonly level: number;
  /** The share of the level's XP filled, 0 to 1. */
  readonly progress: number;
  /** Minutes played on each day of this week, Monday first. */
  readonly minutes: readonly number[];
  /** Today's place in `minutes`. */
  readonly today: number;
  /** The teacher's pieces, most urgent first, a notice each (`boardNotices`). */
  readonly notices: readonly BoardNotice[];
}

/** A notice of one of the teacher's pieces on the desk: its level (null before enough plays) and the expected one, 0 to 100. */
export interface BoardNotice {
  readonly piece: PieceId;
  readonly level: number | null;
  readonly expected: number;
  /** Whole days to the piece's deadline; 0 on it and after it. */
  readonly daysLeft: number;
}

/**
 * The notices of the `count` most urgent of the teacher's pieces (`statuses` as `curriculumStatuses` orders them), each its
 * level against the expected one and the days left to its deadline: numbers only, no words of praise or blame.
 */
export function boardNotices(
  statuses: readonly Pick<PieceStatus, 'piece' | 'level' | 'expected'>[],
  curriculum: { readonly pieces: readonly Pick<CurriculumPiece, 'piece' | 'deadline'>[] },
  today: DayString,
  count = 3,
): BoardNotice[] {
  const deadlines = new Map(curriculum.pieces.map((cp) => [cp.piece, cp.deadline]));
  return statuses.slice(0, count).flatMap((s) => {
    const deadline = deadlines.get(s.piece);
    return deadline === undefined ? [] : [{ piece: s.piece, level: s.level, expected: s.expected, daysLeft: Math.max(0, dayNumber(deadline) - dayNumber(today)) }];
  });
}

export interface StudentBoard extends BoardPlay {
  /** The open list's id, null when no list lies on the desk. */
  readonly list: string | null;
  /**
   * The open list's tasks for the desk's table (ft_Y_17.AC37): its id, name, picture and state, who ticks, its steps; a snippet
   * with its goal and where it stands (ft_Y_21); or null when no list lies on the desk.
   */
  readonly open: readonly DeskErrand[] | null;
  /** The player's repeating errands of the day on the clock's dial, around now (`clockMarks`). */
  readonly marks: readonly ClockMark[];
}

/** Whether the desk is the player's board: from the first list sent, or once a list repeats for them (ft_Y_17.AC7, AC31). */
export function boardOn(book: ErrandBook, player: string): boolean {
  return everSent(book, player) || book.schedules.some((s) => s.player === player);
}

/** The board of `player`, or null before the first list (ft_Y_17.AC7: then the desk is only a desk). */
export function studentBoard(book: ErrandBook, player: string, play: BoardPlay): StudentBoard | null {
  if (!boardOn(book, player)) return null;
  const list = openListOf(book, player);
  return {
    list: list && list.state !== 'sent' ? list.id : null,
    open: list && list.state !== 'sent' ? list.errands.map((e): DeskErrand => ({
      id: e.id, words: e.words, ...(e.picture ? { picture: e.picture } : {}), state: e.state, ...(e.tick ? { tick: e.tick } : {}),
      ...(e.steps ? { steps: e.steps.map((p) => ({ id: p.id, words: p.words, state: p.state, ...(p.tick ? { tick: p.tick } : {}) })) } : {}),
      ...(e.snippet && e.progress ? { snippet: e.snippet, progress: e.progress } : {}), ...(e.colour !== undefined ? { colour: e.colour } : {}),
    })) : null,
    marks: clockMarks(book, player, play.clock),
    ...play,
  };
}
