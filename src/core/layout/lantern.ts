import { windWay } from '../sky/wind.ts';
import type { WorldPoint } from '../world/world.ts';
import { ART_DETAIL } from './frame.ts';

/**
 * The lantern of Keri's lighthouse: the picture of the main menu (ft_1_07, the first screen): the tip of the lighthouse
 * and the open sea south-west of it. The viewer hangs in the air a few metres north-east of the lantern, a little over
 * its glass, and looks past it: the lantern stands in the right of the picture from its gallery to the ball on its dome
 * (in every scene the lighthouse is drawn grand), and round it is only water with rocks in it, nothing of the island. The
 * picture fills the whole screen, with no lower section: the players' names hang on a sheet over its left.
 *
 * Pure numbers; the painter is `game/ui/pixel/keri/lanternPicture.ts`, and the lantern and the rocks are its own.
 */
export const LANTERN = {
  /** The way the viewer looks, as a compass bearing in degrees: south-west, over the open sea. */
  heading: 217,
  /** The eye: this far east and north of the lighthouse (metres), six metres off its lantern. */
  eye: { east: 5.2, north: 3 },
  /** The eye's height over the sea, metres: a little over the real lantern's glass (the lighthouse is 31 m high). */
  overSea: 34,
  /** Fine pixels per radian: how wide the picture looks (about 80 degrees). */
  lens: 380,
  /** The horizon's row, in fine pixels: straight, as the 1991 game's are (the docks' bowed one was questioned). */
  horizon: 158,
} as const;
/** The way the island's wind blows across this view. */
export const LANTERN_WAY = windWay(LANTERN.heading);

/** The picture is the whole screen, in layout cells: the main menu has no band under it. */
export const LANTERN_PICTURE = { w: 320, h: 180 } as const;

const FINE = { w: LANTERN_PICTURE.w * ART_DETAIL, h: LANTERN_PICTURE.h * ART_DETAIL } as const;

/**
 * The lantern on the picture, measured on a photograph of the real one: its middle column and the half width of its
 * glass in fine pixels, and everything else as shares of that half width. Ten panes stand on the gallery's floor with no wall under
 * them; the cornice has ten corners too; the dome's ribs run from those corners to a vent pipe with a pointed cap; three
 * wide hoops on a few thin posts are the railing. Rows are at the lantern's middle, counted down from the horizon.
 */
export const LANTERN_SHAPE = {
  x: 473,
  glass: 104,
  /** The sides of the glass and of the cornice, and how far the pane that faces the viewer is turned, in degrees. */
  sides: 10,
  twist: 1,
  /** Half widths. */
  corniceWide: 1.13,
  domeWide: 0.91,
  deckWide: 1.21,
  railWide: 1.27,
  /** Rows: where the glass begins and ends, the gallery's floor, and the railing's three hoops. */
  roof: -0.135,
  sill: 1.25,
  deck: 1.32,
  hoops: [0.43, 0.68, 1],
  /** Heights, from the glass's top up. */
  cornice: 0.16,
  dome: 0.62,
  neck: 0.24,
  cap: 0.15,
  /** The lens: its middle's row, its half width and half height; and the half width of the red drum it stands on. */
  lens: { row: 0.68, wide: 0.23, high: 0.31, drum: 0.26 },
  /** How round a level ring looks, for each fine pixel it lies under the horizon: its short half axis as a share of the long one. */
  round: 0.0021,
} as const;

export interface LanternPlan {
  /** The picture's size in fine pixels. */
  fine: { w: number; h: number };
  /** The horizon's row, in fine pixels. */
  horizon: number;
  /** The lantern, in fine pixels: its middle column, its gallery floor's row, the half width of its widest ring (the railing), the top of the vent's cap, and the glass's rows and half width. */
  lantern: { x: number; floor: number; ring: number; top: number; glass: { top: number; bottom: number; half: number } };
  /** Where the light burns in the lens, in fine pixels: its glint by day, its glow at dusk and night. */
  light: { x: number; y: number };
}

export function lanternPlan(): LanternPlan {
  const s = LANTERN_SHAPE, r = s.glass;
  const row = (share: number) => Math.round(LANTERN.horizon + share * r);
  return {
    fine: { ...FINE },
    horizon: LANTERN.horizon,
    lantern: { x: s.x, floor: row(s.deck), ring: Math.round(s.railWide * r), top: row(s.roof - s.cornice - s.dome - s.neck - s.cap), glass: { top: row(s.roof), bottom: row(s.sill), half: r } },
    light: { x: s.x, y: row(s.lens.row) },
  };
}

const TURN = (LANTERN.heading * Math.PI) / 180;
/** The way the viewer looks and the way to its right, as east and north. */
const AHEAD = { x: Math.sin(TURN), y: Math.cos(TURN) } as const;
const RIGHT = { x: Math.cos(TURN), y: -Math.sin(TURN) } as const;

/** The place on the water under a pixel, in metres east and north of the lighthouse; null on and over the horizon. */
export function lanternGround(px: number, py: number): WorldPoint | null {
  if (py <= LANTERN.horizon) return null;
  const far = (LANTERN.lens * LANTERN.overSea) / (py - LANTERN.horizon), across = ((px - FINE.w / 2) * far) / LANTERN.lens;
  return { x: LANTERN.eye.east + AHEAD.x * far + RIGHT.x * across, y: LANTERN.eye.north + AHEAD.y * far + RIGHT.y * across };
}
