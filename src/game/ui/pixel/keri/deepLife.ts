import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01, smoothstep } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { fish, kelp } from './deepGrowth.ts';
import { F, of } from './deepInks.ts';
import { DEEP_H, DEEP_W, type Point, type Put } from './deepRock.ts';
import { lightAt, shade, type Pool } from './deepWater.ts';

/**
 * What moves in the water over the sunken boulder (`deepAbove.ts`), laid over the still picture at `t` ms: the light that
 * the waves far above gather on the sand, breath out of the dark, a loose school and one curious fish by day, sparks of
 * glowing plankton at night. Pure: one moment always looks the same, and nothing jumps from one moment to the next.
 */

/** The picture with nothing in it that moves; `near` is 1 where a rock near the viewer hides what swims behind it, 2 where the boulder stands. */
export interface DeepStill { pixels: Uint8Array; near: Uint8Array; pool: Pool }

/** How strongly the light plays on the bed at an hour, how many of the school are out, and how many sparks glow. */
const HOURS: Readonly<Record<SkyPhase, { play: number; school: number; sparks: number }>> = {
  day: { play: 1, school: 8, sparks: 0 }, dawn: { play: 0.8, school: 5, sparks: 0 }, dusk: { play: 0.7, school: 8, sparks: 14 }, night: { play: 0.45, school: 0, sparks: 60 },
};
/** Where the breath comes up, how many bubbles a breath has, and how long until the next one (ms). */
const BREATH = { x: 384, y: 76, bubbles: 7, every: 6400 } as const;
/** The runs the light can lift, each colour with its run and its place there. */
const PLACES = new Map<number, readonly [readonly number[], number]>([F.deep, F.reef, F.teal, F.pearl].flatMap((run) => run.map((c, k) => [c, [run, k]] as const)));

/** The bright net that waves throw on a bed: thin where it is sharp, 0 between its lines. */
function net(x: number, y: number, s: number): number {
  const bend = 9 * noise2(x / 40 + 0.13 * s, y / 17, 1131), a = Math.abs(noise2((x + bend) / 23 - 0.16 * s, y / 9.5 + 0.09 * s, 1132) - 0.5), b = Math.abs(noise2((x - bend) / 31 + 0.12 * s, y / 12 - 0.1 * s, 1133) - 0.5);
  return Math.max(smoothstep(0.055, 0.012, a), 0.8 * smoothstep(0.045, 0.01, b));
}
/** The places of a still picture the light can play on, and how strongly each takes it: worked out once, since every look asks. */
const lit = new WeakMap<DeepStill, { at: Uint32Array; takes: Float32Array }>();
function litPlaces(still: DeepStill): { at: Uint32Array; takes: Float32Array } {
  const known = lit.get(still);
  if (known) return known;
  const { x: mx, y: my, wide, high } = still.pool, at: number[] = [], takes: number[] = [];
  for (let y = Math.max(0, Math.floor(my - high)); y < Math.min(DEEP_H, my + high); y++) for (let x = Math.max(0, Math.floor(mx - wide)); x < Math.min(DEEP_W, mx + wide); x++) {
    const i = y * DEEP_W + x, p = PLACES.get(still.pixels[i]!), take = smoothstep(0.05, 0.4, lightAt(still.pool, x, y));
    // a place that takes less than this never comes up to a whole tone
    if (still.near[i] === 1 || !p || p[1] < 0.4 * p[0].length || take < 0.22) continue;
    at.push(i); takes.push(take);
  }
  const found = { at: Uint32Array.from(at), takes: Float32Array.from(takes) };
  lit.set(still, found);
  return found;
}
function playOfLight(out: Uint8Array, still: DeepStill, play: number, s: number): void {
  const { at, takes } = litPlaces(still);
  for (let n = 0; n < at.length; n++) {
    const i = at[n]!, lift = Math.round(play * 2.3 * net(i % DEEP_W, Math.floor(i / DEEP_W), s) * takes[n]!);
    if (lift < 1) continue;
    const p = PLACES.get(out[i]!)!;
    out[i] = p[0][Math.min(p[0].length - 1, p[1] + lift)]!;
  }
}

/** Breath: a string of bubbles lets go one after the other; they grow as they rise, wobble, and are gone out of the top. */
function breath(put: Put, t: number): void {
  for (let n = Math.floor(t / BREATH.every) - 1; n <= t / BREATH.every; n++) for (let k = 0; k < BREATH.bubbles; k++) {
    const age = (t - n * BREATH.every) / 1000 - 0.42 * k - 0.3 * hash2(k, n, 1134), y = BREATH.y - age * (17 + 5 * hash2(k, n, 1135));
    if (age < 0 || y < -4) continue;
    const r = 0.8 + 1.5 * hash2(k, n, 1136) + 0.012 * (BREATH.y - y), x = BREATH.x + 3.6 * Math.sin(age * 2.3 + 2 * hash2(k, n, 1137)) * Math.min(1, age) - 0.09 * (BREATH.y - y);
    for (let a = 0.4; a < 6.7; a += 0.2) if (r > 1.6 || Math.round(a * 5) % 8 > 1) put(x + r * Math.cos(a), y + r * Math.sin(a), of(F.deep, a > 3.4 && a < 5.2 ? 0.86 : 0.42));
  }
}

