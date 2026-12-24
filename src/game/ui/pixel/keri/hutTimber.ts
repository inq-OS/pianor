import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, cross, mix, mul, norm, sub, type Corner, type V3 } from '../paint/stage.ts';

/**
 * The docks hut's timber and straw in metres (`docs/keri/scene-docks.md`, "The hut's own scenes"), for every picture that
 * shows it: from the sea (`hutPicture.ts`) and from inside (`hutInside.ts`). The hut's middle is the origin, `y` up from
 * the sea, `z` away from the shore; turns run from `x` toward `z`. The door is between 160 and 204 degrees.
 */

export const DEG = Math.PI / 180;
/** The floor's height, the eaves' height and how far the hut leans out over the water (sideways metres per metre up). */
export const FLOOR = 3.35, EAVES = 5.55, LEAN = 0.075;
/** What a thing is made of, as the painters ask it. */
export const MADE = { none: 0, rock: 1, wood: 2, thatch: 3, under: 4, plank: 5, rope: 6, metal: 7, glass: 8, pole: 9, beam: 10 } as const;

/** A value read off a table of places and values, straight between them. */
export const lut = (t: readonly (readonly [number, number])[], x: number): number => {
  if (x <= t[0]![0]) return t[0]![1];
  for (let i = 1; i < t.length; i++) if (x <= t[i]![0]) { const [a, p] = t[i - 1]!, [b, q] = t[i]!; const k = (x - a) / (b - a); return p + (q - p) * k; }
  return t[t.length - 1]![1];
};
/** A place at a turn in degrees, `r` from the hut's middle, `y` up. */
export const polar = (deg: number, r: number, y: number): V3 => [r * Math.cos(deg * DEG), y, r * Math.sin(deg * DEG)];

/**
 * The outcrop: a rough tongue of the boulder that sticks out of the floor's rim through the opening in the rail, where the
 * fisherman sits sideways with his legs over the water. `at` is its middle line's turn; `edge` its outline seen from above,
 * metres out along that line and across it (positive to the side the legs hang over); its back stands `rise` over the
 * floor, high enough that the rim hides no boots from inside. The seat is on it, and one who sits there looks to `faces`.
 */
export const OUTCROP = {
  at: 316, rise: 0.5,
  edge: [[2.2, -0.3], [2.6, -0.22], [2.95, -0.02], [3.3, 0], [3.48, -0.2], [3.46, -0.52], [3.25, -0.8], [2.8, -0.97], [2.2, -1.05]],
  seat: { out: 3.12, across: -0.22 }, faces: 46,
} as const;
const onOutcrop = (out: number, across: number): V3 => { const a = OUTCROP.at * DEG; return [out * Math.cos(a) - across * Math.sin(a), FLOOR + OUTCROP.rise, out * Math.sin(a) + across * Math.cos(a)]; };
/** Where the hip of one who sits on the outcrop is. */
export const OUTCROP_SEAT: V3 = onOutcrop(OUTCROP.seat.out, OUTCROP.seat.across);

/** How far a place is inside the outcrop's outline (negative outside), metres. */
function insideEdge(out: number, across: number): number {
  const { edge } = OUTCROP;
  let near = 9, inside = false;
  for (const [i, [ax, ay]] of edge.entries()) {
    const [bx, by] = edge[(i + 1) % edge.length]!, dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((out - ax) * dx + (across - ay) * dy) / (dx * dx + dy * dy)));
    near = Math.min(near, Math.hypot(out - ax - t * dx, across - ay - t * dy));
    if (ay > across !== by > across && out < ax + ((across - ay) * dx) / dy) inside = !inside;
  }
  return inside ? near : -near;
}

