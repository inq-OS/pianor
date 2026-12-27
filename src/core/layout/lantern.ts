import { windWay } from '../sky/wind.ts';
import type { World, WorldPoint } from '../world/world.ts';
import { ART_DETAIL } from './frame.ts';

/**
 * The lantern over Keri: the picture of the main menu (ft_1_07, the first screen): the tip of the lighthouse and the
 * open sea south-west of it. The viewer hangs in the air a few metres north-east of the lantern, a little over its
 * glass, and looks past it: the lantern stands in the right of the picture from its gallery to the ball on its dome (in
 * every scene the lighthouse is drawn grand), rocks stand in the water, and of the island only a strip of the southern
 * shore shows at the picture's foot. The picture fills the whole screen, with no lower section: the players' names hang
 * on a sheet over its left.
 *
 * The island comes from the world model: each pixel under the horizon is a point of the ground (`lanternGround`). Only
 * the lantern itself and the rocks out in the water are the painter's. Pure numbers; the painter is
 * `game/ui/pixel/keri/lanternPicture.ts`.
 */
export const LANTERN = {
  /** The way the viewer looks, as a compass bearing in degrees: south-west, over the open sea. */
  heading: 217,
  /** The eye: this far east and north of the lighthouse (metres), six metres off its lantern. */
  eye: { east: 5.2, north: 3 },
  /** The eye's height over the sea, metres: a little over the real lantern's glass (the lighthouse is 31 m high), so that only a strip of the shore shows at the picture's foot. */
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

/** Where the viewer's eye is, in the world's metres. */
export function lanternEye(world: World): WorldPoint {
  return { x: world.places.lighthouse.x + LANTERN.eye.east, y: world.places.lighthouse.y + LANTERN.eye.north };
}

const TURN = (LANTERN.heading * Math.PI) / 180;
/** The way the viewer looks and the way to its right, as east and north. */
const AHEAD = { x: Math.sin(TURN), y: Math.cos(TURN) } as const;
const RIGHT = { x: Math.cos(TURN), y: -Math.sin(TURN) } as const;

/**
 * Where a point of the world lands on the picture, `up` metres over the sea: fine pixels, and how far ahead of the eye
 * it is in metres (`far`; under 1 for what is beside or behind the viewer, where the pixel means nothing).
 */
export function lanternProject(eye: WorldPoint, p: WorldPoint, up = 0): { x: number; y: number; far: number } {
  const dx = p.x - eye.x, dy = p.y - eye.y;
  const far = dx * AHEAD.x + dy * AHEAD.y, across = dx * RIGHT.x + dy * RIGHT.y;
  const z = Math.max(1e-6, far);
  return { x: FINE.w / 2 + (LANTERN.lens * across) / z, y: LANTERN.horizon + (LANTERN.lens * (LANTERN.overSea - up)) / z, far };
}

/**
 * The viewer's line of sight through a pixel, `far` metres ahead of the eye: where it is over the world, and how high
 * over the sea (`up`). It goes down from the eye's height and meets the sea's plane where `lanternGround` says; the
 * painter follows it from the eye outward to find the ground that stands higher than the sea.
 */
export function lanternSight(eye: WorldPoint, px: number, py: number, far: number): WorldPoint & { up: number } {
  const across = ((px - FINE.w / 2) * far) / LANTERN.lens;
  return { x: eye.x + AHEAD.x * far + RIGHT.x * across, y: eye.y + AHEAD.y * far + RIGHT.y * across, up: LANTERN.overSea - ((py - LANTERN.horizon) * far) / LANTERN.lens };
}

/** The point of the sea's plane under a pixel, in the world's metres; null on and over the horizon (`lanternProject` undone). */
export function lanternGround(eye: WorldPoint, px: number, py: number): WorldPoint | null {
  if (py <= LANTERN.horizon) return null;
  const { x, y } = lanternSight(eye, px, py, (LANTERN.lens * LANTERN.overSea) / (py - LANTERN.horizon));
  return { x, y };
}
