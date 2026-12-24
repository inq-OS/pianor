/**
 * Who is where in a scene, moment by moment (ft_1_24.AC10): a character rests on its place, now and then walks over to a free
 * one and most often comes back to its own, one at a time and never through somebody standing; it comes in by the way it
 * arrives from and leaves by a way out. Seeded, stepped by the time given: the same steps give the same walks. Pure; the
 * scene draws `stance`. AX-3 provisional: the numbers.
 */
import { PLAIN_BEARING, type Bearing } from '../character/bearing';
import type { Facing } from '../contracts';
import { Random } from '../random';
import { alongWay, wayLength } from '../world/ways';
import { distance, type WorldPoint } from '../world/world';
import { groundWay, sizeAt, placesInstead, walkedPlaces } from './ground';
import type { SceneData, Seat, StandingPlace } from './scene';

export const STROLL = {
  /** Fine pixels a second at life size: the painted step (14 pixels each, two in 0.75 s) covers this much ground. */
  pace: 37,
  /** The picture is seen from a little above: a pixel up or down it is this much farther than one across it. */
  depth: 1.5,
  /** How long one rests on a place, ms; the first rest of a visit is shorter, so a visit sees somebody walk. */
  rest: { from: 20_000, to: 50_000 }, firstRest: { from: 8_000, to: 25_000 },
  /** How much likelier one goes back to its own place, to a seat, and to a seat with somebody sitting by, than to another place; and how long one sits. */
  home: 3, seat: 2, together: 6, sit: { from: 40_000, to: 90_000 },
  /** Nobody is walked through: the way keeps this far (fine pixels at life size) from who stands. */
  room: 24,
  /** The way is read this far before and behind the feet to see which way one turns, and a turn is kept this long (ms). */
  turn: 5, turnMs: 350,
} as const;

/** How a figure is seen: from the side, from the front as it comes nearer, from behind as it goes away. */
export type Seen = 'side' | 'toward' | 'away';

/** Where a figure is and how it looks there. */
export interface Stance { readonly x: number; readonly y: number; readonly scale: number; readonly facing: Facing; readonly seen: Seen; readonly walking: boolean; /** What it sits on, resting on a place with a seat. */ readonly seat?: Seat }

interface Walk { readonly way: readonly WorldPoint[]; readonly long: number; /** Null when it leaves. */ readonly to: StandingPlace | null; gone: number }

interface Walker {
  readonly home: StandingPlace;
  readonly random: Random;
  /** The place it stands on, or left last. */
  place: StandingPlace;
  walk: Walk | null;
  rest: number;
  look: { facing: Facing; seen: Seen; since: number };
}

type Scene = Pick<SceneData, 'places' | 'ground'>;

export class SceneWalkers {
  private readonly walkers = new Map<string, Walker>();
  private readonly walked: readonly StandingPlace[];

  /** `bearing`: how each moves by its nature (ft_1_24.AC13). */
  constructor(private readonly scene: Scene, private readonly seed: string, private readonly bearing: (id: string) => Bearing = () => PLAIN_BEARING) {
    this.walked = walkedPlaces(scene);
  }

  /**
   * `id` is here, on `place` unless it is here already; with `exit` it is seen coming from there. Where somebody stands on `place` it
   * goes to the nearest free one; one on the way out turns back.
   */
  stand(id: string, place: StandingPlace, exit?: string): void {
    const known = this.walkers.get(id), at = this.stance(id);
    if (known && at) {
      if (known.walk?.to === null) this.setOff(known, at, this.freeNear(id, known.home));
      return;
    }
    const random = Random.derive(this.seed, id), free = this.freeNear(id, place);
    const walker: Walker = { home: place, random, place: free, walk: null, rest: random.int(STROLL.firstRest.from, STROLL.firstRest.to) * this.bearing(id).rest, look: { facing: free.facing, seen: 'side', since: 0 } };
    this.walkers.set(id, walker);
    const out = exit === undefined ? undefined : this.out(exit, random);
    if (out && this.walked.includes(free)) this.setOff(walker, out, free);
  }

  /** `id` stands at once where it was coming to: one unwell is not kept waiting on its way in. */
  settle(id: string): void {
    const walker = this.walkers.get(id);
    if (!walker?.walk?.to) return;
    walker.place = walker.walk.to;
    walker.walk = null;
  }

  /** `place`, or the free one nearest to it (`placesInstead`) when somebody else stands there or is on the way to it. */
  private freeNear(id: string, place: StandingPlace): StandingPlace {
    const taken = [...this.walkers].filter(([other]) => other !== id).map(([, w]) => (w.walk ? w.walk.to : w.place));
    if (!taken.includes(place)) return place;
    return placesInstead(this.scene, place).filter((p) => !taken.includes(p)).sort((a, b) => distance(a, place) - distance(b, place))[0] ?? place;
  }

  /** `id` leaves the scene, by `exit` or any way out; with none it is gone at once. */
  leave(id: string, exit = ''): void {
    const walker = this.walkers.get(id), at = this.stance(id);
    if (!walker || !at) return;
    const out = this.out(exit, walker.random);
    if (out && this.walked.includes(walker.place)) this.setOff(walker, at, null, out);
    else this.walkers.delete(id);
  }