/** Whether a place is inside the outcrop. */
export function inOutcrop(x: number, y: number, z: number): boolean {
  if (y > FLOOR + OUTCROP.rise + 0.1 || y < FLOOR - 1.1 || Math.hypot(x, z) > 3.95) return false;
  const a = OUTCROP.at * DEG, out = x * Math.cos(a) + z * Math.sin(a), across = -x * Math.sin(a) + z * Math.cos(a);
  if (out < 2.2) return false;
  // broken in big flakes: a face stands out here and is gone there
  const flake = 0.13 * (hash2(Math.floor(out * 3.1 + 0.8 * noise2(across * 3, y * 4, 281)), Math.floor(y * 4.2 + across), 280) - 0.5) + 0.08 * (noise2(out * 6, across * 6 + y * 5, 282) - 0.5);
  const up = Math.min(1, Math.max(0, (out - 2.42) / 0.42)), fall = Math.min(1, Math.max(0, (-0.62 - across) / 0.4));
  const top = FLOOR + OUTCROP.rise * up * up * (3 - 2 * up) * (1 - 0.7 * fall) + 0.05 * (noise2(out * 4, across * 4, 283) - 0.5), under = top - y;
  return under > 0 && insideEdge(out, across) > 0.5 * Math.max(0, under - 0.2) + flake * Math.min(1, under * 6);
}

/** Builds the hut: posts, rails and the roof; `lift` raises the straw by so many metres at a place (a picture may want to see out under it). */
export function buildHut(b: Build, lift: (x: number, z: number) => number = () => 0): void {
  const level = (deg: number): [number, number] => [2.12 * Math.cos(deg * DEG), 2.12 * Math.sin(deg * DEG)];
  const askew = (p: V3): V3 => [p[0] + (p[1] - FLOOR) * LEAN * 0.77, p[1], p[2] + (p[1] - FLOOR) * LEAN * 0.64];
  b.bend = askew;
  const posts = [204, 237, 270, 331, 392, 455, 520].map((deg, i) => ({ deg, out: 2.1, off: (hash2(i, 1, 31) - 0.5) * 9 }));
  for (const [i, q] of posts.entries()) {
    const foot = polar(q.deg, q.out, FLOOR - 0.08), top = polar(q.deg + q.off * 0.5, q.out + 0.05 + 0.12 * (hash2(i, 2, 31) - 0.5), EAVES + 0.3 + lift(...level(q.deg)));
    const knee = add(mix(foot, top, 0.5), [0.07 * (hash2(i, 3, 31) - 0.5), 0, 0.09 * (hash2(i, 4, 31) - 0.5)]);
    b.pole([foot, mix(foot, knee, 0.5), knee, mix(knee, top, 0.5), top], (t) => 0.165 - 0.045 * t, MADE.pole);
  }
  const arc = (from: number, to: number, r: number, y: number, thick: number, seed: number): void => {
    const n = Math.max(2, Math.ceil((to - from) / 7));
    b.pole(Array.from({ length: n + 1 }, (_, i) => polar(from + ((to - from) * i) / n, r, y + 0.05 * (noise2(i * 0.6, seed, 33) - 0.5) - 0.02 * Math.sin((i / n) * Math.PI * 4))), () => thick, MADE.pole);
  };
  const raised = (p: V3): V3 => askew([p[0], p[1] + lift(p[0], p[2]), p[2]]);
  b.bend = raised;
  arc(0, 360, 2.12, EAVES + 0.05, 0.1, 1);
  b.bend = askew;
  for (const [from, to] of [[331, 520], [204, 296]] as const) {
    arc(from, to, 2.1, FLOOR + 0.07, 0.075, from);
    arc(from, to, 2.12, FLOOR + 0.94, 0.085, from + 1);
    arc(from, to, 2.12, FLOOR + 0.5, 0.045, from + 2);
    // few stout balusters, no two alike, one gone and one broken short
    for (let k = 0, a = from + 7; a < to - 4; k++, a += 8.6 + 3 * hash2(k, from, 34)) {
      if (hash2(k, from, 35) < 0.07) continue;
      const slant = (hash2(k, from, 36) - 0.5) * 5;
      b.pole([polar(a, 2.11, FLOOR + 0.1), polar(a + slant, 2.12, FLOOR + 0.92)], () => 0.036, MADE.pole, undefined, 6);
    }
  }
  b.bend = raised;
  roof(b);
  b.bend = askew;
}

