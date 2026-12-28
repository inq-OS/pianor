import { onWall, ROOM, wallFrame } from '../layout/room.ts';
import type { RoomPoint } from './kiurPerches.ts';

/**
 * The line Kiur flies and how fast (ft_1_66 rule 7), as a small bird does between two perches: he is thrown off by his legs at once,
 * drops away from a high perch, beats up to speed within half a metre, jinks round a corner or two in the middle of a longer way,
 * and swoops up from below onto the perch, which is what stops him. Zebra finches leave a perch at about 2 m/s and reach up to 6 on
 * six metres (docs/knowledge/research-library.md); he keeps under that so that the student can follow him. Pure.
 */
export interface FlightWay {
  /** How long it takes from his feet leaving the perch to their touching the next, in ms. */
  readonly ms: number;
  /** Where his feet are `t` ms after he left. */
  readonly at: (t: number) => RoomPoint;
}

/** Metres and seconds. AX-3 provisional: how hard he starts (`push`, `gain`), his most, and how hard he brakes down to `touch`. */
export const FLIGHT = { push: 1.9, gain: 13, most: 4.6, brake: 15, touch: 0.9 } as const;
/** How round his corners are: this far before one he starts to turn, in metres. */
const CORNER = 0.34;
/** From this height up a perch stands free in the air: he drops off it and swoops up onto it. */
const FREE = 0.75;
/** The lowest and highest his feet go in the air inside the room. */
const LOW = 0.06, CEILING = 2;

/** The middle of the opening of the lighthouse window, and where he is when he is outside and out of sight: past the wall, toward the viewer. */
export const WINDOW: RoomPoint = { ...onWall('left', (ROOM.windowSide.a0 + ROOM.windowSide.a1) / 2 + 0.05, -ROOM.wall / 2), y: 1.38 };
export const OUTSIDE: RoomPoint = { ...onWall('left', 2.1, -1.1), y: 1.7 };

const EAST = wallFrame('left');
/** How far outside the inner face of the lighthouse window's wall a point is, in metres; below 0 in the room. */
export function beyondWindow(at: RoomPoint): number {
  return -((at.x - EAST.x) * EAST.nx + (at.z - EAST.z) * EAST.nz);
}