/** The school's way: once round the boulder, out of sight for a while behind the rocks on either side. */
const way = (s: number): Point => [344 + 204 * Math.cos(s / 7), 186 + 80 * Math.sin(s / 7) + 9 * Math.sin(s / 2.9)];
/** One of the school: it follows the way in its own place among the others, and never quite as the next one does. */
function schooling(k: number, s: number): { x: number; y: number; long: number; toward: number } {
  const late = 0.3 * hash2(k, 1, 1138), off = (q: number): Point => { const [x, y] = way(q - late); return [x + 23 * (k % 3) - 23 + 9 * (hash2(k, 2, 1138) - 0.5) + 3 * Math.sin(q * 0.9 + k), y + 13 * Math.floor(k / 3) - 13 + 6 * (k % 2) + 1.6 * Math.sin(q * 1.3 + 2 * k)]; };
  const [x, y] = off(s), [nx] = off(s + 0.1);
  return { x, y, long: 10 + 6 * hash2(k, 4, 1138), toward: (nx - x) / 1.6 };
}
/** The curious one: it creeps up to the carved stone, stands before it, and is off again with a start. */
function curious(s: number): { x: number; y: number; long: number; toward: number } {
  const u = (s % 19) / 19, near = smoothstep(0.06, 0.62, u) - smoothstep(0.84, 0.9, u), away = u > 0.84 && u < 0.97;
  return { x: 170 + 44 * near + 0.8 * Math.sin(s * 1.7), y: 196 - 12 * near + 1.4 * Math.sin(s * 1.1), long: 13, toward: away ? -1 : 1 };
}
/** A fish as it looks while it swims: shorter as it turns, its tail going, its shade on the sand under it. */
function swim(put: Put, out: Uint8Array, f: { x: number; y: number; long: number; toward: number }, tone: number, s: number, hidden: (x: number, y: number) => boolean): void {
  const seen = Math.min(1, Math.max(0.45, Math.abs(f.toward))), g = f.toward < 0 ? -1 : 1, beat = Math.sin(s * 9 + f.x * 0.2);
  if (!hidden(f.x, f.y + 26)) shade(out, Math.round(f.x) - g * 4 + 9, Math.round(f.y) + 26, 6, 1, 0.2);
  fish(put, Math.round(f.x), Math.round(f.y), Math.max(5, Math.round(f.long * seen + 0.7 * beat)), g, tone);
}

/** Lays everything that moves over the still picture `still`, at `t` ms, into `out` (as large as the picture). */
export function layDeepLife(out: Uint8Array, still: DeepStill, phase: SkyPhase, t: number): void {
  out.set(still.pixels);
  const s = t / 1000, hour = HOURS[phase];
  const hidden = (x: number, y: number): boolean => { const i = Math.round(x), j = Math.round(y); return i < 0 || j < 0 || i >= DEEP_W || j >= DEEP_H || still.near[j * DEEP_W + i] === 1; };
  const put: Put = (x, y, c) => { if (!hidden(x, y)) out[Math.round(y) * DEEP_W + Math.round(x)] = c; };
  playOfLight(out, still, hour.play, s);
  // the kelp leans with the swell, its foot still
  for (const [x, tall, k] of [[112, 62, 1], [96, 78, 2], [122, 40, 3]] as const) kelp((a, b, c) => put(a + Math.round(6 * clamp01((74 - b) / tall) ** 1.4 * Math.sin(s * 0.8 + k - (74 - b) / 34)), b, c), x, 74, tall, k, 0.13);
  breath(put, t);
  // on the far half of its way the school swims behind the boulder
  const behind = Math.sin(s / 7) < 0.1, lost = (x: number, y: number): boolean => hidden(x, y) || (behind && still.near[Math.round(y) * DEEP_W + Math.round(x)] === 2);
  for (let k = 0; k < hour.school; k++) swim((x, y, c) => { if (!lost(x, y)) put(x, y, c); }, out, schooling(k, s), 0.36 + 0.12 * hash2(k, 5, 1138), s + k, lost);
  if (phase !== 'night') swim(put, out, curious(s), 0.42, s * 0.6, hidden);
  // what sinks slowly through the light
  for (let k = 0; k < 80; k++) {
    const x = 180 + 290 * hash2(k, 1, 1093) + 5 * Math.sin(s * 0.3 + k), y = (250 * hash2(k, 2, 1093) + s * (1.2 + 1.6 * hash2(k, 4, 1093))) % 250;
    put(x, y, of(F.deep, 0.46 + 0.46 * hash2(k, 3, 1093)));
  }
  // plankton that glows for a moment where the water stirs it
  for (let k = 0; k < hour.sparks; k++) {
    const beat = 2.6 + 3 * hash2(k, 1, 1139), n = Math.floor(s / beat + hash2(k, 2, 1139)), u = s / beat + hash2(k, 2, 1139) - n, glow = Math.sin(Math.PI * u) ** 2;
    const x = 150 + 340 * hash2(k, n, 1140) + 6 * u, y = 60 + 230 * hash2(k, n, 1141) - 5 * u;
    if (glow > 0.25) put(x, y, of(F.pearl, 0.55 + 0.45 * glow));
    if (glow > 0.7) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) put(x + i, y + j, of(F.teal, 0.62));
  }
}
