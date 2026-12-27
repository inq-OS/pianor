import { windWay } from '../sky/wind.ts';
import type { World, WorldPoint } from '../world/world.ts';
import { ART_DETAIL } from './frame.ts';
import { pictureView } from './room.ts';

/**
 * The village plaza (ft_1_19): the cobbled round between the houses at the lighthouse, seen from over the cinema's roof,
 * looking west. Its picture is pixel art as the knoll's (d111). Pure numbers; the painter, and where each thing
 * stands in the view, is `game/ui/pixel/keri/plazaPicture.ts`.
 */

/** The scene's id in the world model (`scenes` in content/world/keri.json). */
export const PLAZA_ID = 'plaza';

/** The scene's picture has the room's size. */
export const PLAZA_PICTURE = { w: 320, h: 180 } as const;
export const plazaView = pictureView(PLAZA_PICTURE);

/** The way the viewer looks, as a compass bearing in degrees: west, a little to the south (the painter's camera, `lookOver`). */
export const PLAZA_HEADING = 262;
/** The way the island's wind blows over the plaza. */
export const PLAZA_WAY = windWay(PLAZA_HEADING);
/** How high the smoke of the far knoll's fire rises, in fine pixels. */
export const PLAZA_SMOKE = 46;

/** Where the plaza is on the island: its middle, where the bed lies. */
export function plazaPlace(world: World): WorldPoint {
  const scene = (world.scenes ?? []).find((s) => s.id === PLAZA_ID);
  if (!scene) throw new Error(`the world model has no scene "${PLAZA_ID}"`);
  return { x: scene.x, y: scene.y };
}

export interface PlazaPlan {
  /** The picture's size in fine pixels. */
  fine: { w: number; h: number };
  /** The horizon's row, in fine pixels: high, for the viewer looks down over the roofs. */
  horizon: number;
  /** The bed's middle, where the player's tree stands. */
  bed: { x: number; y: number };
  /** The far knoll's fire, where its smoke rises from. */
  fire: { x: number; y: number };
}

export function plazaPlan(): PlazaPlan {
  return {
    fine: { w: PLAZA_PICTURE.w * ART_DETAIL, h: PLAZA_PICTURE.h * ART_DETAIL },
    horizon: 44,
    bed: { x: 345, y: 285 },
    fire: { x: 404, y: 121 },
  };
}
