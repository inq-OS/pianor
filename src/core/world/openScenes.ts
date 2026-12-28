/**
 * Which scenes of Keri are open (ft_1_19, d113): every scene the maintainer confirmed ready (no `closed` mark), and every scene for a
 * power user (ft_Y_20, d317). No level opens or locks a scene. Pure: the scenes come from the world model.
 */

/** A scene of the world model, as far as this rule needs it. */
export interface ScenePlace {
  id: string;
  /** Closed to every player but a power user, until the maintainer opens it (unfinished, or not open yet). */
  closed?: boolean | undefined;
  /** The scene this one is a part of: it closes with it, and its characters stand here. */
  within?: string | undefined;
  /** Nobody can stand here yet: its scene file has no places. */
  empty?: boolean | undefined;
}

/** The scenes open to a player, in the world model's order: every one that is not closed nor part of a closed one; every scene for a power user (`fullAccess`). */
export function openScenes(scenes: readonly ScenePlace[], fullAccess = false): string[] {
  const shut = new Set(scenes.filter((scene) => scene.closed === true).map((scene) => scene.id));
  return scenes.filter((scene) => fullAccess || !(shut.has(scene.id) || (scene.within !== undefined && shut.has(scene.within)))).map((scene) => scene.id);
}

/** The places on the map: every scene but the parts of another (the docks' hut), where the place's own characters are met. */
export const wholePlaces = <S extends ScenePlace>(scenes: readonly S[]): S[] => scenes.filter((scene) => scene.within === undefined);

/** The places a character is drawn to: those of the map where somebody can stand. */
export const meetingPlaces = <S extends ScenePlace>(scenes: readonly S[]): S[] => wholePlaces(scenes).filter((scene) => scene.empty !== true);

/** The scene whose characters stand in scene `id`: its own, or the place it is a part of (the docks' for their hut). */
export function castSceneOf(scenes: readonly ScenePlace[], id: string): string {
  return scenes.find((scene) => scene.id === id)?.within ?? id;
}

/**
 * The ways out of a scene that show (ft_1_24.AC9): every one to the room or the map, and every one to a scene open to this
 * player; a way to a closed scene stays hidden until the maintainer opens it (d113), but a power user sees it (`fullAccess`).
 */
export function reachableExits<E extends { to: string }>(exits: readonly E[], scenes: readonly ScenePlace[], fullAccess = false): E[] {
  const open = new Set(openScenes(scenes, fullAccess));
  return exits.filter((exit) => exit.to === 'room' || exit.to === 'map' || open.has(exit.to));
}
