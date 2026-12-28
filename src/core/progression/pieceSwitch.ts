/**
 * Which pieces a player has turned off (profile version 5 on). A piece that is off is hidden from the menu and never offered
 * in an exchange; nothing is deleted, so turning it on again brings it back with its stars. Pure rules; the menu and the list
 * screen only call them.
 */
import { z } from 'zod';

export const piecesSettingsSchema = z.object({
  /** Ids of the pieces turned off. Every other piece is on, including pieces added later. Ids of pieces that no longer exist are ignored. */
  hidden: z.array(z.string().min(1)),
  /**
   * The parts of each song turned off, by song id: node ids (ft_1_36 rule 5). Absent means every part of every song is on;
   * optional, so older saves read as they are (d069.3). Ids of songs or nodes that no longer exist are ignored.
   */
  songs: z.record(z.string(), z.array(z.string().min(1))).optional(),
  /** Whether the player was told, on a first visit to a song page, what a tick does (ft_1_36 rule 10). Optional, no version bump (d069.3): absent reads as not yet. */
  songTickTold: z.boolean().optional(),
  /** Ids of the pieces the player bumped to the top of the book, the latest bump first (ft_1_12.AC13). Optional, no version bump (d069.3). */
  pinned: z.array(z.string().min(1)).optional(),
  /**
   * The player's three worksets in the book (ft_1_65 rule 1): piece ids, in the order they were put in. Absent until the
   * book is first opened, which fills them once (`firstFill`). Optional, no version bump (d069.3).
   */
  worksets: z.tuple([z.array(z.string().min(1)), z.array(z.string().min(1)), z.array(z.string().min(1))]).optional(),
  /** The workset the player opened last (ft_1_65 rule 2): the book opens there. Optional, no version bump (d069.3). */
  workset: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  /**
   * When each piece in a workset was put in (ISO time, by piece id; ft_1_65 rule 8): the tidy card's "never played since put
   * in". A piece put in before the field has none and is never a candidate for that reason. Optional, no version bump (d069.3).
   */
  worksetAdded: z.record(z.string(), z.string().min(1)).optional(),
  /** The player's day the tidy card was last shown (ft_1_65 rule 8): at most once a day. Optional, no version bump (d069.3). */
  tidyShownOn: z.string().min(1).optional(),
  /**
   * The version the player switched to last, one id for each song of more than one version (ft_1_80 rule 3): the song opens
   * there. Optional, no version bump (d069.3): absent, a song opens at the version played last. Ids of pieces that no longer
   * exist are ignored.
   */
  versions: z.array(z.string().min(1)).optional(),
});

export type PiecesSettings = z.infer<typeof piecesSettingsSchema>;

/** Every piece on. */
export const DEFAULT_PIECES_SETTINGS: PiecesSettings = { hidden: [] };

export function isPieceOn(settings: PiecesSettings, pieceId: string): boolean {
  return !settings.hidden.includes(pieceId);
}

/**
 * Whether the piece may be turned off: not when it is the last piece on among `offered` (the pieces the player can play now),
 * which would leave the player with an empty menu. A piece that is already off, or is not on offer, never blocks.
 */
export function canTurnOff(settings: PiecesSettings, pieceId: string, offered: readonly string[]): boolean {
  if (!offered.includes(pieceId) || !isPieceOn(settings, pieceId)) return true;
  return offered.some((id) => id !== pieceId && isPieceOn(settings, id));
}

/**
 * The settings with one piece turned on or off. Turning off the last piece that is on changes nothing (see `canTurnOff`).
 * Returns new settings; the ones given stay as they were.
 */
export function setPieceOn(settings: PiecesSettings, pieceId: string, on: boolean, offered: readonly string[]): PiecesSettings {
  if (on) return { ...settings, hidden: settings.hidden.filter((id) => id !== pieceId) };
  if (!canTurnOff(settings, pieceId, offered)) return settings;
  return isPieceOn(settings, pieceId) ? { ...settings, hidden: [...settings.hidden, pieceId] } : settings;
}

/** The node ids of a song the player turned off (ft_1_36 rule 5). */
export function songPartsOff(settings: PiecesSettings, songId: string): readonly string[] {
  return settings.songs?.[songId] ?? [];
}

/**
 * The pieces the piece book can show, of `ids`: all but a song's own pieces (ft_1_36 rule 13), which are filed under their
 * song. These are the ones the guard "keep one piece on" counts.
 */
export function bookPieces(ids: readonly string[], inSongs: ReadonlySet<string>): string[] {
  return ids.filter((id) => !inSongs.has(id));
}

/** The settings with a song's parts that are off replaced by `off`. */
export function withSongPartsOff(settings: PiecesSettings, songId: string, off: readonly string[]): PiecesSettings {
  const songs = { ...settings.songs, [songId]: [...off] };
  if (off.length === 0) delete songs[songId];
  return { ...settings, songs };
}

/** The piece ids bumped to the top of the book, latest bump first (ft_1_12.AC13). */
export function pinnedPieces(settings: PiecesSettings): readonly string[] {
  return settings.pinned ?? [];
}

/** The settings with a piece bumped to the top (`pinned` true: it becomes the first) or let go of (false). */
export function withPiecePinned(settings: PiecesSettings, pieceId: string, pinned: boolean): PiecesSettings {
  const rest = pinnedPieces(settings).filter((id) => id !== pieceId);
  const next = pinned ? [pieceId, ...rest] : rest;
  const others: PiecesSettings = { ...settings };
  delete others.pinned;
  return next.length === 0 ? others : { ...others, pinned: next };
}

/** The settings with every piece of `ids` let go of at once: a song whose versions were pinned one by one (ft_1_80 rule 6). */
export function withPinsReleased(settings: PiecesSettings, ids: readonly string[]): PiecesSettings {
  return ids.reduce((s, id) => withPiecePinned(s, id, false), settings);
}

/** `items` with the ones whose id is in `pinned` first, in the order of `pinned`; the rest keep their order. Ids not in `items` are ignored. */
export function pinnedFirst<T>(items: readonly T[], idOf: (item: T) => string, pinned: readonly string[]): T[] {
  const rank = (item: T): number => {
    const at = pinned.indexOf(idOf(item));
    return at < 0 ? pinned.length : at;
  };
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/** The versions the player switched to last, one for each song (ft_1_80 rule 3). */
export function chosenVersions(settings: PiecesSettings): readonly string[] {
  return settings.versions ?? [];
}

/** The settings with `pieceId` as the version its song opens at, in place of any other of the song's `versions`. */
export function withVersionChosen(settings: PiecesSettings, pieceId: string, versions: readonly string[]): PiecesSettings {
  return { ...settings, versions: [...chosenVersions(settings).filter((id) => id !== pieceId && !versions.includes(id)), pieceId] };
}
