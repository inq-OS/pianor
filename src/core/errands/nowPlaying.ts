/**
 * Playing now on the phone page (ft_Y_18 step 10): while a player practices, the game keeps one small record of the play
 * in the home book (the piece, the mode, since when, the notes and the notes right first try), written every few seconds,
 * and marks it ended on leaving. The phone shows it as playing now while it is fresh, else as the last play. Numbers only,
 * no notes or mistakes. Pure.
 * AX-3 provisional: written at most every 10 seconds; fresh for 90 seconds (the laptop's and the phone's clocks may differ
 * by up to a minute, as the signed calls allow).
 */
import { z } from 'zod';

export const WRITE_EVERY_MS = 10_000;
export const LIVE_MS = 90_000;

export const nowSchema = z.strictObject({
  player: z.string().min(1).max(64),
  title: z.string().min(1).max(80),
  mode: z.enum(['wait', 'tempo']),
  /** When this play started and when it was last written, in milliseconds since 1970. */
  since: z.int().min(0),
  at: z.int().min(0),
  bars: z.int().min(0),
  notes: z.int().min(0),
  firstTry: z.int().min(0),
  ended: z.exactOptional(z.literal(true)),
});
export type NowPlaying = z.infer<typeof nowSchema>;
export const nowListSchema = z.array(nowSchema).max(16);

export function startNow(start: { player: string; title: string; mode: NowPlaying['mode']; at: number }): NowPlaying {
  return { player: start.player, title: start.title.slice(0, 80) || '?', mode: start.mode, since: start.at, at: start.at, bars: 0, notes: 0, firstTry: 0 };
}

/** A play of the same piece by the same player started again within this long goes on as one play (a learning run, a loop). */
export const GO_ON_MS = 120_000;

/** The new play, or the last one going on when it is the same piece started again soon after (`GO_ON_MS`). */
export function goOnOrStart(last: NowPlaying | null, start: { player: string; title: string; mode: NowPlaying['mode']; at: number }): NowPlaying {
  const fresh = startNow(start);
  if (!last || last.player !== fresh.player || last.title !== fresh.title || fresh.at - last.at > GO_ON_MS) return fresh;
  const going: NowPlaying = { ...last, mode: fresh.mode, at: fresh.at };
  delete (going as { ended?: true }).ended;
  return going;
}

/** The record with these bars added, written at `at`. */
export function addBars(now: NowPlaying, bars: readonly { notes: number; firstTry: number }[], at: number): NowPlaying {
  return {
    ...now, at, bars: now.bars + bars.length,
    notes: now.notes + bars.reduce((s, b) => s + b.notes, 0), firstTry: now.firstTry + bars.reduce((s, b) => s + b.firstTry, 0),
  };
}

/** The book with the player's record in place of an older one; one of a player the book does not list, or a bad one, is left out. */
export function withNow<T extends { players: readonly { id: string }[]; now?: NowPlaying[] }>(book: T, now: NowPlaying): T {
  const parsed = nowSchema.safeParse(now);
  if (!parsed.success || !book.players.some((p) => p.id === now.player)) return book;
  return { ...book, now: [...(book.now ?? []).filter((n) => n.player !== now.player), parsed.data].slice(-16) };
}

/** `live` while written lately and not ended (a phone clock up to a minute behind still counts), else `last`. */
export function nowShown(now: NowPlaying, phoneMs: number): 'live' | 'last' {
  return !now.ended && Math.abs(phoneMs - now.at) < LIVE_MS ? 'live' : 'last';
}
