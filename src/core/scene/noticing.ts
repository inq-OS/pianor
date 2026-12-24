/**
 * Those in a scene notice each other (ft_1_24.AC12): who stands by turns to the one heard, talking or playing, and listens;
 * one who walks past is looked at, and one who stops beside another greets it. It says only which way one looks and whether it
 * listens, over where `SceneWalkers` has it stand. Seeded, stepped by the time given; pure. AX-3 provisional: the numbers.
 */
import { PLAIN_BEARING, type Bearing } from '../character/bearing';
import type { Facing } from '../contracts';
import { Random } from '../random';
import { distance } from '../world/world';
import type { Stance } from './sceneWalkers';

export const NOTICE = {
  /** How long until one turns, ms: each in its own time, so they do not turn as one. */
  react: { from: 250, to: 900 },
  /** How long one listens (nods along) once turned; while the other goes on it stays turned, and looks on this long after. */
  listen: { from: 6_000, to: 14_000 }, linger: { from: 1_000, to: 3_000 },
  /** How long one looks at who comes by, and how long two nod who meet for the first time on a visit. */
  greet: { from: 2_500, to: 5_000 }, nod: 1_500,
  /** One coming by is noticed this near, and one this little aside is looked at without turning (fine pixels at life size). */
  near: 150, aside: 10,
} as const;

/** Somebody in the scene as the others see it. */
export interface Noticed extends Pick<Stance, 'x' | 'y' | 'scale' | 'facing' | 'walking'> {
  /** It can turn on the spot: one who sits, or a face in a tree, cannot. */
  readonly turns: boolean;
  /** It stands still on its way (spoken to, or something is open over the scene). */
  readonly waits?: boolean;
}

interface Look {
  readonly of: string;
  /** It is for who was heard, not for who came by. */
  readonly heard: boolean;
  wait: number;
  listen: number;
  /** What is left of it once turned; null while the other is heard. */
  left: number | null;
  facing: Facing | null;
}

export class Noticing {
  private readonly random: Random;
  private readonly looks = new Map<string, Look>();
  /** Who walked as last seen, who has looked up at whose walk, and who has met whom on this visit. */
  private readonly walked = new Set<string>();
  private readonly passed = new Set<string>();
  private readonly met = new Set<string>();

  /** `bearing`: how each meets others by its nature (ft_1_24.AC13). */
  constructor(seed: string, private readonly bearing: (id: string) => Bearing = () => PLAIN_BEARING) {
    this.random = Random.derive(seed, 'notice');
  }

  /** `ms` go by among `people`, by id; `heard` talks or plays now. */
  tick(ms: number, people: ReadonlyMap<string, Noticed>, heard: string | null): void {
    for (const id of this.looks.keys()) if (!people.has(id)) this.looks.delete(id);
    for (const id of this.walked) if (!people.has(id)) this.walkOver(id);
    for (const [id, one] of people) {
      if (one.walking) this.comesBy(id, one, people);
      else if (this.walked.has(id)) this.stops(id, one, people);
    }
    for (const [id, one] of people) {
      if (one.walking && !one.waits) this.looks.delete(id);
      else this.look(id, one, ms, people, heard);
    }
  }

  /** The way `id` has turned, or null where it looks its own way. */
  facing(id: string): Facing | null {
    return this.looks.get(id)?.facing ?? null;
  }

  /** Whether `id` listens, or nods to somebody. */
  listens(id: string): boolean {
    const look = this.looks.get(id);
    return look !== undefined && look.wait <= 0 && look.listen > 0;
  }

  /** Those near look up at one who walks past, once a walk. */
  private comesBy(id: string, one: Noticed, people: ReadonlyMap<string, Noticed>): void {
    this.walked.add(id);
    for (const other of this.beside(id, one, people)) {
      const pair = `${other}>${id}`;
      if (this.passed.has(pair)) continue;
      this.passed.add(pair);
      this.turnTo(other, id, 0);
    }
  }

  /** One who stops beside another looks at the nearest, and that one at it; the first time they nod. */
  private stops(id: string, one: Noticed, people: ReadonlyMap<string, Noticed>): void {
    this.walkOver(id);
    const nearest = this.beside(id, one, people)[0];
    if (nearest === undefined) return;
    const pair = [id, nearest].sort().join('+'), nod = this.met.has(pair) ? 0 : NOTICE.nod;
    this.met.add(pair);
    this.turnTo(id, nearest, nod);
    this.turnTo(nearest, id, nod);
  }

  /** The walk of `id` has ended, here or out of the scene: its next one is looked at anew. */
  private walkOver(id: string): void {
    this.walked.delete(id);
    for (const pair of this.passed) if (pair.endsWith(`>${id}`)) this.passed.delete(pair);
  }

  /** Those at rest near `one`, the nearest first. */
  private beside(id: string, one: Noticed, people: ReadonlyMap<string, Noticed>): string[] {
    return [...people].filter(([other, p]) => other !== id && !p.walking && distance(p, one) <= NOTICE.near * this.bearing(other).near * p.scale)
      .sort(([, a], [, b]) => distance(a, one) - distance(b, one)).map(([other]) => other);
  }

  private turnTo(id: string, of: string, listen: number, heard = false): void {
    this.looks.set(id, { of, heard, wait: this.some('react') * this.bearing(id).react, listen, left: heard ? null : this.some('greet'), facing: this.facing(id) });
  }

  /** One at rest or waiting: whom it looks at now, and which way that is. */
  private look(id: string, one: Noticed, ms: number, people: ReadonlyMap<string, Noticed>, heard: string | null): void {
    const before = this.looks.get(id), hears = heard !== null && heard !== id && people.has(heard);
    // whom it greets it looks at to the end
    if (hears && (!before || (before.heard && before.of !== heard))) this.turnTo(id, heard, this.some('listen') * this.bearing(id).listen, true);
    const look = this.looks.get(id);
    if (!look) return;
    if (look.heard) {
      if (hears && look.left !== null) Object.assign(look, { left: null, listen: this.some('listen') * this.bearing(id).listen });
      else if (!hears && look.left === null) Object.assign(look, { left: this.some('linger'), listen: 0 });
    }
    const of = people.get(look.of);
    if (!of || (look.left !== null && look.left <= 0)) {
      // from one who came by straight to the one heard meanwhile, who may be the same
      if (hears) this.turnTo(id, heard, this.some('listen') * this.bearing(id).listen, true);
      else this.looks.delete(id);
      return;
    }
    if ((look.wait -= ms) > 0) return;
    look.listen -= ms;
    if (look.left !== null) look.left -= ms;
    const aside = of.x - one.x;
    if (one.turns && Math.abs(aside) >= NOTICE.aside * one.scale) look.facing = aside > 0 ? 'right' : 'left';
  }

  private some(of: 'react' | 'listen' | 'linger' | 'greet'): number {
    return this.random.int(NOTICE[of].from, NOTICE[of].to);
  }
}
