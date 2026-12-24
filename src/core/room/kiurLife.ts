import { mulberry32 } from '../random.ts';
import { roomCamera } from '../layout/room.ts';
import type { SkyPhase } from '../sky/skyPhase.ts';
import { flightWay, OUTSIDE, rideWay } from './kiurFlight.ts';
import { PERCHES, PERCH_IDS, type PerchId, type RoomPoint } from './kiurPerches.ts';

/**
 * What Kiur does in the living room, moment by moment (ft_1_66 rules 6 to 10): where he sits, what he is busy with, when he
 * flies and to which perch. One small act follows another; the views only draw the act he is at (`kiurMotion.ts`), so the room
 * and the piece's map over it show the same bird. Pure: the time comes in, the dice are seeded, nothing is drawn here.
 *
 * After the real tree pipit: he wags his tail as he lands, turns his head in quick looks and holds it still between them, walks
 * and never hops on level ground, sings from a high open place, and now and then climbs and parachutes down singing.
 */
export type KiurDoing =
  /** Asleep on the bed; dozing where he sits by day. */
  | 'asleep' | 'doze'
  /** Waking up: a long stretch. */
  | 'wake'
  /** Come down on a perch: his legs give and his tail wags, and at times he gives a call. */
  | 'land'
  /** Turned to the student and still, while he speaks, is asked or the pointer is on him. */
  | 'attend'
  | 'look' | 'wag' | 'preen' | 'stretch' | 'shake' | 'peck' | 'walk' | 'sing'
  | 'fly'
  /** The song flight: up from his perch, then down on spread wings, singing. */
  | 'songflight'
  /** Once round the room and out through the window with the student on his back. */
  | 'ride'
  /** Outside, past the open window, where nobody sees him; heard at times. */
  | 'away';

/** Where he is as an act ends: a perch of the room, or outside. */
export type KiurSpot = PerchId | 'out';

export interface KiurAct {
  readonly doing: KiurDoing;
  readonly from: number;
  readonly until: number;
  /** Where his feet are as the act begins and as it ends: the same point unless he walks or flies. */
  readonly start: RoomPoint;
  readonly end: RoomPoint;
  /** The perch he is at as the act ends. */
  readonly perch: KiurSpot;
  /** The way his body faces as the act begins and what he turns to at once (degrees). */
  readonly yaw: number;
  readonly toYaw: number;
  /** Different for every act: what else is left to chance in how it looks and sounds. */
  readonly seed: number;
}

/** What the room asks of him now. */
export interface KiurWish {
  readonly phase: SkyPhase;
  /** A character stands in a scene: the lighthouse window is open, and its sill is where he keeps coming back to (d371). */
  readonly window: boolean;
  /** He stays where he is (or lands) and turns to the student. */
  readonly hold: boolean;
  /** He is in his bed at once and sleeps on, whatever the hour and whoever holds him: the first-run intro shows him there. */
  readonly abed?: boolean;
  /** No song now: a note was just played, or the student turned the sounds of the place off. */
  readonly hush: boolean;
  /** Perches that are not there now (the chair, pushed aside while the desk is at work). */
  readonly without?: readonly PerchId[];
  /** The student pressed the open window: he goes out at once, is back in a moment and waits on its sill (rule 13). */
  readonly fetch?: boolean;
  /** The student has picked whom to meet: he takes them there, out through the window, and stays out. */
  readonly ride?: boolean;
}

/**
 * His pace. AX-3 provisional: how long he stays on a perch (`stay`, in acts; `first` where he is found, so a short visit sees him fly), how often he only touches a perch
 * and is off again (`dart`), how often a stay ends with the song flight, how often he leaves the open window's sill to go out (`outing`), how long
 * he is away then and when he is sent (`out`, `sent`, ms), how long a gap in the watching may be (ms)
 * before he is simply found somewhere, as on a new visit, and how long after that the room may still learn that its window is open.
 */
export const KIUR_PACE = { first: [2, 4], stay: [4, 9], homeStay: [6, 11], dart: 0.28, songflight: 0.12, outing: 0.22, out: [6000, 16_000], sent: 300, gap: 20_000, settling: 1500, turnBack: 0.75 } as const;

