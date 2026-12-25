/**
 * The player's three worksets in the piece book (ft_1_65): short lists of the pieces they work on, each behind a numbered
 * ribbon on the book's right page. A workset only holds what this player put there (or the first fill put there), so a
 * piece another player adds never shows in it; the book's All still lists every piece. Pure rules; the book only calls them.
 */
import type { PiecesSettings } from './pieceSwitch';

export const WORKSETS = [1, 2, 3] as const;
export type Workset = (typeof WORKSETS)[number];

/** AX-3 provisional: the first fill takes the pieces played within this many days. */
export const WORKSET_RULES = { firstFillDays: 14 };

const EMPTY: readonly [string[], string[], string[]] = [[], [], []];

/** Whether the worksets were made (filled once) for this player. */
export function worksetsMade(settings: PiecesSettings): boolean {
  return settings.worksets !== undefined;
}

/** The piece ids in workset `n`, in the order they were put in. */
export function worksetIds(settings: PiecesSettings, n: Workset): readonly string[] {
  return (settings.worksets ?? EMPTY)[n - 1]!;
}

export function isInWorkset(settings: PiecesSettings, n: Workset, pieceId: string): boolean {
  return worksetIds(settings, n).includes(pieceId);
}

/**
 * The settings with a piece put into workset `n` (at its end) or taken out of it; the other worksets keep theirs. `at` (ISO)
 * is kept as when it was put in (`worksetAdded`, the tidy card's clock), and dropped once the piece is in no workset.
 */
export function withInWorkset(settings: PiecesSettings, n: Workset, pieceId: string, inside: boolean, at?: string): PiecesSettings {
  const sets = (settings.worksets ?? EMPTY).map((ids) => [...ids]) as [string[], string[], string[]];
  const rest = sets[n - 1]!.filter((id) => id !== pieceId);
  sets[n - 1] = inside ? [...rest, pieceId] : rest;
  const added = { ...settings.worksetAdded };
  if (inside && at !== undefined && added[pieceId] === undefined) added[pieceId] = at;
  if (!sets.some((ids) => ids.includes(pieceId))) delete added[pieceId];
  const next: PiecesSettings = { ...settings, worksets: sets, worksetAdded: added };
  if (Object.keys(added).length === 0) delete next.worksetAdded;
  return next;
}

/** The settings with every piece of `ids` taken out of workset `n` at once (the tidy card's "all", ft_1_65 rule 8). */
export function withOutOfWorkset(settings: PiecesSettings, n: Workset, ids: readonly string[]): PiecesSettings {
  return ids.reduce((s, id) => withInWorkset(s, n, id, false), settings);
}

/** What a take-out leaves to put back (ft_1_65 rule 5): the ids taken out of workset `n`, where they stood and when each was put in. */
export interface TakenOut {
  n: Workset;
  ids: readonly string[];
  index: number;
  added: Readonly<Record<string, string>>;
}

/** The ids of `ids` that workset `n` holds, taken out, with their place and put-in times kept for `withPutBack`; null when it holds none. */
export function takenOut(settings: PiecesSettings, n: Workset, ids: readonly string[]): TakenOut | null {
  const set = worksetIds(settings, n);
  const held = set.filter((id) => ids.includes(id));
  if (held.length === 0) return null;
  const added: Record<string, string> = {};
  for (const id of held) { const at = settings.worksetAdded?.[id]; if (at !== undefined) added[id] = at; }
  return { n, ids: held, index: set.indexOf(held[0]!), added };
}

/** The settings with what was taken out put back as it was: at its old place in its workset, with its old put-in times (the undo after a take-out). */
export function withPutBack(settings: PiecesSettings, back: TakenOut): PiecesSettings {
  const sets = (settings.worksets ?? EMPTY).map((ids) => [...ids]) as [string[], string[], string[]];
  const rest = sets[back.n - 1]!.filter((id) => !back.ids.includes(id));
  sets[back.n - 1] = [...rest.slice(0, back.index), ...back.ids, ...rest.slice(back.index)];
  const added = { ...settings.worksetAdded, ...back.added };
  return { ...settings, worksets: sets, ...(Object.keys(added).length > 0 ? { worksetAdded: added } : {}) };
}

/** The workset the book opens at: the one opened last, or null (All) when none was. */
export function lastWorkset(settings: PiecesSettings): Workset | null {
  return settings.workset ?? null;
}

/** The settings with workset `n` kept as the one opened last (the worksets made, empty, when they were not). */
export function withWorksetOpened(settings: PiecesSettings, n: Workset): PiecesSettings {
  return { ...settings, worksets: settings.worksets ?? [[], [], []], workset: n };
}

/** What the first fill reads: each played piece's last play, the teacher's pieces for the player, the pinned ones. */
export interface FirstFillFrom {
  played: readonly { id: string; lastPlayedAt: string }[];
  assigned: readonly string[];
  pinned: readonly string[];
  now: Date;
}

/**
 * Workset 1 on the book's first open (ft_1_65 rule 3): the pinned pieces, then the teacher's, then those played within
 * `WORKSET_RULES.firstFillDays`, latest first; each once.
 */
