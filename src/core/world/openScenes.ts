/**
 * Which scenes of Keri are open (ft_1_19, d113): every scene the maintainer confirmed ready (no `closed` mark), and every scene for a
 * power user (ft_Y_18, d315). No level opens or locks a scene. Pure: the scenes come from the world model.
 */

/** A scene of the world model, as far as this rule needs it. */
export interface ScenePlace {
  id: string;
  /** Closed to every player but a power user, until the maintainer opens it (unfinished, or not open yet). */
  closed?: boolean | undefined;
}

/** The scenes open to a player, in the world model's order: every one not closed; every scene for a power user (`fullAccess`). */
export function openScenes(scenes: readonly ScenePlace[], fullAccess = false): string[] {
  return scenes.filter((scene) => fullAccess || scene.closed !== true).map((scene) => scene.id);
}
