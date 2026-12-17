/**
 * The piece maker's entry preferences: a per-device record for the writer's hand and keyboard, kept apart from
 * the player save. AX-3 provisional: the setting lives per device rather than per player, because it is about the
 * writer's hand and keyboard, not progress; it is cheap to move later. Pure: storage is in the caller.
 */

import type { TakeGrid } from './recordTake';

/** Version of the stored record; a change needs a migration step here. */
export const ENTRY_PREFS_VERSION = 1;

/** The key the record is stored under. Outside `pianor/`, so profile saves never touch it. */
export const ENTRY_PREFS_KEY = 'pianor-editor/entry-prefs';

export interface EntryPrefs {
  readonly schemaVersion: 1;
  /** A short tap enters an eighth note instead of a quarter note. */
  readonly shortTapEighth: boolean;
  /** The vim keys are on (ft_1_02e). Optional and additive (no version bump): absent reads as off. */
  readonly vimKeys?: boolean;
  /** The keyboard cursor follows the pointer over the staff (ft_1_02d.AC34). Optional and additive: absent reads as off. */
  readonly followPointer?: boolean;
  /**
   * What a played key does (ft_1_02f.AC1): `step` writes it at the cursor of its staff, its length from the hold (ft_1_02d.AC9);
   * `played` arms the take, which writes keys as they are played in time; `off` only sounds. Optional and additive: absent
   * reads as `step`, as before.
   */
  readonly writeMode?: WriteMode;
  /** The grid a take snaps to (ft_1_02f.AC3). Optional and additive: absent reads as the eighth. */
  readonly takeGrid?: TakeGrid;
  /** The new piece card asks title, time, key and tempo (ft_1_02f.AC8). Optional and additive: absent reads as on. */
  readonly askOnNew?: boolean;
  /** The click sounds while a take runs (ft_1_02f.AC9). Optional and additive: absent reads as on. */
  readonly takeClick?: boolean;
}

export type WriteMode = 'off' | 'step' | 'played';
const WRITE_MODES: readonly WriteMode[] = ['off', 'step', 'played'];
const TAKE_GRIDS: readonly TakeGrid[] = ['quarter', 'eighth', 'sixteenth'];

/** The write mode of a record (absent: `step`). */
export function writeModeOf(prefs: EntryPrefs): WriteMode {
  return prefs.writeMode ?? 'step';
}

/** The take's grid of a record (absent: the eighth). */
export function takeGridOf(prefs: EntryPrefs): TakeGrid {
  return prefs.takeGrid ?? 'eighth';
}

/** The record a fresh device uses: every option off. */
export const DEFAULT_ENTRY_PREFS: EntryPrefs = { schemaVersion: ENTRY_PREFS_VERSION, shortTapEighth: false };

/** The record as stored (JSON). */
export function serializeEntryPrefs(prefs: EntryPrefs): string {
  return JSON.stringify({
    schemaVersion: prefs.schemaVersion, shortTapEighth: prefs.shortTapEighth, ...(prefs.vimKeys ? { vimKeys: true } : {}), ...(prefs.followPointer ? { followPointer: true } : {}),
    ...(prefs.writeMode && prefs.writeMode !== 'step' ? { writeMode: prefs.writeMode } : {}), ...(prefs.takeGrid && prefs.takeGrid !== 'eighth' ? { takeGrid: prefs.takeGrid } : {}),
    ...(prefs.askOnNew === false ? { askOnNew: false } : {}), ...(prefs.takeClick === false ? { takeClick: false } : {}),
  });
}

/**
 * Reads the stored record. A missing, broken, unknown-version or mistyped record reads as the default (off), so a damaged
 * record never changes how the writer's keys behave.
 */
export function parseEntryPrefs(text: string | null): EntryPrefs {
  if (text === null) return DEFAULT_ENTRY_PREFS;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return DEFAULT_ENTRY_PREFS;
  }
  if (typeof value !== 'object' || value === null) return DEFAULT_ENTRY_PREFS;
  const { schemaVersion, shortTapEighth, vimKeys, followPointer, writeMode, takeGrid, askOnNew, takeClick } = value as Record<string, unknown>;
  if (schemaVersion !== ENTRY_PREFS_VERSION || typeof shortTapEighth !== 'boolean') return DEFAULT_ENTRY_PREFS;
  // a mistyped optional field reads as its default and never spoils the settings beside it
  return {
    schemaVersion: ENTRY_PREFS_VERSION, shortTapEighth, ...(vimKeys === true ? { vimKeys: true } : {}), ...(followPointer === true ? { followPointer: true } : {}),
    ...(WRITE_MODES.includes(writeMode as WriteMode) && writeMode !== 'step' ? { writeMode: writeMode as WriteMode } : {}),
    ...(TAKE_GRIDS.includes(takeGrid as TakeGrid) && takeGrid !== 'eighth' ? { takeGrid: takeGrid as TakeGrid } : {}),
    ...(askOnNew === false ? { askOnNew: false } : {}), ...(takeClick === false ? { takeClick: false } : {}),
  };
}