export function firstFill(from: FirstFillFrom): string[] {
  const since = from.now.getTime() - WORKSET_RULES.firstFillDays * 24 * 3600 * 1000;
  const recent = from.played
    .filter((p) => Date.parse(p.lastPlayedAt) >= since)
    .sort((a, b) => Date.parse(b.lastPlayedAt) - Date.parse(a.lastPlayedAt))
    .map((p) => p.id);
  return [...new Set([...from.pinned, ...from.assigned, ...recent])];
}

/** The settings with the worksets made: `ids` in workset 1 (put in `at`, when given), which the book then opens at when it holds any. */
export function withFirstFill(settings: PiecesSettings, ids: readonly string[], at?: string): PiecesSettings {
  const unique = [...new Set(ids)];
  const made: PiecesSettings = { ...settings, worksets: [unique, [], []], ...(at !== undefined && unique.length > 0 ? { worksetAdded: Object.fromEntries(unique.map((id) => [id, at])) } : {}) };
  return ids.length > 0 ? { ...made, workset: 1 } : made;
}

/**
 * The tidy card's numbers (ft_1_65 rule 8), on Admin > System config. AX-3 provisional: a workset
 * longer than two spreads (20 pieces) is offered for tidying; a mastered piece is a candidate after 7 days unplayed, any
 * piece after 14, a piece never played after 14 days in the workset; at most 6 candidates a card, the longest idle first.
 */
export const TIDY_RULES = { overPieces: 20, masteredDays: 7, idleDays: 14, unplayedDays: 14, rows: 6 };

/** Why a piece is offered for taking out, with its days: mastered (gold clef) and unplayed, unplayed, or never played since put in. */
export type TidyReason = 'mastered' | 'idle' | 'unplayed';
export interface TidyCandidate {
  id: string;
  reason: TidyReason;
  days: number;
}

/** What the tidy card reads about each piece of the open workset. */
export interface TidyFrom {
  /** The workset's pieces, in the order put in. */
  ids: readonly string[];
  /** Each piece's last play (ISO), absent when never played. */
  lastPlayed: (id: string) => string | undefined;
  /** When each piece was put in (`worksetAdded`). */
  added: Readonly<Record<string, string>>;
  /** Pieces with a gold clef. */
  mastered: ReadonlySet<string>;
  /** Never candidates: the teacher's pieces (curriculum is the teacher's job) and pieces half learned (their recall check is due, AX-0). */
  kept: ReadonlySet<string>;
  now: Date;
}

const DAY_MS = 24 * 3600 * 1000;
const daysSince = (iso: string, now: Date): number => Math.floor((now.getTime() - Date.parse(iso)) / DAY_MS);

/**
 * The tidy card's candidates (ft_1_65 rule 8): pieces of the workset that rest, each with its reason and days, the longest
 * idle first, at most `TIDY_RULES.rows`; none when the workset is not longer than `TIDY_RULES.overPieces`.
 */
export function tidyCandidates(from: TidyFrom): TidyCandidate[] {
  if (from.ids.length <= TIDY_RULES.overPieces) return [];
  const out: TidyCandidate[] = [];
  for (const id of from.ids) {
    if (from.kept.has(id)) continue;
    const last = from.lastPlayed(id);
    if (last === undefined) {
      const added = from.added[id];
      const days = added === undefined ? 0 : daysSince(added, from.now);
      if (added !== undefined && days >= TIDY_RULES.unplayedDays) out.push({ id, reason: 'unplayed', days });
      continue;
    }
    const days = daysSince(last, from.now);
    if (from.mastered.has(id) && days >= TIDY_RULES.masteredDays) out.push({ id, reason: 'mastered', days });
    else if (days >= TIDY_RULES.idleDays) out.push({ id, reason: 'idle', days });
  }
  return out.sort((a, b) => b.days - a.days).slice(0, TIDY_RULES.rows);
}

/**
 * What the tidy card reads when a workset holds songs (ft_1_80 rule 6): one id a song (its first version there), last played when
 * any version was, put in when the latest was, kept when any version is, mastered only when all are.
 */
export function tidySongs(from: TidyFrom, versionsOf: (id: string) => readonly string[]): TidyFrom {
  const ids = from.ids.filter((id, i) => !from.ids.slice(0, i).some((before) => versionsOf(id).includes(before)));
  const latest = (times: (string | undefined)[]): string | undefined => times.filter((at) => at !== undefined).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  return {
    ids,
    lastPlayed: (id) => latest(versionsOf(id).map(from.lastPlayed)),
    added: Object.fromEntries(ids.flatMap((id) => {
      const at = latest(versionsOf(id).map((v) => from.added[v]));
      return at === undefined ? [] : [[id, at]];
    })),
    mastered: new Set(ids.filter((id) => versionsOf(id).every((v) => from.mastered.has(v)))),
    kept: new Set(ids.filter((id) => versionsOf(id).some((v) => from.kept.has(v)))),
    now: from.now,
  };
}

/** Whether the tidy card may show today (at most once a day, ft_1_65 rule 8): `today` is the player's day. */
export function tidyDueToday(settings: PiecesSettings, today: string): boolean {
  return settings.tidyShownOn !== today;
}

/** The settings with the tidy card kept as shown on `today`. */
export function withTidyShown(settings: PiecesSettings, today: string): PiecesSettings {
  return { ...settings, tidyShownOn: today };
}