/** The roof is a hat a size too big: a round bell of straw whose peak nods to one side and whose lip sags. */
function roof(b: Build): void {
  const n = 96, m = 16, wide = 2.98, high = 1.9;
  const at = (deg: number, q: number, inward = 0): V3 => {
    const a = deg * DEG, h = high * Math.pow(Math.max(0, 1 - Math.pow(q, 1.7)), 0.86);
    const sag = q * q * (0.13 * Math.sin(a * 2 + 0.6) + 0.1 * Math.sin(a * 3 + 2) - 0.05), nod = (1 - q) * 0.34;
    const r = wide * q * (1 + 0.035 * Math.sin(a * 3 + 1)) - inward;
    // the whole hat sits askew, lower on the side over the water
    const x = r * Math.cos(a) + nod * 0.77, z = r * Math.sin(a) + nod * 0.64, tilt = -0.055 * (r * Math.cos(a) * 0.77 + r * Math.sin(a) * 0.64);
    return [x, EAVES - 0.02 + h + sag + tilt - (q > 0.84 ? (q - 0.84) * 1.7 : 0), z];
  };
  const skin = b.part(), under = b.part();
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
    const corner = (di: number, dk: number, inside: boolean): Corner => {
      const deg = ((i + di) / n) * 360, q = Math.max(0.02, (k + dk) / m), p = at(deg, q, inside ? 0.12 : 0);
      const du = sub(at(deg + 1, q), at(deg - 1, q)), dq = sub(at(deg, Math.min(1, q + 0.03)), at(deg, q - 0.03));
      const nn = norm(cross(dq, du)), up = nn[1] < 0 ? mul(nn, -1) : nn;
      return { p: inside ? add(p, [0, -0.2, 0]) : p, u: deg, v: q, n: inside ? mul(up, -1) : up };
    };
    b.quad(corner(0, 0, false), corner(1, 0, false), corner(1, 1, false), corner(0, 1, false), MADE.thatch, skin);
    b.quad(corner(0, 0, true), corner(1, 0, true), corner(1, 1, true), corner(0, 1, true), MADE.under, under);
  }
  // the lip: straw as thick as an arm, hanging in a ragged fringe (`v` over 1 is the fringe; the holes tear it)
  for (let i = 0; i < n; i++) {
    const c = (di: number, v: number): Corner => { const deg = ((i + di) / n) * 360, o = norm(polar(deg, 1, 0)); return { p: add(at(deg, 1), add([0, -(v - 1) * 0.62, 0], mul(o, 0.05 - (v - 1) * 0.12))), u: deg, v, n: norm(add(o, [0, 0.25, 0])) }; };
    b.quad(c(0, 1), c(1, 1), c(1, 2), c(0, 2), MADE.thatch, skin);
  }
  // rafters, dark under the straw
  for (let i = 0; i < 11; i++) { const deg = i * 32.7 + 6; b.pole([0.97, 0.6, 0.25].map((q) => add(at(deg, q, 0.15), [0, -0.3, 0])), () => 0.06, MADE.pole); }
  // the knob: a bundle tied off with rope
  const top = at(0, 0.02);
  b.pole([add(top, [0, -0.12, 0]), add(top, [0.02, 0.1, 0.01]), add(top, [0.05, 0.3, 0.03]), add(top, [0.08, 0.44, 0.05])], (t) => [0.2, 0.12, 0.17, 0.07][Math.min(3, Math.round(t * 3))]!, MADE.pole);
}

/** Straw hangs in ragged locks from the lip, longer here and there. */
export const torn = (made: number, u: number, v: number): boolean => made === MADE.thatch && v > 1 && v - 1 > 0.22 + 0.42 * noise2(u / 7, 3, 41) * noise2(u / 1.6, 5, 42) * 2 + 0.2 * hash2(Math.floor(u * 1.7), 7, 43);
