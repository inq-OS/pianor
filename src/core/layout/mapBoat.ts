/**
 * The boats on the map of Keri: the teacher's (ft_1_27.AC2, ft_1_25.AC4), which comes in from the mainland and lands at the
 * stone pier as every visitor's does, with the few seconds of the day she lands (the boat sails in, she steps ashore and
 * walks to the house); and the fisherman's rowing boat, which lies wherever he left it, along the coast or drawn up on it.
 * Pure numbers, in the picture's fine pixels (`keriMap.ts`); a place is the middle of a boat's waterline.
 */
import type { Point } from './keriMap.ts';

/** From the open sea on the right, where the mainland is, to the pier's round head; every screen shows all of it. */
const COURSE: readonly Point[] = [{ x: 620, y: 278 }, { x: 608, y: 238 }, { x: 582, y: 206 }, { x: 552, y: 190 }];
/** The pier's head, where whoever comes by boat steps off. */
export const PIER_HEAD: Point = { x: 526, y: 180 };
/** How much of the course the days before her day take: a boat still coming stands off, clear of the pier. */
const OFFING = 0.8;

const LEGS = COURSE.slice(1).map((p, i) => Math.hypot(p.x - COURSE[i]!.x, p.y - COURSE[i]!.y));
const LONG = LEGS.reduce((sum, leg) => sum + leg, 0);

/** The place `part` (0 to 1) of the way along the course. */
function onCourse(part: number): Point {
  let left = Math.min(1, Math.max(0, part)) * LONG;
  for (const [i, leg] of LEGS.entries()) {
    const a = COURSE[i]!, b = COURSE[i + 1]!;
    if (left <= leg) return { x: a.x + ((b.x - a.x) * left) / leg, y: a.y + ((b.y - a.y) * left) / leg };
    left -= leg;
  }
  return COURSE.at(-1)!;
}

/** Where the boat is at `progress` (`TeacherToday.boat`): nearer every day, at the pier only once landed. */
export function boatOnMap(progress: number): Point {
  return onCourse(progress >= 1 ? 1 : Math.max(0, progress) * OFFING);
}

/** The landing's parts (ms of screen time): the sail in, the walk to the house, a breath at the door. AX-3 provisional. */
export const LANDING = { sail: 4200, walk: 6000, end: 400 } as const;

/** `ms` after the landing began: where the boat is, how far along her way she is (null aboard), and whether it is over. */
export function landingAt(ms: number): { readonly boat: Point; readonly walked: number | null; readonly over: boolean } {
  const part = Math.min(1, Math.max(0, ms / LANDING.sail));
  // it comes in from the offing and slows down at the pier
  const boat = onCourse(0.2 + 0.8 * (1 - (1 - part) ** 2));
  const walking = ms - LANDING.sail;
  return { boat, walked: walking < 0 ? null : Math.min(1, walking / LANDING.walk), over: walking >= LANDING.walk + LANDING.end };
}

/** Where the fisherman's boat lies, whether it is drawn up on the shore there, and which way its bow points. */
export interface FisherBerth extends Point { readonly ashore: boolean; readonly right: boolean }
/** Its berths round the island, near the shore. AX-3 provisional: which ones, and that he changes every day. */
export const FISHER_BERTHS: readonly FisherBerth[] = [
  { x: 206, y: 130, ashore: false, right: false }, { x: 90, y: 222, ashore: false, right: true }, { x: 524, y: 262, ashore: false, right: true },
  { x: 500, y: 347, ashore: false, right: false }, { x: 545, y: 112, ashore: false, right: false },
  { x: 181, y: 196, ashore: true, right: false }, { x: 476, y: 268, ashore: true, right: true }, { x: 410, y: 314, ashore: true, right: false },
];
/** The storm wind (`Wind` 3): no boat is left on the water in it. */
const STORM = 3;

/** Where the fisherman's boat lies on day `seed`; in a storm he has drawn it up on the shore. */
export function fisherBerth(seed: number, wind: number): FisherBerth {
  const berths = wind >= STORM ? FISHER_BERTHS.filter((b) => b.ashore) : FISHER_BERTHS;
  // a step that meets every berth before the first again, and never lies two days in one place
  return berths[(((seed * (berths.length === 3 ? 2 : 5)) % berths.length) + berths.length) % berths.length]!;
}
