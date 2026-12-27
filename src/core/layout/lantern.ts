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
 * The lantern on the picture, in fine pixels, after the reference photograph: its middle column, the row of its
 * gallery's floor, and its parts as shares of the gallery ring's half width. From the floor up: a low iron wall, the
 * glass, a fat cornice, the dome round as a pot lid, the vent's ball with its cap.
 */
export const LANTERN_SHAPE = {
  x: 473,
  floor: 290,
  ring: 122,
  /** Half widths, as shares of the ring's. */
  glassWide: 0.8,
  corniceWide: 0.95,
  domeWide: 0.82,
  /** Heights, as shares of the ring's half width. */
  wall: 0.25,
  glass: 1.08,
  cornice: 0.12,
  dome: 0.53,
  ball: 0.3,
  /** The railing's height over the floor. */
  rail: 0.35,
  /** How round a level ring looks, for each fine pixel it lies under the horizon: its short half axis as a share of the long one. */
  round: 0.003,
} as const;

export interface LanternPlan {
  /** The picture's size in fine pixels. */
  fine: { w: number; h: number };
  /** The horizon's row, in fine pixels. */
  horizon: number;
  /** The lantern, in fine pixels: its middle column, its gallery floor's row, the ring's half width, the top of the ball's cap, and the glass's rows and half width. */
  lantern: { x: number; floor: number; ring: number; top: number; glass: { top: number; bottom: number; half: number } };
  /** Where the light burns in the lens, in fine pixels: its glint by day, its glow at dusk and night. */
  light: { x: number; y: number };
}

export function lanternPlan(): LanternPlan {
  const s = LANTERN_SHAPE, r = s.ring;
  const glassBottom = s.floor - s.wall * r, glassTop = glassBottom - s.glass * r;
  const top = glassTop - (s.cornice + s.dome + s.ball) * r;
  return {
    fine: { ...FINE },
    horizon: LANTERN.horizon,
    lantern: { x: s.x, floor: s.floor, ring: r, top: Math.round(top), glass: { top: Math.round(glassTop), bottom: Math.round(glassBottom), half: Math.round(s.glassWide * r) } },
    light: { x: s.x, y: Math.round(glassTop + s.glass * r * 0.49) },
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
