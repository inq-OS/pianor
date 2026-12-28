/**
 * What is heard of a place from another (ft_1_82 rule 26): whoever plays somewhere on Keri is heard nearby, softer and duller the
 * farther it is, and through the window of the warden's house as through a wall. Distances are Keri's own, in metres
 * (`content/world/keri.json`). Pure.
 */
import type { SceneId } from '../contracts';

/** A point of the island in its local metres. */
export interface Spot { readonly x: number; readonly y: number }

/** Where the student listens: a point of Keri, under a roof with a window open, or over the map as from high up. */
export interface Ear extends Spot { readonly through?: 'window' | 'air' }

/** Music from a place as it reaches the student: how loud beside music where they stand (1), and the highest tone (Hz) left of it. */
export interface Heard { readonly at: SceneId; readonly level: number; readonly toneHz: number }

/**
 * `AX-3 provisional:` it is half as loud every so many metres from where it plays (as one over the distance, not as real air would
 * have it, or nothing would be heard past the next house), nothing is heard past `far`, the tone left at no distance and the metres
 * in which it falls to a third, what a window lets through, and how high up the map is.
 */
export const EARSHOT_RULES = { half: 90, far: 120, toneHz: 12000, dulls: 90, window: { level: 0.75, toneHz: 2000 }, high: 30 };

/** Music right where the student is. */
export const heardHere = (at: SceneId): Heard => ({ at, level: 1, toneHz: 20000 });

/** How `place` is heard from `ear`; null where it is too far. */
export function heardFrom(ear: Ear, place: Spot & { readonly id: SceneId }): Heard | null {
  const { half, far, toneHz, dulls, window, high } = EARSHOT_RULES;
  const metres = Math.hypot(place.x - ear.x, place.y - ear.y, ear.through === 'air' ? high : 0);
  if (metres > far) return null;
  const level = 1 / (1 + metres / half), tone = toneHz * Math.exp(-metres / dulls);
  return ear.through === 'window' ? { at: place.id, level: level * window.level, toneHz: Math.min(tone, window.toneHz) } : { at: place.id, level, toneHz: tone };
}

/** Of the places where somebody plays, the one heard best from `ear`: two at once would be two keys at once. */
export const heardBest = (ear: Ear, playing: readonly (Spot & { readonly id: SceneId })[]): Heard | null =>
  playing.flatMap((place) => heardFrom(ear, place) ?? []).reduce<Heard | null>((best, one) => (best && best.level >= one.level ? best : one), null);
