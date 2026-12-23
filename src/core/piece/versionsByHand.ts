/**
 * Versions joined and separated by hand (ft_1_80 rule 8), where the title cannot tell: two arrangements under different
 * titles, or two songs of one title. The record is the device's own, outside every profile (like the approvals of draft
 * pieces), as which pieces are one song is a fact about the pieces and the same for every player. Pure.
 */
import { songTitleKey, type VersionPiece } from './versions';

/** Version of the stored record; a change needs a migration step here. */
const SCHEMA_VERSION = 1;

/** The key the record is stored under. Not under `pianor/`, so profile saves and their export never touch it. */
export const VERSIONS_BY_HAND_KEY = 'pianor-admin/song-versions';

export interface VersionsByHand {
  readonly schemaVersion: typeof SCHEMA_VERSION;
  /** Sets of pieces joined to one song; no piece is in two sets. */
  readonly joined: readonly (readonly string[])[];
  /** Pieces separated from their song: their title no longer makes them a version of another piece. */
  readonly apart: readonly string[];
}

export const NO_VERSIONS_BY_HAND: VersionsByHand = { schemaVersion: SCHEMA_VERSION, joined: [], apart: [] };

/** The record with `ids` (every version of both songs) one song; sets that share a piece with them become part of it. */
export function withJoined(record: VersionsByHand, ids: readonly string[]): VersionsByHand {
  const touched = record.joined.filter((set) => set.some((id) => ids.includes(id)));
  return { ...record, joined: [...record.joined.filter((set) => !touched.includes(set)), [...new Set([...touched.flat(), ...ids])]] };
}

/** The record with the piece on its own; `stay`, the versions it leaves, are kept one song even where only it held them together. */
export function withSeparated(record: VersionsByHand, id: string, stay: readonly string[]): VersionsByHand {
  const left = {
    ...record,
    joined: record.joined.map((set) => set.filter((held) => held !== id)).filter((set) => set.length > 1),
    apart: [...record.apart.filter((held) => held !== id), id],
  };
  return stay.length > 1 ? withJoined(left, stay) : left;
}

export function serializeVersionsByHand(record: VersionsByHand): string {
  return JSON.stringify(record);
}

const ids = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === 'string' && id !== '');

/** Reads the stored record. A missing, broken or unknown-version one leaves the versions to the titles. */
export function parseVersionsByHand(text: string | null): VersionsByHand {
  if (text === null) return NO_VERSIONS_BY_HAND;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return NO_VERSIONS_BY_HAND;
  }
  if (typeof value !== 'object' || value === null) return NO_VERSIONS_BY_HAND;
  const { schemaVersion, joined, apart } = value as Record<string, unknown>;
  if (schemaVersion !== SCHEMA_VERSION || !Array.isArray(joined) || !joined.every(ids) || !ids(apart)) return NO_VERSIONS_BY_HAND;
  return { schemaVersion: SCHEMA_VERSION, joined, apart };
}

/**
 * The pieces a piece may be joined to, the likeliest first: by how many words of the title they share, then the same
 * composer, then by title. `own` (the piece and its versions) are left out.
 */
export function likelySongs(piece: VersionPiece, offered: readonly VersionPiece[], own: ReadonlySet<string>): string[] {
  const words = (title: string): Set<string> => new Set(songTitleKey(title).split(' '));
  const mine = words(piece.title);
  const composer = piece.composer === undefined ? null : songTitleKey(piece.composer);
  const rows = offered.filter((p) => !own.has(p.id)).map((p) => {
    const theirs = words(p.title);
    const shared = [...theirs].filter((word) => mine.has(word)).length;
    // the share of all words of both, so a short title that is all in the other beats one long title with a word in common
    return { p, like: shared / (mine.size + theirs.size - shared), same: composer !== null && p.composer !== undefined && songTitleKey(p.composer) === composer ? 1 : 0 };
  });
  return rows.sort((a, b) => b.like - a.like || b.same - a.same || a.p.title.localeCompare(b.p.title) || a.p.id.localeCompare(b.p.id)).map((row) => row.p.id);
}