  /** Only `ids` are here, and who is on the way out. */
  keep(ids: readonly string[]): void {
    for (const [id, { walk }] of this.walkers) if (walk?.to !== null && !ids.includes(id)) this.walkers.delete(id);
  }

  /** Who is on the way out. */
  get leaving(): string[] {
    return [...this.walkers].filter(([, w]) => w.walk?.to === null).map(([id]) => id);
  }

  /** `ms` go by; those in `held` stay as they are (spoken to, pointed at, unwell). */
  tick(ms: number, held: ReadonlySet<string> = new Set()): void {
    for (const [id, walker] of this.walkers) {
      if (held.has(id)) continue;
      walker.look.since += ms;
      if (walker.walk) this.step(id, walker, walker.walk, ms);
      else if ((walker.rest -= ms) <= 0) this.stroll(id, walker);
    }
  }

  stance(id: string): Stance | null {
    const walker = this.walkers.get(id);
    if (!walker) return null;
    const { place, walk, look: { facing, seen } } = walker;
    if (!walk || !this.scene.ground) return { x: place.x, y: place.y, scale: place.scale ?? 1, facing: place.facing, seen: 'side', walking: false, ...(place.seat && { seat: place.seat }) };
    const { at } = alongWay(walk.way, walk.gone);
    return { x: Math.round(at.x), y: Math.round(at.y), scale: sizeAt(this.scene.ground, at.y), facing, seen, walking: true };
  }

  /** Where one leaves by `exit`, or by any other way when nobody walks there. */
  private out(exit: string, random: Random): WorldPoint | undefined {
    const outs = this.scene.ground?.outs ?? [];
    return outs.find((o) => o.exit === exit) ?? (outs.length > 0 ? random.pick(outs) : undefined);
  }

  private setOff(walker: Walker, from: WorldPoint, to: StandingPlace | null, end: WorldPoint = to!): void {
    const way = groundWay(this.scene.ground!, { x: from.x, y: from.y }, { x: end.x, y: end.y });
    walker.walk = { way, long: wayLength(way), to, gone: 0 };
    walker.look = this.heading(walker.walk, walker.look.facing);
  }

  /** Which way one turns now on its walk: `facing` is kept where the way goes straight up or down. */
  private heading({ way, long, gone }: Walk, facing: Facing): Walker['look'] {
    const a = alongWay(way, Math.max(0, gone - STROLL.turn)).at, b = alongWay(way, Math.min(long, gone + STROLL.turn)).at;
    const across = b.x - a.x, down = b.y - a.y;
    return {
      facing: Math.abs(across) < 1 ? facing : across > 0 ? 'right' : 'left',
      seen: Math.abs(down) * STROLL.depth <= Math.abs(across) ? 'side' : down > 0 ? 'toward' : 'away', since: 0,
    };
  }

  private step(id: string, walker: Walker, walk: Walk, ms: number): void {
    const a = alongWay(walk.way, walk.gone).at, b = alongWay(walk.way, walk.gone + 1).at, ahead = distance(a, b);
    const effort = ahead === 0 ? 1 : Math.hypot(b.x - a.x, (b.y - a.y) * STROLL.depth) / ahead;
    walk.gone += (STROLL.pace * this.bearing(id).step * sizeAt(this.scene.ground!, a.y) * ms) / 1000 / effort;
    if (walk.gone < walk.long) {
      const look = this.heading(walk, walker.look.facing);
      if ((look.seen !== walker.look.seen || look.facing !== walker.look.facing) && walker.look.since >= STROLL.turnMs) walker.look = look;
      return;
    }
    if (walk.to === null) return void this.walkers.delete(id);
    walker.place = walk.to;
    walker.walk = null;
    const rest = walk.to.seat ? STROLL.sit : STROLL.rest;
    walker.rest = walker.random.int(rest.from, rest.to) * this.bearing(id).rest;
  }

  /** The rest is over: off to a free place it can reach, or another rest when there is none or somebody walks already. */
  private stroll(id: string, walker: Walker): void {
    const others = [...this.walkers].filter(([other]) => other !== id).map(([, w]) => w);
    const { ground } = this.scene;
    walker.rest = walker.random.int(STROLL.rest.from, STROLL.rest.to) * this.bearing(id).rest;
    if (!ground || !this.walked.includes(walker.place) || others.some((w) => w.walk)) return;
    const free = this.walked.filter((p) => p !== walker.place && !others.some((w) => w.place === p) && this.clear(groundWay(ground, walker.place, p), others.map((w) => w.place)));
    if (free.length > 0) this.setOff(walker, walker.place, walker.random.weighted(free.map((p) => [p, p === walker.home ? STROLL.home * this.bearing(id).home : this.draw(p, others)] as const)));
  }

  /** How likely one strolls to `place`, not its own, against another's 1. */
  private draw(place: StandingPlace, others: readonly Walker[]): number {
    if (!place.seat) return 1;
    return others.some((w) => w.place.seat) ? STROLL.together : STROLL.seat;
  }

  /** Whether `way` keeps clear of everybody standing on `places`. */
  private clear(way: readonly WorldPoint[], places: readonly StandingPlace[]): boolean {
    const long = wayLength(way);
    for (let gone = 0; gone <= long; gone += 2) {
      const { at } = alongWay(way, gone);
      if (places.some((p) => distance(p, at) < STROLL.room * (p.scale ?? 1))) return false;
    }
    return true;
  }
}
