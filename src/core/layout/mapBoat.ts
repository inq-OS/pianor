/**
 * The teacher's boat on the map of Keri (ft_1_27.AC2, ft_1_25.AC4): its course over the open sea to the southern quay, where
 * it is on it, and the few seconds of the day she lands: the boat sails in, she steps ashore and walks to the house. Pure
 * numbers, in fine pixels of the painted picture (`keriMap.ts`); a place is the middle of the boat's waterline.
 */
interface Point { readonly x: number; readonly y: number }

/** From the open sea south of the island, round the rocks and in along the quay's west side; every screen shows all of it. */
const COURSE: readonly Point[] = [{ x: 316, y: 340 }, { x: 420, y: 338 }, { x: 512, y: 324 }, { x: 556, y: 305 }, { x: 577, y: 291 }];
/** The head of the southern quay, where she steps off. */
export const QUAY_HEAD: Point = { x: 603, y: 289 };
/** How much of the course the days before her day take: a boat still coming stands off, clear of the quay. */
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

/** Where the boat is at `progress` (`TeacherToday.boat`): nearer every day, at the quay only once landed. */
export function boatOnMap(progress: number): Point {
  return onCourse(progress >= 1 ? 1 : Math.max(0, progress) * OFFING);
}

/** The landing's parts (ms of screen time): the sail in, the walk to the house, a breath at the door. AX-3 provisional. */
export const LANDING = { sail: 4200, walk: 6000, end: 400 } as const;

/** `ms` after the landing began: where the boat is, how far along her way she is (null aboard), and whether it is over. */
export function landingAt(ms: number): { readonly boat: Point; readonly walked: number | null; readonly over: boolean } {
  const part = Math.min(1, Math.max(0, ms / LANDING.sail));
  // it comes in from the offing and slows down at the quay
  const boat = onCourse(0.45 + 0.55 * (1 - (1 - part) ** 2));
  const walking = ms - LANDING.sail;
  return { boat, walked: walking < 0 ? null : Math.min(1, walking / LANDING.walk), over: walking >= LANDING.walk + LANDING.end };
}
