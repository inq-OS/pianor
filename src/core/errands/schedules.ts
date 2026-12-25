/**
 * Errand lists that repeat (ft_Y_17.AC30, AC31, the maintainer's rules): the parent sets errands for a player at a time of
 * day on chosen weekdays; from that time on that day the game sends them, once: as a list (its carrier and prize as set),
 * or added to the player's open list. The desk's clock shows the player's repeating errands of the day around now. Pure:
 * the laptop's date, weekday and minute come in as `Today`.
 * AX-3 provisional: a day the game was not running is not made up; a full open list takes none that time; the dial shows
 * from an hour ago to eleven hours ahead.
 */
import { addErrands, done, fitsList, openListOf, refuse, scheduleSchema, sendList, MAX_ERRANDS, REPEAT_COLOURS, type ErrandBook, type Schedule, type Step } from './errands';

/** The laptop's day as the schedules read it: its date (`YYYY-MM-DD`), weekday (0 Monday) and minute after midnight. */
export interface Today {
  readonly day: string;
  readonly weekday: number;
  readonly minute: number;
}

/** `Today` of a local date. */
export function todayOf(date: Date): Today {
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    day: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    weekday: (date.getDay() + 6) % 7,
    minute: date.getHours() * 60 + date.getMinutes(),
  };
}

/** Ids for the lists the schedules send, unique on this laptop: the time, and a count for several sent at once. */
export function repeatId(now = Date.now()): () => string {
  let n = 0;
  return () => `rep-${now.toString(36)}-${n++}`;
}

/**
 * The parent sets a repeating errand list, or changes one (by its id; it keeps when it was last sent, who set it and its
 * colour). A new one takes the colour the player's other repeating lists use least, the first of them on a tie.
 */
export function setSchedule(book: ErrandBook, schedule: Schedule): Step {
  const parsed = scheduleSchema.safeParse(schedule);
  if (!parsed.success) return refuse('bad-value');
  if (!fitsList(schedule.errands)) return refuse('bad-list');
  if (!book.players.some((p) => p.id === schedule.player)) return refuse('no-player');
  const was = book.schedules.find((s) => s.id === schedule.id);
  const others = book.schedules.filter((s) => s !== was);
  if (others.length >= 32) return refuse('full');
  const used = (c: number) => others.filter((s) => s.player === schedule.player && s.colour === c).length;
  const colour = was?.colour ?? Array.from({ length: REPEAT_COLOURS }, (_, c) => c).reduce((best, c) => (used(c) < used(best) ? c : best), 0);
  const kept = { ...parsed.data, ...(was?.last ? { last: was.last } : {}), ...(was?.by ? { by: was.by } : {}), colour };
  return done({ ...book, schedules: [...others, kept] });
}

/** The parent takes a repeating errand list off. */
export function removeSchedule(book: ErrandBook, id: string): Step {
  if (!book.schedules.some((s) => s.id === id)) return refuse('no-list');
  return done({ ...book, schedules: book.schedules.filter((s) => s.id !== id) });
}

/**
 * The schedules due now: today is one of their days, their time has come, and they were not sent today. While a player's
 * finished list waits for its prize it takes no errand and lets no other list in, so their schedules are due once it is
 * prized; a block (ft_Y_17.AC38) holds one errand alone, so while it is on they wait too.
 */
export function dueSchedules(book: ErrandBook, today: Today): Schedule[] {
  const takes = (player: string) => {
    const open = openListOf(book, player);
    return open?.state !== 'complete' && open?.block === undefined;
  };
  return book.schedules.filter((s) => s.days.includes(today.weekday) && today.minute >= s.at && s.last !== today.day && takes(s.player));
}

/**
 * Sends what is due: each schedule's errands as a list to its player (its id from `newId`), or added to the player's open
 * list; a full open list takes none this time. Each due schedule is marked sent today either way.
 */
export function applySchedules(book: ErrandBook, today: Today, newId: () => string, now?: number): Step {
  let next = book;
  for (const s of dueSchedules(book, today)) {
    const errands = s.errands.map((e) => ({ ...e, ...(s.by ? { by: s.by } : {}), colour: s.colour ?? 0 }));
    const open = openListOf(next, s.player);
    const step = !open
      ? sendList(next, { id: newId(), player: s.player, carrier: s.carrier, prize: s.prize, ...(s.takeover ? { takeover: true } : {}), errands })
      : open.errands.length + errands.length <= MAX_ERRANDS ? addErrands(next, open.id, errands, now) : done(next);
    if (step.ok) next = step.book;
    next = { ...next, schedules: next.schedules.map((x) => (x.id === s.id ? { ...x, last: today.day } : x)) };
  }
  return done(next);
}

/** A mark on the desk's clock: a repeating errand's minute of the day, whether it was sent today, and its colour. */
export interface ClockMark {
  readonly minute: number;
  readonly done: boolean;
  readonly colour: number;
}

/** The player's repeating errands of today on the dial, from an hour ago to eleven hours ahead, in time order. */
export function clockMarks(book: ErrandBook, player: string, today: Today): ClockMark[] {
  return book.schedules
    .filter((s) => s.player === player && s.days.includes(today.weekday) && s.at >= today.minute - 60 && s.at < today.minute + 11 * 60)
    .map((s) => ({ minute: s.at, done: s.last === today.day, colour: s.colour ?? 0 }))
    .sort((a, b) => a.minute - b.minute);
}
