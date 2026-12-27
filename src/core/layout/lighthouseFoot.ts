import { windWay } from '../sky/wind.ts';
import { ART_DETAIL } from './frame.ts';
import type { Rect } from './rect.ts';
import { pictureView } from './room.ts';

/**
 * The lighthouse's foot (ft_1_19, docs/keri.md section 5): the iron doors, and the anchor on the side round the tower. Both
 * belong to the village plaza (`within` in the world model). Each is one tall picture that starts at its foot and looks up to
 * the lamp (`SceneLife.tower`). Pure numbers; the painter is `footPicture.ts` in `game/ui/pixel/keri/`.
 */

/** What of the picture shows at once: the room's size. */
const FOOT_PICTURE = { w: 320, h: 180 } as const;
export const lighthouseFootView = pictureView(FOOT_PICTURE);
/** The whole picture's size in fine pixels. */
export const LIGHTHOUSE_FOOT_FINE = { w: FOOT_PICTURE.w * ART_DETAIL, h: 1424 } as const;
/** How far down the tall picture the first screen starts (fine pixels). */
export const LIGHTHOUSE_FOOT_DEPTH = LIGHTHOUSE_FOOT_FINE.h - FOOT_PICTURE.h * ART_DETAIL;
/** How far down it the screen starts that one sees looking up: the whole red top, from the dome to the rail round its foot. */
export const LIGHTHOUSE_TOP = 92;
/** The row at the viewer's eye height, where the sea would lie if the wall did not hide it. */
export const LIGHTHOUSE_FOOT_HORIZON = 1129;
/** The ways the viewer looks, as compass bearings in degrees: at the doors south-south-east, and on the side opposite them, toward the plaza, north-north-west. */
export const LIGHTHOUSE_HEADINGS = { doors: 154, back: 334 } as const;
/** The way the island's wind blows on each side: walking round the tower, one has it on the other hand. */
export const LIGHTHOUSE_WAYS = { doors: windWay(LIGHTHOUSE_HEADINGS.doors), back: windWay(LIGHTHOUSE_HEADINGS.back) } as const;
/** The wall one presses to look up it: layout cells from the first screen's corner. */
export const LIGHTHOUSE_WALL: Rect = { x: 0, y: 0, w: FOOT_PICTURE.w, h: 112 };
/** The sky beside the red top, a little behind it, where the gulls fly (fine pixels of the whole picture). */
export const LIGHTHOUSE_GULLS: Rect = { x: 260, y: 110, w: 370, h: 170 };
