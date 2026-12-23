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

/** The light in the air round the fire at a place (pixels from the middle of the pan's rim): 0 none to 1 closest. */
export function glowAt(x: number, y: number, lamps: readonly Lamp[], half: number): number {
  let sum = 0;
  for (const lamp of lamps) sum += lamp.power / (1 + ((x - lamp.x) ** 2 + (y - lamp.y) ** 2) / (half * half * 1.1));
  return Math.max(0, Math.min(1, (sum - 0.1) / 0.9));
}
