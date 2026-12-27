import { ART_DETAIL } from './frame.ts';
import { pictureView } from './room.ts';

/**
 * The view down into the water beside the statue on the pier (ft_1_19, shelf/docs/keri/scene-port.md): the way to it is the
 * heap of rocks that goes into the water. Pure numbers; the painter is `deepAbove.ts` in `game/ui/pixel/keri/`.
 */

/** The picture has the room's size. */
export const UNDER_WATER_PICTURE = { w: 320, h: 180 } as const;
export const underWaterView = pictureView(UNDER_WATER_PICTURE);
/** Its size in fine pixels. */
export const UNDER_WATER_FINE = { w: UNDER_WATER_PICTURE.w * ART_DETAIL, h: UNDER_WATER_PICTURE.h * ART_DETAIL } as const;
