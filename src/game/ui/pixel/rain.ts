import type { SkyPhase } from '../../../core/sky/skyPhase.ts';
import type { Weather } from '../../../core/sky/weather.ts';
import type { Wind } from '../../../core/sky/wind.ts';
import { ART_DETAIL } from '../../../core/layout/frame.ts';
import { createBitmap, type Bitmap } from './bitmap.ts';
import type { Mote } from './motes.ts';
import { hash2 } from './paint/noise.ts';
import type { WindWay } from './paint/motion.ts';

/**
 * Rain over a painted place (ft_1_14.AC10): two sheets of streaks, a far one behind the people and a near one before them, each a small
 * tile that repeats without a seam and slides along its own slant, leaning with the place's wind; drops that burst where they
 * land; and the place's colours as they are under a wet sky. Pure: `PixelScene.rain` only lays what this gives.
 */

/** The side of a sheet's tile, in fine pixels. */
export const RAIN_TILE = 256;

/** A sheet of rain. AX-3 provisional: how long a streak is (fine pixels down), how many are in a tile at each wind, how fast they fall (fine pixels a second), how solid. */
export interface RainSheet { readonly long: number; readonly count: readonly number[]; readonly fall: number; readonly solid: number }
/** Behind the people, before them, or seen through a room's small windows, where only close rain can be told. */
export type RainDepth = 'far' | 'near' | 'window';
export const RAIN_SHEETS: Readonly<Record<RainDepth, RainSheet>> = {
  far: { long: 9, count: [130, 170, 230, 300], fall: 420, solid: 0.3 },
  window: { long: 7, count: [340, 420, 520, 620], fall: 360, solid: 0.5 },
  near: { long: 20, count: [26, 34, 48, 64], fall: 760, solid: 0.45 },
};
/** How far the rain leans over for each pixel it falls, at each wind: straight in a calm, driven in a storm. */
const LEAN: readonly number[] = [0.04, 0.14, 0.32, 0.62];

/** A drop's colour in each hour: it only holds what light the sky has. */
export const RAIN_COLOUR: Readonly<Record<SkyPhase, number>> = { day: 0xe4ecf2, dawn: 0xc8c4d4, dusk: 0xc0b0bc, night: 0x8c9cc0 };

/** The lean of the rain in `wind` blowing its `way` in steps of 1/32. */
export const rainLean = (wind: Wind, way: WindWay): number => way * Math.round(LEAN[wind]! * 32) / 32;

/** One tile of `sheet`: RGBA, clear but for its streaks, each thinner at its tail; what runs out of one side comes in at the other. */
export function rainTile(sheet: RainSheet, wind: Wind, way: WindWay, phase: SkyPhase, seed = 0): { width: number; height: number; rgba: Uint8Array } {
  const rgba = new Uint8Array(RAIN_TILE * RAIN_TILE * 4), colour = RAIN_COLOUR[phase], lean = rainLean(wind, way), wrap = (n: number) => ((n % RAIN_TILE) + RAIN_TILE) % RAIN_TILE;
  for (let k = 0; k < sheet.count[wind]!; k++) {
    const x = hash2(k, seed, 1201) * RAIN_TILE, y = Math.floor(hash2(k, seed, 1202) * RAIN_TILE);
    const long = Math.round(sheet.long * (0.7 + 0.6 * hash2(k, seed, 1203))), solid = sheet.solid * (0.55 + 0.45 * hash2(k, seed, 1204));
    for (let i = 0; i < long; i++) {
      const at = (wrap(y + i) * RAIN_TILE + wrap(Math.round(x + lean * i))) * 4;
      rgba[at] = colour >> 16;
      rgba[at + 1] = (colour >> 8) & 0xff;
      rgba[at + 2] = colour & 0xff;
      rgba[at + 3] = Math.max(rgba[at + 3]!, Math.round(255 * solid * (0.35 + 0.65 * (i + 1) / long)));
    }
  }
  return { width: RAIN_TILE, height: RAIN_TILE, rgba };
}

/** How far a sheet has slid at `t` ms, in whole fine pixels: along its streaks, so that each flies as an arrow does. */
export function rainSlide(sheet: RainSheet, wind: Wind, way: WindWay, t: number): { x: number; y: number } {
  const down = (sheet.fall * (1 + 0.15 * wind) * t) / 1000;
  return { x: Math.round(rainLean(wind, way) * down), y: Math.round(down) };
}

