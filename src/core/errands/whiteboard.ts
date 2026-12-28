/**
 * The whiteboard (ft_Y_17.AC40, the maintainer's rules): a parent writes a task for no one in particular; every player who is
 * not a power user sees it as open, and the first to claim it gets it as their own list, with its carrier and its prize. It is
 * then gone from the board for the others. A claim comes into the backpack at once (as a deliverer's list, ft_Y_17.AC25); one
 * open list a player still holds, so a claim waits until that one is finished. Pure.
 * AX-3 provisional: a claim cannot be given back by the student, only the parent takes it back (it then goes back on the
 * board); an open task never lapses; at most `MAX_BOARD` tasks.
 */
import {
  BOARD_COLOUR, MAX_BOARD, boardTaskSchema, deliverList, done, errandListSchema, fitsList, openListOf, refuse, sendList,
  type BoardTask, type ErrandBook, type Step,
} from './errands';

export type { BoardTask } from './errands';

/** The rings before an open task shows on the student's screen by itself (`RingPattern.boardRings`); 0: it shows at once. */
export const DEFAULT_BOARD_RINGS = 3;
/** The values the errand manager's button steps through. */
export const BOARD_RING_COUNTS = [0, 1, 2, 3, 4, 5, 10] as const;

/** The parent writes an open task on the whiteboard. */
export function postTask(book: ErrandBook, task: BoardTask): Step {
  const parsed = boardTaskSchema.safeParse(task);
  if (!parsed.success || !fitsList(task.errands)) return refuse('bad-list');
  if (book.board.some((t) => t.id === task.id) || book.lists.some((l) => l.id === task.id)) return refuse('same-id');
  if (book.board.length >= MAX_BOARD) return refuse('full');
  return done({ ...book, board: [...book.board, parsed.data] });
}

/** The parent wipes an open task off the whiteboard (one already claimed is a list, taken back as any list). */
export function removeTask(book: ErrandBook, taskId: string): Step {
  if (!book.board.some((t) => t.id === taskId)) return refuse('no-list');
  return done({ ...book, board: book.board.filter((t) => t.id !== taskId) });
}

/** The open tasks `player` may claim: all of them, unless the player is a power user or not in the book. */
export function tasksFor(book: ErrandBook, player: string): BoardTask[] {
  const who = book.players.find((p) => p.id === player);
  return who && !who.power ? [...book.board] : [];
}

/**
 * The student claims an open task: it becomes their list `listId`, in the backpack at once, its errands on the board's
 * colour, and it leaves the board. Refused while they still hold an open list, for a power user, or once another claimed it.
 */
export function claimTask(book: ErrandBook, taskId: string, player: string, listId: string): Step {
  const task = tasksFor(book, player).find((t) => t.id === taskId);
  if (!task) return refuse(book.players.some((p) => p.id === player && !p.power) ? 'no-list' : 'no-player');
  if (openListOf(book, player)) return refuse('list-open');
  const errands = task.errands.map((e) => ({ ...e, colour: BOARD_COLOUR, ...(task.by ? { by: task.by } : {}) }));
  const sent = sendList(book, { id: listId, player, carrier: task.carrier, prize: task.prize, errands });
  if (!sent.ok) return sent;
  const delivered = deliverList(sent.book, listId);
  if (!delivered.ok) return delivered;
  const lists = delivered.book.lists.map((l) => (l.id === listId ? errandListSchema.parse({ ...l, board: task.id }) : l));
  return done({ ...delivered.book, lists, board: delivered.book.board.filter((t) => t.id !== taskId) });
}

/** The open tasks `player` may claim that are not in `seen`: each rings once (ft_Y_17.AC40). */
export function unseenTasks(book: ErrandBook, player: string, seen: ReadonlySet<string>): BoardTask[] {
  return tasksFor(book, player).filter((t) => !seen.has(t.id));
}