/** How long each act takes, in ms: the shortest and the longest. */
const LASTS: Readonly<Record<Exclude<KiurDoing, 'fly' | 'songflight' | 'ride' | 'walk' | 'away'>, readonly [number, number]>> = {
  asleep: [2000, 2000], doze: [7000, 14000], wake: [2600, 2600], attend: [500, 500], look: [2200, 5200], wag: [900, 1500], land: [900, 1500], preen: [2600, 5200],
  stretch: [1900, 2300], shake: [900, 1100], peck: [1100, 2200], sing: [3200, 5600],
};
/** How often he picks each act where he sits. */
const PICKS: readonly (readonly [KiurDoing, number])[] = [['look', 5], ['wag', 1.4], ['preen', 2.2], ['stretch', 0.7], ['shake', 0.8]];
/** How much he sings at each hour: most at dawn, as birds do. */
const SINGS: Readonly<Record<SkyPhase, number>> = { dawn: 3, day: 1.1, dusk: 1.6, night: 0 };
/** How high the song flight climbs over its start, and the highest his feet go under the ceiling, in metres. */
const CLIMB = 0.6, CEILING = 1.98;
/** He crouches this long before his legs throw him off, in ms. */
export const LEAP = 90;
/** How long he touches a perch he is off from again at once, in ms. */
const TOUCH = [260, 520] as const;

const distance = (a: RoomPoint, b: RoomPoint): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const EYE = roomCamera();

/** The way a bird at `from` faces as it goes toward `to`, as the viewer sees it: 0 at the viewer, 90 to the screen's right, below 0 to its left. */
export function wayTo(from: RoomPoint, to: { readonly x: number; readonly z: number }): number {
  const turn = Math.atan2(to.x - from.x, to.z - from.z) - Math.atan2(EYE.x - from.x, EYE.z - from.z);
  return (Math.atan2(Math.sin(turn), Math.cos(turn)) * 180) / Math.PI;
}

/** The top of a song flight that starts at `from`. */
export function songflightTop(from: RoomPoint): number {
  return Math.max(from.y + 0.08, Math.min(CEILING, from.y + CLIMB));
}

export class KiurLife {
  private readonly rng: () => number;
  private act: KiurAct | null = null;
  /** How many more acts he stays where he is. */
  private left = 0;
  private open = false;
  /** The window has opened and he has not been to its sill since: he goes there next. */
  private called = false;
  /** He is off again as soon as he has landed. */
  private darts = false;
  /** Sent out by the student and on his way out, or back in since. */
  private sent: 'no' | 'out' | 'back' = 'no';
  /** He has taken the student out, and stays there with them. */
  private carried = false;
  /** When he was last found, and whether the window was open then. */
  private seen = { at: 0, window: false };
  /** The perch before this one. */
  private before: PerchId | null = null;

  constructor(seed: number) {
    this.rng = mulberry32(seed);
  }

  /** What he does at `time` (ms, only ever forward), given what the room asks of him now. */
  at(time: number, wish: KiurWish): KiurAct {
    let act = this.act;
    if (act === null || time - act.until > KIUR_PACE.gap || time < act.from - KIUR_PACE.gap || (wish.window !== this.seen.window && time - this.seen.at < KIUR_PACE.settling) || (wish.abed && act.doing !== 'asleep') || (act.perch === 'out' && !wish.window)) act = this.found(time, wish);
    if (!wish.fetch) this.sent = 'no';
    if (!wish.ride) this.carried = false;
    if (wish.window && !this.open) this.called = act.perch !== 'sill';
    this.open = wish.window;
    act = this.cut(act, time, wish);
    while (time >= act.until) act = this.next(act, act.until, wish);
    this.act = act;
    return act;
  }

  /** Whether he sleeps by what the room asks: by night, unless somebody can be met (d371). */
  private abed(wish: KiurWish): boolean {
    return wish.abed === true || (wish.phase === 'night' && !wish.window);
  }

  private between([low, high]: readonly [number, number]): number {
    return low + (high - low) * this.rng();
  }

