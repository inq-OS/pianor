/**
 * Each player's week on the phone page (ft_Y_18.AC6): the minutes of each day this week, the level with its XP filled and
 * the curriculum pieces with deadline and how far each is learned, in numbers only. The game writes the open room's player's
 * week into the home book; the page only shows it and when it was written. No practice details beyond these numbers. Pure.
 */
import { z } from 'zod';

/** Curriculum pieces kept per player: the most urgent first. */
export const MAX_WEEK_PIECES = 12;

/** Helpers kept per player in the week: the open ones and the ones gone home. */
export const MAX_WEEK_HELPERS = 8;

export const weekSchema = z.strictObject({
  player: z.string().min(1).max(64),
  /** When the game wrote it, in milliseconds since 1970 (a number: the Windows server would turn a time string into its own date). */
  written: z.int().min(0),
  /** Minutes played on each day of this week, Monday first. */
  minutes: z.array(z.int().min(0).max(24 * 60)).length(7),
  /** Today's place in `minutes`. */
  today: z.int().min(0).max(6),
  level: z.int().min(1).max(1000),
  /** The share of the level's XP filled, 0 to 1. */
  progress: z.number().min(0).max(1),
  pieces: z.array(z.strictObject({
    /** The piece's id, so the phone can change it (none in a week an older game wrote). */
    piece: z.exactOptional(z.string().min(1).max(120)),
    title: z.string().min(1).max(80),
    deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
    /** The level of the last plays (0 to 100), none under three plays; and what the teacher expects at the deadline. */
    level: z.int().min(0).max(100).nullable(),
    expected: z.int().min(0).max(200),
    /** The teacher's priority, 1 to 10 (none in a week an older game wrote). */
    priority: z.exactOptional(z.int().min(1).max(10)),
  })).max(MAX_WEEK_PIECES),
  /** The teacher's helpers still to be played or gone home (ft_1_55), so the phone can list them and send one again. */
  helpers: z.exactOptional(z.array(z.strictObject({
    id: z.string().min(1).max(64),
    piece: z.string().min(1).max(120),
    title: z.string().min(1).max(80),
    from: z.int().min(1).max(999),
    to: z.int().min(1).max(999),
    hand: z.exactOptional(z.enum(['left', 'right'])),
    plays: z.int().min(1).max(10),
    clean: z.int().min(0).max(10),
    /** `waiting`: arrives on a later day; `open`: lies in the scenes; `home`: its day passed with plays left. */
    state: z.enum(['waiting', 'open', 'home']),
    due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
  })).max(MAX_WEEK_HELPERS)),
});
export type Week = z.infer<typeof weekSchema>;

/** At most one week a player, for at most this many players. */
export const MAX_WEEKS = 16;

type WeekBook = { weeks?: Week[]; players: readonly { id: string }[] };

/**
 * Whether the book wants this player's week: only a player the phone page lists (the book's players, which the teacher's
 * Home page sets), so a player the parent never set up, or the stand-in of a new install, writes nothing.
 */
export function weekWanted(book: Pick<WeekBook, 'players'>, player: string): boolean {
  return book.players.some((p) => p.id === player);
}

/**
 * The weeks with this player's put in (in place of an older one); a week that does not pass its shape, or of a player the
 * book does not list (`weekWanted`), is left out.
 */
export function withWeek<T extends WeekBook>(book: T, week: Week): T {
  const parsed = weekSchema.safeParse(week);
  if (!parsed.success || !weekWanted(book, week.player)) return book;
  const others = (book.weeks ?? []).filter((w) => w.player !== week.player);
  return { ...book, weeks: [...others, parsed.data].slice(-MAX_WEEKS) };
}