const minus = (a: RoomPoint, b: RoomPoint): RoomPoint => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const plus = (a: RoomPoint, d: RoomPoint, part = 1): RoomPoint => ({ x: a.x + d.x * part, y: a.y + d.y * part, z: a.z + d.z * part });
const size = (d: RoomPoint): number => Math.hypot(d.x, d.y, d.z);
/** One of many even numbers from 0 to 1 a seed gives, by `k`. */
const roll = (seed: number, k: number): number => {
  const v = Math.sin((seed % 99991) * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** The corners of his way from `start` to `end`, both included. */
function corners(start: RoomPoint, end: RoomPoint, seed: number): RoomPoint[] {
  const outward = end.x === OUTSIDE.x && end.z === OUTSIDE.z, inward = start.x === OUTSIDE.x && start.z === OUTSIDE.z;
  // through the window: in the middle of its opening, and a little way out before he turns off along the wall
  const beyond: RoomPoint = { ...onWall('left', 1.02, -0.95), y: 1.62 };
  if (outward) return [...corners(start, WINDOW, seed).slice(0, -1), WINDOW, beyond, end];
  if (inward) return [start, beyond, WINDOW, ...corners(WINDOW, end, seed).slice(1)];
  const d = minus(end, start), way = Math.hypot(d.x, d.z), level = way || 1;
  const inside = (p: RoomPoint): RoomPoint => ({ ...p, y: Math.max(LOW, Math.min(CEILING, p.y)) });
  if (way < 1) return [start, inside({ ...plus(start, d, 0.5), y: Math.max(start.y, end.y) + 0.12 }), end];
  const side = { x: -d.z / level, y: 0, z: d.x / level }, hand = roll(seed, 1) < 0.5 ? -1 : 1;
  const off = plus(start, d, 0.32 / way), on = plus(end, d, -0.42 / way);
  const out: RoomPoint[] = [start, inside({ ...off, y: start.y + (start.y > FREE ? -0.14 : 0.3) })];
  // a jink to one side, and on a long way another back
  const jinks = way > 2.4 && roll(seed, 2) < 0.6 ? 2 : 1;
  for (let k = 0; k < jinks; k++) {
    const part = jinks === 1 ? 0.38 + 0.24 * roll(seed, 3) : 0.34 + 0.3 * k + 0.08 * roll(seed, 4 + k);
    const wide = hand * (k === 0 ? 1 : -0.8) * (0.14 + 0.2 * roll(seed, 6 + k)) * Math.min(1.6, way / 1.6);
    const at = plus(plus(start, d, part), side, wide);
    out.push(inside({ ...at, y: at.y + (roll(seed, 8 + k) - 0.35) * 0.4 }));
  }
  out.push(inside({ ...on, y: end.y + (end.y > FREE ? -0.2 : 0.2) }), end);
  return out;
}

const STEPS = 10;

/** Many points along the corners, each corner rounded off. */
function rounded(points: readonly RoomPoint[]): RoomPoint[] {
  const out: RoomPoint[] = [points[0]!];
  for (let i = 1; i < points.length - 1; i++) {
    const corner = points[i]!, back = minus(points[i - 1]!, corner), on = minus(points[i + 1]!, corner);
    const from = plus(corner, back, Math.min(0.5, CORNER / (size(back) || 1))), to = plus(corner, on, Math.min(0.5, CORNER / (size(on) || 1)));
    for (let k = 0; k <= STEPS; k++) {
      const t = k / STEPS;
      const bend = (a: number, b: number, c: number): number => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
      out.push({ x: bend(from.x, corner.x, to.x), y: bend(from.y, corner.y, to.y), z: bend(from.z, corner.z, to.z) });
    }
  }
  return [...out, points[points.length - 1]!];
}

/** How far he has come after `t` seconds, and in how many he comes `length` metres. */
function pace(length: number): { seconds: number; gone: (t: number) => number } {
  const { push, gain, brake, touch } = FLIGHT;
  // the speed he reaches where starting and braking meet, on a way too short for his most
  const peak = Math.min(FLIGHT.most, Math.sqrt((2 * length * gain * brake + brake * push ** 2 + gain * touch ** 2) / (gain + brake)));
  const up = Math.max(0, peak - push) / gain, down = Math.max(0, peak - touch) / brake;
  const rising = ((push + peak) / 2) * up, falling = ((peak + touch) / 2) * down, level = Math.max(0, length - rising - falling) / peak;
  const seconds = up + level + down;
  return {
    seconds,
    gone: (t) => {
      if (t < up) return push * t + (gain * t * t) / 2;
      if (t < up + level) return rising + peak * (t - up);
      const left = Math.max(0, seconds - t);
      return length - touch * left - (brake * left * left) / 2;
    },
  };
}

/** His way from `start` to `end`; the same seed gives the same way. */
export function flightWay(start: RoomPoint, end: RoomPoint, seed: number): FlightWay {
  return along(corners(start, end, seed));
}

/** With the student on his back (rule 14): one round through the room, near enough to be seen, then out through the window. */
export function rideWay(start: RoomPoint): FlightWay {
  const round: RoomPoint[] = [{ x: -2.1, y: 1.2, z: 1.75 }, { x: -0.7, y: 1.3, z: 2.7 }, { x: -0.1, y: 1.62, z: 1.7 }, { x: -1.7, y: 1.7, z: 1.15 }];
  return along([start, ...round, ...corners(WINDOW, OUTSIDE, 1).slice(-3)]);
}

function along(points: readonly RoomPoint[]): FlightWay {
  const start = points[0]!, end = points[points.length - 1]!;
  const line = rounded(points), far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1]! + size(minus(line[i]!, line[i - 1]!)));
  const length = far[far.length - 1]!, { seconds, gone } = pace(length);
  return {
    ms: seconds * 1000,
    at: (t) => {
      if (t <= 0) return start;
      if (t >= seconds * 1000) return end;
      const at = Math.max(0, Math.min(length, gone(t / 1000)));
      let i = 1;
      while (i < far.length - 1 && far[i]! < at) i++;
      const step = far[i]! - far[i - 1]!;
      return plus(line[i - 1]!, minus(line[i]!, line[i - 1]!), step > 0 ? (at - far[i - 1]!) / step : 1);
    },
  };
}