  private pick<T>(options: readonly (readonly [T, number])[]): T {
    let at = this.rng() * options.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [option, weight] of options) if ((at -= weight) < 0) return option;
    return options[options.length - 1]![0];
  }

  /** Where he is found as the room is first seen: asleep in bed, on the open window's sill, or somewhere about the room. */
  private found(time: number, wish: KiurWish): KiurAct {
    const perch = this.abed(wish) ? 'bed' : wish.window ? 'sill' : this.elsewhere('bed', wish);
    const { x, y, z, faces } = PERCHES[perch];
    this.left = Math.round(this.between(KIUR_PACE.first));
    this.called = this.darts = false;
    this.sent = 'no';
    this.seen = { at: time, window: wish.window };
    return this.sits(this.abed(wish) ? 'asleep' : 'look', time, { x, y, z }, perch, faces[0]!, faces[0]!);
  }

  /** The act cut short where the room asks for something else at once; a flight and a walk are always finished. */
  private cut(act: KiurAct, time: number, wish: KiurWish): KiurAct {
    if (act.doing === 'fly' || act.doing === 'songflight' || act.doing === 'ride' || act.doing === 'walk' || time >= act.until) return act;
    if (wish.abed) return act;
    if (wish.ride) return act.doing === 'away' && this.carried ? act : { ...act, until: time };
    // sent, or wanted in the room while he is outside
    if (act.doing === 'away' ? (wish.hold || wish.fetch) && this.sent === 'no' : wish.fetch && wish.window && this.sent === 'no') return { ...act, until: time };
    if (act.doing === 'away') return act;
    const called = wish.hold && act.doing !== 'attend' && act.doing !== 'wake';
    const hushed = wish.hush && act.doing === 'sing';
    const bedtime = this.abed(wish) && act.doing !== 'asleep' && !wish.hold;
    const morning = act.doing === 'asleep' && !this.abed(wish);
    return called || hushed || bedtime || morning ? { ...act, until: time } : act;
  }

  private sits(doing: KiurDoing, from: number, at: RoomPoint, perch: PerchId, yaw: number, toYaw: number): KiurAct {
    const lasts = LASTS[doing as keyof typeof LASTS];
    return { doing, from, until: from + this.between(lasts), start: at, end: at, perch, yaw, toYaw, seed: Math.floor(this.rng() * 1e9) };
  }

  /** He has come to `perch`: how long he will stay. */
  private settle(perch: PerchId, wish: KiurWish): void {
    this.darts = !wish.hold && !(wish.window && perch === 'sill') && this.rng() < KIUR_PACE.dart;
    this.left = Math.round(this.between(wish.window && perch === 'sill' ? KIUR_PACE.homeStay : KIUR_PACE.stay));
  }

  private next(last: KiurAct, from: number, wish: KiurWish): KiurAct {
    const { perch } = last;
    if (perch === 'out') return this.outside(last, from, wish);
    if (wish.ride && !wish.abed) return this.rides(last, from);
    if (wish.fetch && wish.window && !wish.abed && this.sent === 'no') {
      this.sent = 'out';
      return this.flies(last, from, 'out', wish);
    }
    return this.indoors(last, perch, from, wish);
  }

  /** Past the window: a while out there, then in to its sill; at once for the student who is to ride, and after a ride he stays out. */
  private outside(last: KiurAct, from: number, wish: KiurWish): KiurAct {
    if (this.carried) return this.away(last, from, wish);
    if (wish.ride) return this.flies(last, from, 'sill', wish);
    if (wish.fetch) this.sent = 'out';
    return last.doing === 'away' ? this.flies(last, from, 'sill', wish) : this.away(last, from, wish);
  }

  private indoors(last: KiurAct, perch: PerchId, from: number, wish: KiurWish): KiurAct {
    const { end, toYaw } = last;
    const same = (doing: KiurDoing, yaw = toYaw): KiurAct => this.sits(doing, from, end, perch, toYaw, yaw);
    if (wish.hold && !wish.abed) return same(last.doing === 'asleep' ? 'wake' : 'attend');
    if (this.abed(wish)) return perch === 'bed' ? same('asleep', PERCHES.bed.faces[0]) : this.flies(last, from, 'bed', wish);
    if (last.doing === 'asleep') {
      this.settle(perch, wish);
      return same('wake');
    }
    if (last.doing === 'fly' || last.doing === 'songflight') {
      if (!this.darts) return same('land');
      this.left = 0;
      return { ...same('land'), until: from + this.between(TOUCH) };
    }
    this.darts = false;
    const gone = wish.without?.includes(perch) ?? false;
    if (gone || this.called && wish.window || this.left-- <= 0) return this.leaves(last, from, wish);
    const { faces, high, ground } = PERCHES[perch];
    if (ground && this.rng() < 0.45) return this.walks(last, from, ground);
    const doing = this.pick([
      ...PICKS,
      ...(ground || perch === 'pile' || perch === 'bed' ? [['peck', 3] as const] : []),
      ...(high && !wish.hush ? [['sing', 1.6 * SINGS[wish.phase]] as const] : []),
      ...(wish.phase === 'day' && !wish.window && (perch === 'bed' || perch === 'post' || perch === 'pile') ? [['doze', 1] as const] : []),
    ].filter(([doing]) => doing !== last.doing || doing === 'look'));
    return same(doing, this.rng() < 0.4 ? faces[Math.floor(this.rng() * faces.length)] : toYaw);
  }

  /** Off to another perch: back to the open window's sill most times, else wherever he likes. */
  private leaves(last: KiurAct, from: number, wish: KiurWish): KiurAct {
    const perch = last.perch as PerchId;
    if (wish.window && this.called) {
      this.called = false;
      return this.flies(last, from, 'sill', wish);
    }
    if (PERCHES[perch].high && !wish.hush && wish.phase !== 'night' && this.rng() < KIUR_PACE.songflight * SINGS[wish.phase]) return this.flies(last, from, 'rug', wish, 'songflight');
    if (wish.window && perch === 'sill' && wish.phase !== 'night' && this.rng() < KIUR_PACE.outing) return this.flies(last, from, 'out', wish);
    const home = wish.window && perch !== 'sill' && this.rng() < KIUR_PACE.turnBack;
    return this.flies(last, from, home ? 'sill' : this.elsewhere(perch, wish), wish);
  }

  /** Another perch than `perch`, seldom the one he came from. */
  private elsewhere(perch: PerchId, wish: KiurWish): PerchId {
    const free = PERCH_IDS.filter((id) => id !== perch && !wish.without?.includes(id));
    return this.pick(free.map((id) => [id, PERCHES[id].weight * (id === this.before ? 0.2 : 1)] as const));
  }

  /** Outside for a while; a moment only when he was sent. */
  private away(last: KiurAct, from: number, wish: KiurWish): KiurAct {
    const lasts = this.sent === 'out' ? KIUR_PACE.sent : this.between(KIUR_PACE.out);
    this.called = false;
    return { ...last, doing: 'away', from, until: from + (wish.hold && !wish.ride && this.sent !== 'out' ? 0 : lasts), start: last.end, yaw: last.toYaw, seed: Math.floor(this.rng() * 1e9) };
  }

  private rides(last: KiurAct, from: number): KiurAct {
    this.carried = true;
    return { doing: 'ride', from, until: from + LEAP + rideWay(last.end).ms, start: last.end, end: OUTSIDE, perch: 'out', yaw: last.toYaw, toYaw: 60, seed: Math.floor(this.rng() * 1e9) };
  }

  private flies(last: KiurAct, from: number, to: KiurSpot, wish: KiurWish, doing: 'fly' | 'songflight' = 'fly'): KiurAct {
    const { x, y, z, faces, ground } = to === 'out' ? { ...OUTSIDE, faces: [60], ground: undefined } : PERCHES[to];
    const spread = (reach: number): number => (this.rng() * 2 - 1) * reach;
    const end = ground ? { x: x + spread(ground.x), y, z: z + spread(ground.z) } : { x, y, z };
    if (last.perch !== 'out') this.before = last.perch;
    if (this.sent === 'out' && to !== 'out') this.sent = 'back';
    if (to !== 'out') this.settle(to, wish);
    const seed = Math.floor(this.rng() * 1e9);
    const lasts = doing === 'songflight' ? 4600 + 900 * this.rng() : LEAP + flightWay(last.end, end, seed).ms;
    return { doing, from, until: from + lasts, start: last.end, end, perch: to, yaw: last.toYaw, toYaw: faces[Math.floor(this.rng() * faces.length)]!, seed };
  }

  /** A few steps along the ground, the way he then faces. */
  private walks(last: KiurAct, from: number, ground: { x: number; z: number }): KiurAct {
    const { x, y, z } = PERCHES[last.perch as PerchId];
    const end = { x: x + (this.rng() * 2 - 1) * ground.x, y, z: z + (this.rng() * 2 - 1) * ground.z };
    const way = distance(last.end, end);
    return { doing: 'walk', from, until: from + 200 + (way / 0.42) * 1000, start: last.end, end, perch: last.perch, yaw: last.toYaw, toYaw: wayTo(last.end, end), seed: Math.floor(this.rng() * 1e9) };
  }
}