/** How long a drop's burst shows, in ms, and how many show at once in each wind. */
const BURST_MS = 150;
export const BURSTS: readonly number[] = [22, 28, 38, 48];

/** The drops that land at `t` ms in `ground` (fine pixels): a dot each, gone at once, never twice in the same place running. */
export function burstsAt(t: number, ground: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, wind: Wind, phase: SkyPhase, seed = 0): Mote[] {
  return Array.from({ length: BURSTS[wind]! }, (_, k) => {
    const u = t / BURST_MS + hash2(k, seed, 1211), lap = Math.floor(u), age = u - lap;
    // nearer the viewer the ground is wider, so more of them land low in the picture
    return { x: ground.x + Math.floor(hash2(k, lap + seed, 1212) * ground.w), y: ground.y + Math.floor(Math.sqrt(hash2(k, lap + seed, 1213)) * (ground.h - 1)) - (age > 0.5 ? ART_DETAIL / 2 : 0), glow: 1 - 0.7 * age, colour: RAIN_COLOUR[phase], size: 0 };
  });
}

const channels = (rgb: number): [number, number, number] => [(rgb >> 16) & 0xff, (rgb >> 8) & 0xff, rgb & 0xff];

/** A picture's `palette` under a wet sky: the blues turn to lead, the land dulls and darkens a little, an evening's fire behind the clouds goes out. With `glows`,
 * for the layers a fire or a lamp is on, whatever is warm and bright keeps its colour, brighter for it. */
export function wetPalette(palette: readonly number[], glows = false): readonly number[] {
  return palette.map((rgb) => {
    const [r, g, b] = channels(rgb), top = Math.max(r, g, b), low = Math.min(r, g, b);
    const light = 0.3 * r + 0.59 * g + 0.11 * b, strong = top === 0 ? 0 : (top - low) / top;
    // warm, bright and strong in colour: a flame or a lamp on its own layer, else the sky and the sea of a dawn or a dusk
    const warm = r === top && r > 150 && r - b > 60;
    if (warm && glows) return rgb;
    const dull = b === top ? 0.35 + 0.35 * strong : warm ? 0.68 : 0.3, dark = warm ? 0.7 : b === top ? 0.86 : 0.88;
    const lead = [light * 0.97, light, light * 1.05];
    const out = [r, g, b].map((c, i) => Math.min(255, Math.round((c * (1 - dull) + lead[i]! * dull) * dark)));
    return (out[0]! << 16) | (out[1]! << 8) | out[2]!;
  });
}

/** A painted place as `weather` shows it: `picture`, and `lit` for the layers something burns on. */
export function inWeather<P extends { readonly palette: readonly number[] }>(dry: P, weather: Weather): { readonly picture: P; readonly lit: P } {
  if (weather !== 'rain') return { picture: dry, lit: dry };
  return { picture: { ...dry, palette: wetPalette(dry.palette) }, lit: { ...dry, palette: wetPalette(dry.palette, true) } };
}

/** A room's window in the rain (ft_1_14.AC10): `room`, its looks with the open air cut out of them, to lay over the rain; and `air`, that open air alone with
 * its place in the picture, to lay under it. `depth` is how far away the picture is at each pixel, `far` where it shows the open air. */
export function windowCut(looks: readonly Bitmap[], depth: { readonly pixels: Uint8Array }, far: number): { readonly room: readonly Bitmap[]; readonly air: { readonly x: number; readonly y: number; readonly bitmap: Bitmap } | null } {
  const { width, height, pixels } = looks[0]!, open = depth.pixels;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let i = 0; i < open.length; i++) {
    if (open[i] !== far) continue;
    const x = i % width, y = Math.floor(i / width);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < 0) return { room: looks, air: null };
  const bitmap = createBitmap(x1 - x0 + 1, y1 - y0 + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (open[y * width + x] === far) bitmap.pixels[(y - y0) * bitmap.width + x - x0] = pixels[y * width + x]!;
  const room = looks.map((look) => ({ ...look, pixels: look.pixels.map((colour, i) => (open[i] === far ? 0 : colour)) }));
  return { room, air: { x: x0, y: y0, bitmap } };
}
