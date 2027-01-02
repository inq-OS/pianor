import { windWay } from '../sky/wind.ts';
import { ART_DETAIL } from './frame.ts';
import type { Rect } from './rect.ts';
import { pictureView } from './room.ts';

/**
 * The southern pier (ft_1_19, docs/keri/scene-pier.md): the pier from the sea; the round platform at the stone woman's foot,
 * which one walks round and looks up her from (`within` the pier, as the next); and the look down from the rocks beside its stairs.
 * Pure numbers; the painters are `pierPicture.ts`, `pierRound.ts`, `pierArrival.ts` and `pierDown.ts` in `game/ui/pixel/keri/`.
 */

/** What of each picture shows at once: the room's size. */
const PIER_PICTURE = { w: 320, h: 180 } as const;
export const pierSceneView = pictureView(PIER_PICTURE);
export const PIER_FINE = { w: PIER_PICTURE.w * ART_DETAIL, h: PIER_PICTURE.h * ART_DETAIL } as const;

/** The compass bearing the pier is looked at along from the sea, the way the island's wind blows there, and the horizon's row. */
export const PIER_HEADING = 309;
export const PIER_WAY = windWay(PIER_HEADING);
export const PIER_HORIZON = 130;
/** The gulls over the open sea to her left and right (fine pixels). */
export const PIER_GULLS: Rect = { x: 40, y: 30, w: 560, h: 76 };

/**
 * The walk round the platform, told in degrees of the turn round her: where it starts (at the stairs), where the circle ends, how far on
 * from there the view swings out over the harbour, and how far apart its pictures are.
 */
export const PIER_WALK = { from: -106, round: 104, to: 166, step: 2 } as const;
/** Where one stands still on it, in order, to the right each time: at the stairs, before her, at her left hand, where the pier comes down, over the harbour. */
export const PIER_STANDS = [{ id: 'stairs', at: -106 }, { id: 'front', at: -40 }, { id: 'side', at: 32 }, { id: 'wall', at: 104 }, { id: 'harbour', at: 166 }] as const;
/** The stand one looks up her from. */
export const PIER_FRONT = 1;
/** The parts the walk travels in, each named after the stand it sets out from: from one stand to the next, both with it. */
export type PierLeg = Exclude<(typeof PIER_STANDS)[number]['id'], 'harbour'>;
export const PIER_LEGS: readonly { readonly id: PierLeg; readonly from: number; readonly to: number }[] = [
  { id: 'stairs', from: -106, to: -40 }, { id: 'front', from: -40, to: 32 }, { id: 'side', from: 32, to: 104 }, { id: 'wall', from: 104, to: 166 },
];
/** The turns the pictures of a leg are painted at. */
export const legTurns = ({ from, to }: { from: number; to: number }): number[] => Array.from({ length: (to - from) / PIER_WALK.step + 1 }, (_, i) => from + i * PIER_WALK.step);

/** The look up her: the whole tall picture in fine pixels, the row its first screen starts at, and the row of the screen one sees looking up. */
export const PIER_TALL = { w: PIER_FINE.w, h: 1097 } as const;
export const PIER_FOOT = PIER_TALL.h - PIER_FINE.h;
export const PIER_TOP = 34;
/** The row at the viewer's eye height in it, and the way they look then. */
export const PIER_PLATFORM_HORIZON = 822;
export const PIER_PLATFORM_HEADING = 310;
export const PIER_PLATFORM_WAY = windWay(PIER_PLATFORM_HEADING);
/** Her foot, which one presses to look up: layout cells from the first screen's corner. */
export const PIER_ROCK: Rect = { x: 60, y: 0, w: 220, h: 124 };
/** The open sky beside her, where the gulls fly as one looks up. */
export const PIER_HIGH_GULLS: Rect = { x: 20, y: 60, w: 230, h: 210 };
