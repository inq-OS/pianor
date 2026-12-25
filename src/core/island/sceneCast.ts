/**
 * The cast of a scene as a power user changes it by hand (ft_Y_20.AC9): who is brought here or sent away lies over who stands
 * here by the day, so the figures, their voices and their talks all follow it. Never saved. Pure.
 */
import type { CharacterDef } from '../character/character';
import type { SceneData, StandingPlace } from '../scene/scene';
import { placesInstead } from '../scene/ground';
import type { CastToday } from './castToday';
import { placeAlone, type LoneEvening } from './stormEvening';
import { characterPlace, mayStandIn, wandererPlace, type Roamer } from './haunts';

/** Who was brought here (true) or sent away (false), by id. */
export type CastChanges = ReadonlyMap<string, boolean>;

/** A scene as people stand in it: a wanderer in the scene itself, a character in the place that scene is a part of (the docks, for their hut). */
export interface CastScene { readonly own: string; readonly characters: string }

/** One who can be in a scene, and the place there that is theirs. */
export interface ScenePerson { readonly id: string; readonly wanderer: boolean; readonly place: StandingPlace | undefined }

/** Whether one is here, can be brought here, finds it full, or never comes to this scene. */
export type CastState = 'here' | 'free' | 'full' | 'never';

/** Everybody the game has, with their place in `scene`: none in a scene they never come to; `lone`: the stormy evening one plays through alone. */
export function scenePeople(scene: Pick<SceneData, 'id' | 'places'>, at: CastScene, characters: Iterable<CharacterDef>, wanderers: Iterable<Roamer & { readonly id: string }>, lone?: LoneEvening): ScenePerson[] {
  const alone = placeAlone(scene, at.characters, lone);
  return [
    ...[...characters].map((c) => ({ id: c.id, wanderer: false, place: alone.get(c.id) ?? (mayStandIn(c, at.characters) ? characterPlace(c, scene, at.characters) : undefined) })),
    ...[...wanderers].map((w) => ({ id: w.id, wanderer: true, place: mayStandIn(w, at.own) ? wandererPlace(scene) : undefined })),
  ];
}

/** Who of `people` stands here in `cast`. */
export function castHereNow(cast: Pick<CastToday, 'characters' | 'wanderers'>, at: CastScene, people: readonly ScenePerson[]): Set<string> {
  return new Set(people.filter((p) => (p.wanderer ? cast.wanderers[p.id]?.scene === at.own : p.place !== undefined && cast.characters[p.id] === at.characters)).map((p) => p.id));
}

/** `cast` with `changes` over it: one brought here stands nowhere else, and one sent away stands nowhere. */
export function withChanges(cast: CastToday, at: CastScene, people: readonly ScenePerson[], changes: CastChanges): CastToday {
  if (changes.size === 0) return cast;
  const characters = { ...cast.characters }, picked = { ...cast.picked }, wanderers = { ...cast.wanderers };
  for (const { id, wanderer } of people) {
    const here = changes.get(id);
    if (here === undefined) continue;
    if (wanderer) {
      if (here) wanderers[id] = { ...wanderers[id], scene: at.own };
      else if (wanderers[id]?.scene === at.own) delete wanderers[id];
    } else for (const of of [characters, picked]) {
      if (here) of[id] = at.characters;
      else if (of[id] === at.characters) delete of[id];
    }
  }
  return { ...cast, characters, picked, wanderers };
}

/** How each of `people` stands to the scene, `here` being those in it: a place is free for one while nobody holds it, or while there is a free one instead (`placesInstead`). */
export function castStates(scene: Pick<SceneData, 'places' | 'ground'>, people: readonly ScenePerson[], here: ReadonlySet<string>): Map<string, CastState> {
  const homes = people.flatMap((p) => (here.has(p.id) && p.place ? [p.place] : []));
  const fits = (place: StandingPlace) => { const instead = placesInstead(scene, place); return homes.filter((h) => instead.includes(h)).length < instead.length; };
  return new Map(people.map(({ id, place }) => [id, here.has(id) ? 'here' : !place ? 'never' : fits(place) ? 'free' : 'full']));
}

/** `changes` once `id` is brought here or sent away; nothing is kept of one who stands as by the day (`byDay`). */
export function changed(changes: CastChanges, byDay: ReadonlySet<string>, id: string, here: boolean): Map<string, boolean> {
  const next = new Map(changes);
  if (byDay.has(id) === here) next.delete(id);
  else next.set(id, here);
  return next;
}
