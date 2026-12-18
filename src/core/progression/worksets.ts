/**
 * The player's three worksets in the piece book (ft_1_65): short lists of the pieces they work on, each behind a numbered
 * ribbon on the book's right page. A workset only holds what this player put there (or the first fill put there), so a
 * piece another player adds never shows in it; the book's All still lists every piece. Pure rules; the book only calls them.
 */
import type { PiecesSettings } from './pieceSwitch';

export const WORKSETS = [1, 2, 3] as const;
export type Workset = (typeof WORKSETS)[number];

/** AX-3 provisional (TODO(R2) in ft_1_65): the first fill takes the pieces played within this many days. */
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

/** The settings with a piece put into workset `n` (at its end) or taken out of it; the other worksets keep theirs. */
export function withInWorkset(settings: PiecesSettings, n: Workset, pieceId: string, inside: boolean): PiecesSettings {
  const sets = (settings.worksets ?? EMPTY).map((ids) => [...ids]) as [string[], string[], string[]];
  const rest = sets[n - 1]!.filter((id) => id !== pieceId);
  sets[n - 1] = inside ? [...rest, pieceId] : rest;
  return { ...settings, worksets: sets };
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

/** The settings with the worksets made: `ids` in workset 1, which the book then opens at when it holds any. */
export function withFirstFill(settings: PiecesSettings, ids: readonly string[]): PiecesSettings {
  const made: PiecesSettings = { ...settings, worksets: [[...new Set(ids)], [], []] };
  return ids.length > 0 ? { ...made, workset: 1 } : made;
}
