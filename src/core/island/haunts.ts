/**
 * Where on Keri a character is drawn to and where it stands there (d376): a place says what it is, a character what it
 * likes, so it moves round the island from day to day, is met most often where it belongs, and finds a new scene by itself.
 * Pure; the numbers are content (`content/characters/<id>.json`, `content/world/wanderers.json`). AX-3 provisional.
 */
import { z } from 'zod';
import type { CharacterDef } from '../character/character';
import type { SceneId } from '../contracts';
import { Random } from '../random';
import type { SceneData, StandingPlace } from '../scene/scene';
import { placeKindSchema, type PlaceKind } from '../world/placeKind';
import type { Moment } from './habits';

/** A scene as a place to be in (`content/world/keri.json`): the part of the island it belongs to (absent, one of its own) and what it is. */
export interface Haunt { readonly id: SceneId; readonly area?: string | undefined; readonly kinds?: readonly PlaceKind[] | undefined }

/** What draws a character to a place: a kind weighs as much as it is liked, one not named weighs 1. */
export type Likes = Readonly<Partial<Record<PlaceKind, number>>>;
export const likesSchema = z.partialRecord(placeKindSchema, z.number().positive());

/** Who goes where: only to `scenes`, or, with none named, to any scene of Keri. */
export interface Roamer { readonly scenes?: readonly SceneId[] | undefined; readonly likes?: Likes | undefined }

/** Whether `who` may be met in `scene`. */
export function mayStandIn(who: Roamer, scene: SceneId): boolean {
  return who.scenes === undefined || who.scenes.includes(scene);
}

/**
 * The scene for the day among the `open` ones, undefined with none it goes to: first a part of the island, by its best liked
 * kind, then one of that part's scenes in the same way, so many scenes in one part do not make it likelier.
 */
export function drawScene(random: Random, who: Roamer, open: readonly Haunt[]): SceneId | undefined {
  const draws = (h: Haunt) => (h.kinds?.length ? Math.max(...h.kinds.map((k) => who.likes?.[k] ?? 1)) : 1);
  // with nothing left that draws it, it still comes somewhere
  const own = open.filter((h) => mayStandIn(who, h.id)), some = own.some((h) => draws(h) > 0);
  const pull = (h: Haunt) => (some ? draws(h) : 1);
  const areas = new Map<string, Haunt[]>();
  for (const h of own) if (pull(h) > 0) areas.set(h.area ?? h.id, [...(areas.get(h.area ?? h.id) ?? []), h]);
  if (areas.size === 0) return undefined;
  const area = random.weighted([...areas.values()].map((hs) => [hs, Math.max(...hs.map(pull))] as const));
  return random.weighted(area.map((h) => [h.id, pull(h)] as const));
}

/** The scene `who` is in on day `n` after the moves of the day so far (ft_1_25.AC8): drawn anew at each move, so it may also stay. */
export function sceneAt(stream: string, who: Roamer & { readonly id: string }, n: number, moment: Pick<Moment, 'move'>, open: readonly Haunt[]): SceneId | undefined {
  return drawScene(moment.move > 0 ? Random.derive(stream, who.id, n, 'move', moment.move) : Random.derive(stream, who.id, n), who, open);
}

/** Where `def` stands in `scene`: its own place there, else the scene's last; nowhere in a part of a place (`whole`) whose own place is outside that part. */
export function characterPlace(def: Pick<CharacterDef, 'places'>, scene: Pick<SceneData, 'id' | 'places'>, whole: SceneId = scene.id): StandingPlace | undefined {
  const own = def.places?.[scene.id];
  if (own === undefined && whole !== scene.id && def.places?.[whole] !== undefined) return undefined;
  return scene.places.find((p) => p.id === own) ?? scene.places.at(-1);
}

/** Where a wanderer stands in `scene`: the first place near enough to talk at (a far one is drawn smaller), else the first; never one seen through the picture. */
export function wandererPlace(scene: Pick<SceneData, 'places'>): StandingPlace | undefined {
  const near = scene.places.filter((p) => !p.beyond);
  return near.find((p) => (p.scale ?? 1) === 1) ?? near[0];
}
