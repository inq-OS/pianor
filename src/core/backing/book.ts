/** The backing tracks a player keeps (ft_1_81): their own, and a song's whose chords they set right. In the player's profile. Pure. */
import { z } from 'zod';
import { backingTrackSchema, type BackingTrack } from './track.ts';

/** `AX-3 provisional:` how many tracks of their own a player keeps. */
export const OWN_TRACKS = 12;

/** How loud the band may be set, soft to loud, and what each step makes of its sound: a step is 4 dB. `AX-3 provisional:` */
const BAND_GAINS = [0.4, 0.63, 1, 1.6, 2.5] as const;
export const BAND_LEVELS = [1, 2, 3, 4, 5] as const;
export type BandLevel = (typeof BAND_LEVELS)[number];
/** The band as it was balanced beside the student's piano. */
const BALANCED: BandLevel = 3;

export const backingBookSchema = z.object({
  own: z.array(backingTrackSchema),
  /** The own track opened last, by its place. */
  last: z.int().min(0),
  /** By song or piece id. */
  songs: z.record(z.string().min(1), backingTrackSchema),
  /** How loud the band plays for this player, whatever the track; as it was balanced when left out. */
  level: z.literal(BAND_LEVELS).optional(),
});
export type BackingBook = z.infer<typeof backingBookSchema>;
export const EMPTY_BOOK: BackingBook = { own: [], last: 0, songs: {} };

export const levelOf = (book: BackingBook): BandLevel => book.level ?? BALANCED;
export const bandGain = (book: BackingBook): number => BAND_GAINS[levelOf(book) - 1]!;
/** The level a step louder (1) or softer (-1) than the one set, or null at the end of the row. */
export const levelBeside = (book: BackingBook, step: 1 | -1): BandLevel | null => BAND_LEVELS[levelOf(book) - 1 + step] ?? null;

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
