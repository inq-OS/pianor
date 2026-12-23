/**
 * What exam boards (and, on one machine, a player's own plays) say of the pieces, ready for the stars (core_08 rule 26):
 * `content/grades/places.json`, written by `npm run grades:join`. A machine with plays of its own keeps a second file in
 * `private/grades/`, read in place of the first.
 */
import { existsSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import type { OutsidePlace } from '../../src/core/difficulty/index.ts';

export const PLACES_FILE = 'content/grades/places.json';
export const PRIVATE_PLACES_FILE = 'private/grades/places.json';

export const placesFileSchema = z.object({
  schemaVersion: z.literal(1),
  /** By piece id. */
  pieces: z.record(z.string(), z.object({ score: z.number().min(0), weight: z.number().min(0).max(1) })),
});
export type PlacesFile = z.infer<typeof placesFileSchema>;

/** The places of the first of `paths` that exists; none of them there, no piece has one. */
export function readPlaces(paths: readonly string[]): ReadonlyMap<string, OutsidePlace> {
  const path = paths.find((p) => existsSync(p));
  return new Map(path === undefined ? [] : Object.entries(placesFileSchema.parse(JSON.parse(readFileSync(path, 'utf-8'))).pieces));
}
