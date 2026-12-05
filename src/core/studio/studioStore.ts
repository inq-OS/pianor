/**
 * The studio document in the save store (core_17 rule 9): read and written whole under `STUDIO_KEY`, beside the players.
 * Read by the studio page (ft_1_43) and, later, by the game for the lessons it plays.
 */
import type { KeyValueStore } from '../progression/repository';
import { STUDIO_KEY, readDocument, studioDocument } from '../save/documents';
import type { Studio } from './studio';

/** The stored studio, the empty one when none is kept, or why it cannot be read (it is then left as it is). */
export async function readStudio(store: KeyValueStore): Promise<{ ok: true; studio: Studio } | { ok: false; errors: string[] }> {
  const read = readDocument(studioDocument, await store.get(STUDIO_KEY));
  return read.ok ? { ok: true, studio: read.value } : read;
}

/** Keeps the studio as it now is. */
export function writeStudio(store: KeyValueStore, studio: Studio): Promise<void> {
  return store.set(STUDIO_KEY, studioDocument.serialize(studio));
}
