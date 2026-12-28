import { windWay } from '../sky/wind.ts';
import type { Rect } from './rect.ts';
import { ART_DETAIL } from './frame.ts';

/**
 * The travel map of Keri (ft_1_18.AC2, d111, d125): the island's top half, from the warden's house to the village, the pier and
 * the tail, seen from the air off its west end, so north is on the left. Pure numbers: where on the painted picture each
 * place is pressed, which ways lead there and where the boats lie; the painting is `game/ui/pixel/keri/mapTopPicture.ts`, and
 * `mapTopPicture.test.ts` holds these numbers to it.
 *
 * Everything is in fine pixels from the corner of the part every screen shows (`MAP_MAIN`). The picture has more sea beside
 * that part and more sky above it, for larger windows; the part's foot stays at the screen's foot, where the house's roof stands.
 */
export interface Point { readonly x: number; readonly y: number }

export const MAP_MAIN = { w: 640, h: 360 } as const;
export const MAP_ROOM = { side: 80, up: 44 } as const;
/** The compass bearing the map is looked at along, and the way the island's wind blows across it. */
export const MAP_HEADING = 90;
export const MAP_WAY = windWay(MAP_HEADING);

/** A place on the map: the box that is pressed, where its name tag stands (the middle of its foot), and where a walker stops. */
export interface MapPlace { readonly box: Rect; readonly tag: Point; readonly stop: Point }

/** The warden's house, whose roof stands at the foot of the picture; a walker stops at the way beside it. */
export const MAP_HOUSE: MapPlace = { box: { x: 206, y: 312, w: 66, h: 48 }, tag: { x: 239, y: 309 }, stop: { x: 287, y: 358 } };
/** The places, by the scene they open. A scene inside a place (`within`) has none of its own. */
export const MAP_PLACES: Readonly<Record<string, MapPlace>> = {
  docks: { box: { x: 52, y: 266, w: 90, h: 86 }, tag: { x: 32, y: 331 }, stop: { x: 118, y: 342 } },
  crossroads: { box: { x: 330, y: 214, w: 40, h: 44 }, tag: { x: 277, y: 263 }, stop: { x: 289, y: 292 } },
  knoll: { box: { x: 368, y: 264, w: 54, h: 32 }, tag: { x: 398, y: 309 }, stop: { x: 372, y: 290 } },
  // the lighthouse stands on the plaza and its foot is a part of it, so a press on the tower goes there too
  plaza: { box: { x: 287, y: 84, w: 109, h: 108 }, tag: { x: 420, y: 161 }, stop: { x: 376, y: 184 } },
  pier: { box: { x: 496, y: 116, w: 58, h: 74 }, tag: { x: 566, y: 150 }, stop: { x: 515, y: 179 } },
};

/** The ways as the picture shows them; one that leaves another starts on it. */
export const MAP_WAYS: readonly (readonly Point[])[] = ([
  [[287, 360], [282, 339], [274, 325], [281, 307], [289, 292], [299, 273], [313, 259], [322, 245], [338, 221], [342, 209], [349, 203]],
  [[274, 325], [272, 323], [249, 316], [224, 319], [203, 328], [183, 337], [159, 336], [144, 346], [136, 343]],
  [[349, 203], [361, 199], [374, 189]],
  // round the plaza's well, then to the pier's root and out along the pier
  [[374, 189], [384, 184], [392, 174], [398, 168], [413, 169], [431, 171], [446, 174], [460, 177], [475, 179], [489, 181], [503, 181], [515, 179], [522, 176]],
  // over the grass to the fire
  [[299, 273], [330, 288], [372, 290]],
] as const).map((line) => line.map(([x, y]) => ({ x, y })));

/** The lighthouse's lamp, and the box of the map its beam sweeps, seen at the map's slant. */
export const MAP_LAMP: Point = { x: 310, y: 107 };
export const MAP_BEAM = { x: 180, y: 52, w: 260, h: 110, tilt: 0.42 } as const;

/** Which part of the picture a main area of `screen` cells shows (`crop`, from `MAP_MAIN`'s corner), and where that lies on the main area (`at`), in fine pixels: the foot at the foot, the middle in the middle. */
export function keriMapView(screen: { w: number; h: number }): { crop: Rect; at: Point } {
  const have = { w: screen.w * ART_DETAIL, h: screen.h * ART_DETAIL };
  const w = Math.min(MAP_MAIN.w + 2 * MAP_ROOM.side, have.w), h = Math.min(MAP_MAIN.h + MAP_ROOM.up, have.h);
  return { crop: { x: Math.floor((MAP_MAIN.w - w) / 2), y: MAP_MAIN.h - h, w, h }, at: { x: Math.floor((have.w - w) / 2), y: have.h - h } };
}

/** Where the name on the scroll starts (its first letter on the line), and how tall its small letters are. */
export const MAP_NAME_AT: Point & { readonly xHeight: number } = { x: 30, y: 121, xHeight: 13.5 };
