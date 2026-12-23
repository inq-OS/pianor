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

/** The feet after `part` (0 to 1) of the way, in the picture's fine pixels, and whether the walker goes to the right. */
export function feetOnMap({ view }: Pick<KeriMapPlan, 'view'>, way: readonly WorldPoint[], part: number): { x: number; y: number; right: boolean } {
  const { at, east } = alongWay(way, wayLength(way) * Math.min(1, Math.max(0, part)));
  return { ...view.toScreen(at), right: east };
}
