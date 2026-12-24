import { BOULDER, docksProject } from '../../src/core/layout/docks.ts';
import type { SceneData, Seat, StandingPlace } from '../../src/core/scene/scene.ts';
import { insideView } from '../../src/game/ui/pixel/keri/hutInside.ts';
import { hutView } from '../../src/game/ui/pixel/keri/hutPicture.ts';
import { OUTCROP, OUTCROP_SEAT } from '../../src/game/ui/pixel/keri/hutTimber.ts';
import { seen, type V3 } from '../../src/game/ui/pixel/paint/stage.ts';

/**
 * The spots of Keri that more than one view of a place shows (d382): each one record in metres on the place's own plan,
 * which every view's scene file (`content/scenes/*.json`) must agree with. `sharedSpots.test.ts` holds them to it and
 * prints the numbers to put. How to add one: the `paint-a-scene` skill, section 2c.
 */

/** Where a view shows a point of the place's plan, in fine pixels. */
type Camera = (p: V3) => readonly [number, number];

/** The camera of every view of a place that has more than one. The docks' plan is the hut's (`hutTimber.ts`): its middle the origin, `y` up from the sea, `z` away from the shore. */
export const CAMERAS: Readonly<Record<string, Camera>> = {
  'docks': ([x, y, z]) => { const p = docksProject(BOULDER.x + x, y, BOULDER.z + z); return [p.x, p.y]; },
  'docks-hut': (p) => { const [x, y] = seen(hutView(), p); return [x, y]; },
  'docks-hut-inside': (p) => { const [x, y] = seen(insideView(), p); return [x, y]; },
};

/** How a view shows a spot: at one of its scene's places, `moved` from where the camera sees it (fine pixels) only on purpose and saying why. */
interface Shown { readonly place: string; readonly moved?: { readonly x: number; readonly y: number; readonly why: string } }

export interface Spot {
  readonly id: string;
  /** The scene of the place it belongs to. */
  readonly within: string;
  /** Metres on the place's plan: the hip of one who sits on a ledge, else the ground under the feet. */
  readonly at: V3;
  /** The way one looks there: a turn on the plan in degrees, from `x` toward `z`. */
  readonly faces: number;
  readonly seat?: Seat;
  /** Every view of the place, by scene. */
  readonly views: Readonly<Record<string, Shown | 'hidden'>>;
}

export const SPOTS: readonly Spot[] = [
  {
    id: 'hut-outcrop', within: 'docks', at: OUTCROP_SEAT, faces: OUTCROP.faces, seat: 'ledge',
    views: { 'docks': { place: 'in-the-hut' }, 'docks-hut': { place: 'in-the-hut' }, 'docks-hut-inside': { place: 'by-the-opening' } },
  },
];

/** A person of size 1: metres and fine pixels tall, and how far the cap is over the hip of one who sits on a ledge. */
const PERSON = { metres: 1.65, pixels: 82, sitting: 0.85 } as const;
/** How far a view may be off: its place and its size, as shares of the person; and how far a place may be moved on purpose. */
const OFF = { place: 0.1, size: 0.1, moved: 0.5 } as const;

/** What `scene` tells otherwise than `spot`, each with the numbers to put; empty when they agree or the view hides the spot. */
export function spotFaults(spot: Spot, scene: SceneData): string[] {
  const view = spot.views[scene.id], camera = CAMERAS[scene.id];
  if (view === undefined || camera === undefined) return [`${scene.id}: ${spot.id} is not told for this view, or the view has no camera`];
  if (view === 'hidden') return [];
  const place = scene.places.find((p) => p.id === view.place);
  if (!place) return [`${scene.id}: ${spot.id} has no place ${view.place}`];
  const [x, y, z] = spot.at, body = spot.seat === 'ledge' ? PERSON.sitting : PERSON.metres;
  const at = camera(spot.at), top = camera([x, y + body, z]), turn = (spot.faces * Math.PI) / 180;
  // the size is measured on the body as it sits or stands: a view that looks down shows the upper part larger
  const scale = ((at[1] - top[1]) / body) * (PERSON.metres / PERSON.pixels), tall = scale * PERSON.pixels;
  const { x: dx, y: dy } = view.moved ?? { x: 0, y: 0 }, to = { x: at[0] + dx, y: at[1] + dy };
  const facing = camera([x + 0.1 * Math.cos(turn), y, z + 0.1 * Math.sin(turn)])[0] < at[0] ? 'left' : 'right';
  const size = place.scale ?? 1, off = Math.hypot(place.x - to.x, place.y - to.y);
  const faults = [
    off > OFF.place * tall && `is ${off.toFixed(1)} px off (${(OFF.place * tall).toFixed(1)} allowed)`,
    Math.abs(size / scale - 1) > OFF.size && `has size ${size}, not ${scale.toFixed(2)}`,
    place.facing !== facing && `looks ${place.facing}`,
    place.seat !== spot.seat && `has the pose ${pose(place)}, not ${pose(spot)}`,
    Math.hypot(dx, dy) > OFF.moved * tall && `is moved by more than half a person`,
  ].filter((fault) => fault !== false);
  const put = `put x ${Math.round(to.x)}, y ${Math.round(to.y)}, scale ${scale.toFixed(2)}, facing ${facing}`;
  return faults.map((fault) => `${scene.id}: ${spot.id} ${fault}: ${put}`);
}

const pose = (who: Pick<StandingPlace | Spot, 'seat'>): string => who.seat ?? 'standing';
