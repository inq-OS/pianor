/**
 * A walk over the map of Keri (ft_1_24.AC5): the way along the paths as the map draws them (d125), and where on the picture
 * the walker's feet are at a time. In the picture's fine pixels (`keriMap.ts`).
 */
import { alongWay, wayBetween, wayLength } from '../world/ways.ts';
import { MAP_HOUSE, MAP_PLACES, MAP_WAYS, type Point } from './keriMap.ts';

/** A path's end this near another path meets it. */
const JOIN = 3;
/** How many metres of the island a pixel of the way counts for the pace of a walk (`walkMs`). */
const METRES_A_PIXEL = 0.45;
const PATHS = MAP_WAYS.map((points) => ({ points }));

/** The place a scene lies at on the map: its own, or the one it is inside of. */
function stopOf(scene: string, within: (id: string) => string | undefined): Point | null {
  const own = MAP_PLACES[scene], outer = own ? undefined : within(scene);
  return own?.stop ?? (outer === undefined ? null : MAP_PLACES[outer]?.stop ?? null);
}

/** The way from scene to scene; null when the map has not both, or they lie at the same place. */
export function mapWay(from: string, to: string, within: (id: string) => string | undefined = () => undefined): Point[] | null {
  const a = stopOf(from, within), b = stopOf(to, within);
  return a && b && a !== b ? wayBetween(PATHS, a, b, JOIN) : null;
}

/** The way from the pier's head, where the boats land, to the warden's house (ft_1_27.AC2). */
export function wayFromPier(head: Point): Point[] {
  return wayBetween(PATHS, head, MAP_HOUSE.stop, JOIN);
}

export const wayMetres = (way: readonly Point[]): number => wayLength(way) * METRES_A_PIXEL;

/** How far before and after the feet (pixels) the way is read to see which way a walker turns. */
const TURN = 5;

/**
 * The feet after `part` (0 to 1) of the way, whether the walker goes to the right, and how it is seen: from behind where the
 * way climbs the picture more than it crosses it, from the front where it comes down.
 */
export function feetOnMap(way: readonly Point[], part: number): { x: number; y: number; right: boolean; seen: 'side' | 'toward' | 'away' } {
  const long = wayLength(way), gone = long * Math.min(1, Math.max(0, part));
  const { at, east } = alongWay(way, gone);
  const a = alongWay(way, Math.max(0, gone - TURN)).at, b = alongWay(way, Math.min(long, gone + TURN)).at, down = b.y - a.y;
  return { x: at.x, y: at.y, right: east, seen: Math.abs(down) <= Math.abs(b.x - a.x) ? 'side' : down > 0 ? 'toward' : 'away' };
}
