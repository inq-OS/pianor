/**
 * A walk over the map of Keri (ft_1_24.AC5): the way along the paths as the map draws them (d125), and where on the picture
 * the walker's feet are at a time.
 */
import { alongWay, wayBetween, wayLength } from '../world/ways.ts';
import type { WorldPoint } from '../world/world.ts';
import type { KeriMapPlan } from './keriMap.ts';

/** The way from scene to scene on the drawn island, in its metres; null when the map has not both. */
export function mapWay({ map }: Pick<KeriMapPlan, 'map'>, from: string, to: string): WorldPoint[] | null {
  const at = (id: string) => map.world.scenes?.find((s) => s.id === id), a = at(from), b = at(to);
  if (!a || !b) return null;
  // the footpath round the island is not painted on the map: nobody is seen walking where no path shows
  const paths = map.world.paths.filter((path) => path.kind !== 'footpath').map((path) => ({ points: path.points.map(([x, y]) => ({ x, y })) }));
  return wayBetween(paths, { x: a.x, y: a.y }, { x: b.x, y: b.y });
}

/** How far before and after the feet (metres) the way is read to see which way a walker turns. */
const TURN_METRES = 2;

/**
 * The feet after `part` (0 to 1) of the way, in the picture's fine pixels, whether the walker goes to the right, and how it
 * is seen: from behind where the way climbs the picture more than it crosses it, from the front where it comes down.
 */
export function feetOnMap({ view }: Pick<KeriMapPlan, 'view'>, way: readonly WorldPoint[], part: number): { x: number; y: number; right: boolean; seen: 'side' | 'toward' | 'away' } {
  const long = wayLength(way), gone = long * Math.min(1, Math.max(0, part));
  const { at, east } = alongWay(way, gone);
  const a = view.toScreen(alongWay(way, Math.max(0, gone - TURN_METRES)).at), b = view.toScreen(alongWay(way, Math.min(long, gone + TURN_METRES)).at);
  const down = b.y - a.y;
  return { ...view.toScreen(at), right: east, seen: Math.abs(down) <= Math.abs(b.x - a.x) ? 'side' : down > 0 ? 'toward' : 'away' };
}
