import type { FireGrid } from './windFire.ts';

/**
 * The light a living fire (`windFire.ts`) throws on what stands round it, worked out from the fire as it burns at that
 * very moment: where the flame leans, how high it stands and how hot it is. A surface takes it in flat steps, as the
 * painted light does, so when the flame swings over, the light and the pan's own shadow swing with it. Pure.
 */

/** A part of the fire as a lamp: its place in pixels from the middle of the pan's rim (down is positive), and its strength (the whole fire is about 1). */
export interface Lamp { x: number; y: number; power: number }

/** Heights, in the pan's half width, at which the fire is cut into lamps. */
const CUTS = [0.45, 1.05];
/** What a pixel of each colour gives out, dark to light. */
const SHINE = [0, 0.05, 0.12, 0.35, 0.7, 1.1, 1.5];

/** How much more the light swings than the fire's size. */
const LEAP = 2.2;

/** The fire of a moment as three lamps: its bed, its body and its crown. */
export function lampsOf(tones: Uint8Array, grid: FireGrid): Lamp[] {
  const sums = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], { w, cx, rim, half } = grid;
  tones.forEach((v, i) => {
    if (!v) return;
    const x = i % w, y = (i - x) / w, up = (rim - y) / half, s = sums[up < CUTS[0]! ? 0 : up < CUTS[1]! ? 1 : 2]!, shine = SHINE[v]!;
    s[0]! += shine; s[1]! += shine * (x - cx); s[2]! += shine * (y - rim);
  });
  // the eye sees a fire's light leap more than the fire itself: a flare counts for more than its size
  const whole = sums.reduce((s, [sum]) => s + sum!, 0) / (1.35 * half * half), leap = whole ** (LEAP - 1);
  return sums.map(([sum, sx, sy]) => (sum ? { x: sx! / sum, y: sy! / sum, power: (leap * sum) / (1.35 * half * half) } : { x: 0, y: 0, power: 0 }));
}

/**
 * The places of a picture that can take the fire's light, worked out once with the picture: arrays with one entry for
 * each place. Lengths are in pixels from the middle of the pan's rim: right, down and toward the viewer.
 */
export interface LitPlaces {
  /** Where the place is and which way its surface faces (-127 to 127). */
  px: Int16Array; py: Int16Array; pz: Int16Array;
  nx: Int8Array; ny: Int8Array; nz: Int8Array;
  /** How much of the light it swallows, 0 to 255. */
  dim: Uint8Array;
}

/** How far the light reaches, in pixels, at which distance it has halved, and how much of it wraps round a turned face. */
const REACH = 240, HALF = 90, SOFT = 0.12;

/** How much light place `i` takes, 0 to about 1.2. The pan (its rim `half` wide) throws its shadow on what lies under it. */
export function lightAt(p: LitPlaces, i: number, lamps: readonly Lamp[], half: number): number {
  const x = p.px[i]!, y = p.py[i]!, z = p.pz[i]!;
  let sum = 0;
  for (const lamp of lamps) {
    if (lamp.power < 0.01) continue;
    const dx = lamp.x - x, dy = lamp.y - y, d = Math.hypot(dx, dy, z) + 1;
    if (d > REACH) continue;
    const face = (p.nx[i]! * dx + p.ny[i]! * dy - p.nz[i]! * z) / (127 * d) + SOFT;
    if (face <= 0) continue;
    let open = 1;
    if (y > 0) {
      // where the way from the lamp crosses the rim's plane: inside the rim the pan stands between
      const u = lamp.y / (lamp.y - y), cx = lamp.x + (x - lamp.x) * u, cz = z * u, out = Math.hypot(cx, cz) / half;
      open = Math.max(0, Math.min(1, (out - 0.85) / 0.3));
    }
    sum += (lamp.power * face * open * (0.6 + 18 / (d + 10))) / (1 + (d / HALF) ** 2);
  }
  return Math.max(0, sum * 1.25 - p.dim[i]! / 255);
}

/** The places of a picture that can take the fire's light: which pixel each is and how light it is in its own run (0 to 255). */
export interface FirePlaces extends LitPlaces { at: Uint32Array; own: Uint8Array }
/** One place before it is packed: from the middle of the pan's rim in pixels (right, down, toward the viewer), the way it faces, the light it swallows (0 to 1), its own tone (0 to 1). */
export interface LitPlace { from: readonly [number, number, number]; faces: readonly [number, number, number]; dim: number; own: number }

/** Below this a place shows no light at all. */
export const LEAST = 0.08;
/** Packs the places the fire of a pan `half` wide each way can ever light, trying it leaned both ways and upright; the rest are left out, so a frame asks only for these. */
export function litPlaces(found: ReadonlyMap<number, LitPlace>, half: number): FirePlaces {
  const pack = (all: readonly (readonly [number, LitPlace])[]): FirePlaces => {
    const whole = (k: number): Int16Array => Int16Array.from(all, ([, p]) => Math.max(-32000, Math.min(32000, p.from[k]!))), way = (k: number): Int8Array => Int8Array.from(all, ([, p]) => p.faces[k]! * 127);
    return { at: Uint32Array.from(all, ([i]) => i), own: Uint8Array.from(all, ([, p]) => p.own * 255), dim: Uint8Array.from(all, ([, p]) => Math.min(1, p.dim) * 255), px: whole(0), py: whole(1), pz: whole(2), nx: way(0), ny: way(1), nz: way(2) };
  };
  // a crack stays dark whatever burns before it
  const all = [...found].filter(([, p]) => p.own >= 0.2), places = pack(all);
  const tries = [-14, 0, 14].map((x): Lamp[] => [{ x, y: -4, power: 0.5 }, { x: x * 1.2, y: -11, power: 0.8 }, { x: x * 0.6, y: -22, power: 0.6 }]);
  return pack(all.filter((_, k) => tries.some((lamps) => lightAt(places, k, lamps, half) > LEAST)));
}
