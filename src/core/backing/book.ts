/** The backing tracks a player keeps (ft_1_81): their own, and a song's whose chords they set right. In the player's profile. Pure. */
import { z } from 'zod';
import { backingTrackSchema, type BackingTrack } from './track.ts';

/** `AX-3 provisional:` how many tracks of their own a player keeps. */
export const OWN_TRACKS = 12;

export const backingBookSchema = z.object({
  own: z.array(backingTrackSchema),
  /** The own track opened last, by its place. */
  last: z.int().min(0),
  /** By song or piece id. */
  songs: z.record(z.string().min(1), backingTrackSchema),
});
export type BackingBook = z.infer<typeof backingBookSchema>;
export const EMPTY_BOOK: BackingBook = { own: [], last: 0, songs: {} };

/** Which track is open: one of the player's own by its place, or a song's by its id. */
export type BackingPlace = { readonly own: number } | { readonly song: string };

export function trackAt(book: BackingBook, place: BackingPlace): BackingTrack | null {
  return ('own' in place ? book.own[place.own] : book.songs[place.song]) ?? null;
}

/** The book with `track` at `place`; an own place past the end adds one; null for a song puts back what the game reads. */
export function withTrack(book: BackingBook, place: BackingPlace, track: BackingTrack | null): BackingBook {
  if ('song' in place) {
    const others = Object.entries(book.songs).filter(([id]) => id !== place.song);
    return { ...book, songs: Object.fromEntries(track ? [...others, [place.song, track]] : others) };
  }
  if (!track) return { ...book, own: book.own.filter((_, i) => i !== place.own), last: Math.max(0, Math.min(place.own, book.own.length - 2)) };
  const at = Math.min(place.own, book.own.length, OWN_TRACKS - 1);
  return { ...book, own: [...book.own.slice(0, at), track, ...book.own.slice(at + 1)], last: at };
}
