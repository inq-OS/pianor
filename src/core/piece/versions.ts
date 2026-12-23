/**
 * The versions of one song (ft_1_80): arrangements of the same music at another difficulty (a beginner's, the full one),
 * each a piece of its own with its own notes and records. The book lists the song once and the practice screen switches
 * between them. Not the parts of a song (ft_1_36), which are different bars of one work. Pure rules; the screens call them.
 */

/** What tells which song a piece is a version of, and how hard it is. */
export interface VersionPiece {
  id: string;
  title: string;
  composer?: string | undefined;
  /** Difficulty in points, null when not known. */
  points: number | null;
}

/** Words that name a version, not the song, when they stand in brackets after a title: "Nuages (beginner)". */
const VERSION_WORDS = /\s*[([](?:very |super )?(?:beginners?|easy|easier|simple|simplified|normal|intermediate|advanced|original|full)(?: version| arrangement)?[)\]]\s*$/i;

/** A title as versions are matched: without a version's word in brackets, accents, case and punctuation. */
export function songTitleKey(title: string): string {
  const song = title.replace(VERSION_WORDS, '');
  const key = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return key(song) || key(title);
}

/** Easiest first; one of unknown difficulty after the others, ties by id, so the order never changes from visit to visit. */
const byDifficulty = (a: VersionPiece, b: VersionPiece): number =>
  (a.points ?? Infinity) === (b.points ?? Infinity) ? a.id.localeCompare(b.id) : (a.points ?? Infinity) - (b.points ?? Infinity);

/** What was joined and separated by hand (`versionsByHand.ts`): it comes before the titles. */
export interface VersionLinks {
  readonly joined: readonly (readonly string[])[];
  readonly apart: readonly string[];
}

/** The sets of pieces that are one song by their title, single pieces too: same title (`songTitleKey`), no two composers. */
function songsByTitle(pieces: readonly VersionPiece[]): VersionPiece[][] {
  const titles = new Map<string, VersionPiece[]>();
  const songs: VersionPiece[][] = [];
  for (const piece of pieces) {
    const key = songTitleKey(piece.title);
    if (key === '') songs.push([piece]);
    else titles.set(key, [...(titles.get(key) ?? []), piece]);
  }
  for (const same of titles.values()) {
    const composerOf = (p: VersionPiece): string => (p.composer === undefined ? '' : songTitleKey(p.composer));
    const composers = [...new Set(same.map(composerOf).filter((c) => c !== ''))];
    if (composers.length <= 1) songs.push(same);
    else songs.push(...composers.map((c) => same.filter((p) => composerOf(p) === c)), ...same.filter((p) => composerOf(p) === '').map((p) => [p]));
  }
  return songs;
}

/**
 * The songs of more than one version among `pieces`: each version's id to all ids of its song, easiest first. Versions have the
 * same title and no two composers: when pieces of one title name different composers, only those of one composer belong
 * together, and a piece that names none stays alone, as nobody can say whose it is. What was done by hand comes first: a
 * piece set apart has no version by its title, and pieces joined are one song with all their versions.
 */
export function versionGroups(pieces: readonly VersionPiece[], byHand: VersionLinks = { joined: [], apart: [] }): Map<string, readonly string[]> {
  const apart = new Set(byHand.apart);
  // the composers of a title are counted with the pieces set apart, so one that leaves never makes a song of two others
  let songs = songsByTitle(pieces).flatMap((song) => [song.filter((p) => !apart.has(p.id)), ...song.filter((p) => apart.has(p.id)).map((p) => [p])]);
  for (const set of byHand.joined) {
    const held = songs.filter((song) => song.some((p) => set.includes(p.id)));
    if (held.length > 1) songs = [...songs.filter((song) => !held.includes(song)), held.flat()];
  }
  const groups = new Map<string, readonly string[]>();
  for (const song of songs) {
    if (song.length < 2) continue;
    const ids = [...song].sort(byDifficulty).map((p) => p.id);
    for (const id of ids) groups.set(id, ids);
  }
  return groups;
}

/** What decides which version a song opens at. */
export interface VersionUse {
  /** The versions the player switched to, the latest at the end (`PiecesSettings.versions`): the latest that is offered counts. */
  chosen: readonly string[];
  /** Whether the teacher gave the player this version and it is not finished. */
  assigned: (id: string) => boolean;
  /** When the player last played it (ISO), undefined when never. */
  lastPlayed: (id: string) => string | undefined;
}

/**
 * The version a song opens at, of `ids` (easiest first, at least one): the teacher's unfinished one, so homework is what is
 * played; else the one the player switched to last; else the one played last; else the easiest.
 */
export function versionToOpen(ids: readonly string[], use: VersionUse): string {
  const assigned = ids.filter(use.assigned);
  const from = assigned.length > 0 ? assigned : ids;
  const chosen = [...use.chosen].reverse().find((id) => from.includes(id));
  if (chosen !== undefined) return chosen;
  const played = from.flatMap((id) => {
    const at = use.lastPlayed(id);
    return at === undefined ? [] : [{ id, at: Date.parse(at) }];
  });
  return played.sort((a, b) => b.at - a.at)[0]?.id ?? from[0]!;
}

/** `ids` with every song once, at the place of its first version there; `pick` says which version stands for the song. */
export function oneEntryEach(ids: readonly string[], groups: ReadonlyMap<string, readonly string[]>, pick: (group: readonly string[]) => string): string[] {
  const done = new Set<readonly string[]>();
  return ids.flatMap((id) => {
    const group = groups.get(id);
    if (!group) return [id];
    if (done.has(group)) return [];
    done.add(group);
    return [pick(group)];
  });
}
