import { windWay } from '../sky/wind.ts';
import { DOCKS } from './docks.ts';
import { ART_DETAIL } from './frame.ts';
import { pictureView } from './room.ts';

/**
 * The docks hut's own scenes (ft_1_19, docs/keri/scene-docks.md): the hut from the sea beside the walk, and the hut from
 * inside, in the door. Both belong to the docks (`within` in the world model): the way to them is through that picture.
 * Pure numbers; the painters are `hutPicture.ts` and `hutInside.ts` in `game/ui/pixel/keri/`.
 */

/** Both pictures have the room's size. */
export const DOCKS_HUT_PICTURE = { w: 320, h: 180 } as const;
export const docksHutView = pictureView(DOCKS_HUT_PICTURE);
/** The pictures' size in fine pixels. */
export const DOCKS_HUT_FINE = { w: DOCKS_HUT_PICTURE.w * ART_DETAIL, h: DOCKS_HUT_PICTURE.h * ART_DETAIL } as const;

/** The ways the viewer looks, as compass bearings in degrees: from the sea back at the island, south-south-east, and from the door out over the bay, east. The painters' cameras stand on the docks' plan, whose far side lies along the docks' own bearing. */
export const DOCKS_HUT_HEADING = DOCKS.heading + 140;
export const DOCKS_HUT_INSIDE_HEADING = DOCKS.heading + 78;
/** The way the island's wind blows from the sea; from inside it is the same one (`sceneWind.test.ts`). */
export const DOCKS_HUT_WAY = windWay(DOCKS_HUT_HEADING);
/** The horizon's rows, in fine pixels: low from the sea, where the viewer is close over the water; high from inside, where the floor is what the picture is for. */
export const DOCKS_HUT_HORIZON = 255;
export const DOCKS_HUT_INSIDE_HORIZON = 104;
/** The moon, in both. */
export const DOCKS_HUT_MOON = { x: 608, y: 40, r: 9 } as const;
