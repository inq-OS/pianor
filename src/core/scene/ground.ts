/**
 * The ground of a scene (ft_1_24.AC10): how large a figure is where its feet are, which places one can walk to, and the way
 * from place to place. Pure; the lines and sizes are the scene file's (`content/scenes/<id>.json`).
 */
import { wayBetween } from '../world/ways';
import { distance, type WorldPoint } from '../world/world';
import type { Ground, StandingPlace } from './scene';

/** A place or a line's end this near a line (fine pixels) is on it. */
export const ON_GROUND = 6;

const pathsOf = (ground: Ground) => ground.ways.map((way) => ({ points: way.map(([x, y]) => ({ x, y })) }));

/** How large a figure is whose feet are at height `y` of the picture. */
export function sizeAt({ sizes }: Pick<Ground, 'sizes'>, y: number): number {
  const near = sizes.findIndex((s) => s.y >= y);
  if (near === -1) return sizes.at(-1)!.scale;
  if (near === 0) return sizes[0]!.scale;
  const a = sizes[near - 1]!, b = sizes[near]!;
  return a.scale + ((b.scale - a.scale) * (y - a.y)) / (b.y - a.y);
}

/** Whether one can walk to `at`: a place off the lines (the oak's face, a hut's window) is stood at, never walked to. */
export function onGround(ground: Ground, at: WorldPoint): boolean {
  return ground.ways.some((way) => way.some(([x, y], i) => {
    const [px, py] = way[i - 1] ?? [x, y], dx = x - px, dy = y - py, long = dx * dx + dy * dy;
    const along = long === 0 ? 0 : Math.min(1, Math.max(0, ((at.x - px) * dx + (at.y - py) * dy) / long));
    return distance(at, { x: px + along * dx, y: py + along * dy }) <= ON_GROUND;
  }));
}

/** The way over the ground from `from` to `to`, both included. */
export function groundWay(ground: Ground, from: WorldPoint, to: WorldPoint): WorldPoint[] {
  return wayBetween(pathsOf(ground), from, to, ON_GROUND);
}

/** The scene's places one can walk between. */
export function walkedPlaces(scene: { readonly ground?: Ground | undefined; readonly places: readonly StandingPlace[] }): StandingPlace[] {
  const { ground, places } = scene;
  return ground ? places.filter((p) => onGround(ground, p)) : [];
}

/**
 * The places one whose place is `place` may stand on when it is taken: those its walkers reach, in a scene with no ground those as near to
 * the viewer, and a place off the ground alone.
 */
export function placesInstead(scene: { readonly ground?: Ground | undefined; readonly places: readonly StandingPlace[] }, place: StandingPlace): StandingPlace[] {
  const others = scene.ground ? walkedPlaces(scene) : scene.places.filter((p) => (p.scale ?? 1) === (place.scale ?? 1));
  return others.includes(place) ? others : [place];
}
