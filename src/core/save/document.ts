/**
 * `SaveDocument` (core_11; d136; contract A.2): one saved block of a player, versioned and migrated on its own, read
 * and written only through `KeyValueStore` (`src/core/progression/repository.ts`). Only the types are here the
 * documents, the one-time move and the golden tests.
 */

export type SaveDocumentName = 'profile' | 'practiceLog' | 'world' | 'curriculum' | 'knowledge';

/** A document kept once per install, not per player: the teacher's `studio` (core_17 rule 9). */
export type InstallDocumentName = 'studio';

/** An entry left out because it cannot be read: where it stood (`bars.3`), why, and the entry itself, so a copy can be kept. */
export interface DroppedEntry {
  readonly where: string;
  readonly why: string;
  readonly entry: unknown;
}

export interface SaveDocument<T> {
  readonly name: SaveDocumentName | InstallDocumentName;
  /** This document's own version, starting at 1. */
  readonly schemaVersion: number;
  /** Steps from each older version to the next; frozen once released, each with a golden test. */
  readonly migrations: readonly { readonly from: number; migrate(old: unknown): unknown }[];
  /** A fresh player's value. */
  empty(): T;
  /**
   * Any stored text of any released version (or null) to the current value; never throws on old data. With `dropped`, an
   * entry of a list or a table that cannot be read is left out and named there, so it costs itself and never the document.
   * With `known`, every entry read is added to it: it needs no second check when it is written back (`checkedText`).
   */
  parse(text: string | null, dropped?: DroppedEntry[], known?: WeakSet<object>): T;
  /** Always writes `{ schemaVersion, ...value }`. */
  serialize(value: T): string;
  /**
   * The text of `value`, checked before it is written: what cannot be read back is never saved. An unreadable entry is
   * left out and named in `dropped`; anything else unreadable throws. `known` holds the entries checked before (a log of
   * thousands of bars is written many times and only its new bars are checked).
   */
  checkedText(value: T, known: WeakSet<object>, dropped: DroppedEntry[]): string;
}
