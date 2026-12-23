import { oneEntryEach, versionGroups, versionToOpen, type VersionPiece } from '../core/piece/versions';
import { complexityOf } from '../core/properties/complexity';
import { t } from '../core/text/strings';
import type { GameContext } from './context';
import { piecesThatAreOn, type Piece } from './pieceList';
import { versionsLookAlike, type VersionFacts } from './ui/sharp/versionShapes';

/** The pieces that can be versions of a song (ft_1_80) for the active player: those that are on. */
export function versionPieces(context: Pick<GameContext, 'pieces' | 'songs' | 'profiles'>): VersionPiece[] {
  return asVersions(context, piecesThatAreOn(context.pieces.list(), context.profiles.hiddenPieces));
}

/** Every version of the piece's song, those the active player turned off too: what is joined by hand holds for every player. */
export function wholeSong(context: Pick<GameContext, 'pieces' | 'songs' | 'versionsByHand'>, id: string): readonly string[] {
  return versionGroups(asVersions(context, context.pieces.list()), context.versionsByHand.now()).get(id) ?? [id];
}

/** The parts of a song (ft_1_36) are never versions. */
function asVersions(context: Pick<GameContext, 'songs'>, pieces: readonly Piece[]): VersionPiece[] {
  const inSongs = context.songs.pieceIds();
  return pieces.filter((p) => !inSongs.has(p.chart.id))
    .map((p) => ({ id: p.chart.id, title: p.chart.title, composer: p.composer, points: p.difficulty ?? null }));
}

/** What each of a song's versions shows of itself; two that would look the same are told apart by how many notes they have. */
export function versionFacts(versions: readonly Piece[]): VersionFacts[] {
  const facts = versions.map(({ chart, difficulty }): VersionFacts => ({ points: difficulty ?? null, shortest: Math.min(...chart.notes.map((n) => n.dur)) / chart.ppq, bars: chart.bars.length }));
  return versionsLookAlike(facts) ? facts.map((f, i) => ({ ...f, notes: versions[i]!.chart.notes.length })) : facts;
}

/** The same in words, for the tooltip: "Beginner, 12 bars". */
export function versionLabel(facts: VersionFacts): string {
  return [...(facts.points === null ? [] : [t(`grade.${complexityOf(facts.points).grade}`)]), t('practice.versionBars', { n: facts.bars }), ...(facts.notes === undefined ? [] : [t('practice.versionNotes', { n: facts.notes })])].join(', ');
}

/**
 * The songs of more than one version (ft_1_80) for the active player: each version's id to all its song's ids, easiest first.
 * A version the player turned off is not offered, and the parts of a song (ft_1_36) are never versions.
 */
export function songVersions(context: Pick<GameContext, 'pieces' | 'songs' | 'profiles' | 'versionsByHand'>): Map<string, readonly string[]> {
  return versionGroups(versionPieces(context), context.versionsByHand.now());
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
