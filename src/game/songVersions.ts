import { oneEntryEach, versionGroups, versionToOpen } from '../core/piece/versions';
import type { GameContext } from './context';
import { piecesThatAreOn, type Piece } from './pieceList';

/**
 * The songs of more than one version (ft_1_80) for the active player: each version's id to all its song's ids, easiest first.
 * A version the player turned off is not offered, and the parts of a song (ft_1_36) are never versions.
 */
export function songVersions(context: Pick<GameContext, 'pieces' | 'songs' | 'profiles'>): Map<string, readonly string[]> {
  const inSongs = context.songs.pieceIds();
  const offered = piecesThatAreOn(context.pieces.list(), context.profiles.hiddenPieces).filter((p) => !inSongs.has(p.chart.id));
  return versionGroups(offered.map((p) => ({ id: p.chart.id, title: p.chart.title, composer: p.composer, points: p.difficulty ?? null })));
}

/** How a list of the book shows the songs of more than one version (`oneEntryPieces`). */
export interface VersionList {
  groups: ReadonlyMap<string, readonly string[]>;
  /** The list holds versions, not songs (the teacher's pieces, the learned ones): a song shows only a version that is in it. */
  strict: boolean;
  /** The teacher's unfinished pieces for the player. */
  assigned: (id: string) => boolean;
  /** The version that must be the one shown (the piece whose clef flies in), or undefined. */
  shown?: string | undefined;
}

/** `pieces` with every song once, as the version it opens at (ft_1_80 rules 1 and 2). */
export function oneEntryPieces(context: Pick<GameContext, 'pieces' | 'profiles'>, pieces: readonly Piece[], list: VersionList): Piece[] {
  const { profiles } = context;
  const byId = new Map(pieces.map((p) => [p.chart.id, p]));
  const use = { chosen: profiles.chosenVersions, assigned: list.assigned, lastPlayed: (id: string) => profiles.recordFor(id)?.lastPlayedAt };
  const pick = (group: readonly string[]): string => {
    const among = list.strict ? group.filter((id) => byId.has(id)) : group;
    return list.shown !== undefined && among.includes(list.shown) ? list.shown : versionToOpen(among, use);
  };
  return oneEntryEach([...byId.keys()], list.groups, pick).flatMap((id) => byId.get(id) ?? context.pieces.find(id) ?? []);
}
