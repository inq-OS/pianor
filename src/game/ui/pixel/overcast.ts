import type { Wind } from '../../../core/sky/wind.ts';
import type { Bitmap } from './bitmap.ts';
import { hash2 } from './paint/noise.ts';
import { DRIFT } from './windMotion.ts';

/**
 * The closed sky of a day of rain (ft_1_14.AC10): decks of cloud one before the other, small and pale far off over the horizon and big and
 * dark overhead, each with a scalloped underside in flat tones; low over the sea a strip of the picture's own sky stays open. Every deck is a
 * tile that repeats without a seam and drifts at its own pace, the nearest the fastest. Pure: `PixelScene.overcast` only lays them.
 */

/** A deck's tile is this wide (fine pixels): wider than a picture, so that no part of it is seen twice at once. */
export const DECK_WIDTH = 1024;

/** A deck: the rows of the sky it covers (`y` down to `y + h`, shares of the sky's height), how deep its bellies hang, how many of them a tile has, and how fast it goes beside the wind's farthest clouds. */
export interface Deck { readonly y: number; readonly h: number; readonly belly: number; readonly count: number; readonly pace: number }
/** Back to front. AX-3 provisional: every number. */
export const DECKS: readonly Deck[] = [
  { y: 0.44, h: 0.38, belly: 0.05, count: 22, pace: 0.8 },
  { y: 0.18, h: 0.48, belly: 0.09, count: 14, pace: 1.2 },
  { y: 0, h: 0.44, belly: 0.13, count: 9, pace: 1.8 },
  { y: 0, h: 0.24, belly: 0.11, count: 6, pace: 2.6 },
];

const lightOf = (rgb: number): number => 0.3 * (rgb >> 16) + 0.59 * ((rgb >> 8) & 0xff) + 0.11 * (rgb & 0xff);

/** A picture's cloud colours from dark to light, as its painted `clouds` have them. */
export function cloudTones(clouds: readonly { readonly bitmap: Bitmap }[], palette: readonly number[]): number[] {
  const used = new Set<number>();
  for (const { bitmap } of clouds) for (const place of bitmap.pixels) if (place !== 0) used.add(palette[place]!);
  return [...used].sort((a, b) => lightOf(a) - lightOf(b));
}

/** `palette` with the tones of `clouds` drawn toward one grey of their own, so that a sunset's clouds hang in the rain's sky and not before it. */
export function rainClouds(clouds: readonly { readonly bitmap: Bitmap }[], palette: readonly number[]): readonly number[] {
  const places = new Set(clouds.flatMap(({ bitmap }) => [...new Set(bitmap.pixels)])), tones = cloudTones(clouds, palette), n = tones.length || 1;
  places.delete(0);
  const mean = [16, 8, 0].map((at) => tones.reduce((sum, c) => sum + ((c >> at) & 0xff), 0) / n), light = tones.reduce((sum, c) => sum + lightOf(c), 0) / n;
  return palette.map((c, i) => {
    if (!places.has(i)) return c;
    const grey = mean.reduce((rgb, m) => (rgb << 8) | Math.min(255, Math.round((m * lightOf(c)) / (light || 1))), 0);
    return mix(c, grey, 0.75);
  });
}

/** The bellies of a deck: where along the tile each begins, how wide it is and how deep it hangs (0 to 1). */
function bellies(count: number, seed: number): { from: number; wide: number; deep: number }[] {
  // a few wide ones among small ones, never a row of like scallops; the wide hang the deepest
  const wides = Array.from({ length: count }, (_, i) => 0.3 + 2.2 * hash2(i, seed, 1401) ** 2.2), most = Math.max(...wides), sum = wides.reduce((a, b) => a + b, 0);
  let from = 0;
  return wides.map((share, i) => {
    const wide = (share / sum) * DECK_WIDTH, belly = { from, wide, deep: 0.3 + 0.45 * Math.sqrt(share / most) + 0.25 * hash2(i, seed, 1402) };
    from += wide;
    return belly;
  });
}

/** How many flat tones the decks are laid in, evenly from a picture's darkest cloud colour to its lightest. */
const STEPS = 9;
const mix = (a: number, b: number, u: number): number => [16, 8, 0].reduce((rgb, at) => rgb | (Math.round(((a >> at) & 0xff) * (1 - u) + ((b >> at) & 0xff) * u) << at), 0);

/** The decks of the last sky laid: a scene is drawn again often, and its sky stays. */
let laid: { readonly key: string; readonly tiles: readonly ReturnType<typeof deckTile>[] } | null = null;
/** All the decks' tiles, back to front, painted once for a sky. */
export function deckTiles(sky: number, tones: readonly number[], seed: number): readonly ReturnType<typeof deckTile>[] {
  const key = [sky, seed, ...tones].join();
  if (laid?.key !== key) laid = { key, tiles: DECKS.map((_, k) => deckTile(k, sky, tones, seed)) };
  return laid.tiles;
}

/** Deck `k` of a sky `sky` fine pixels high, as an RGBA tile: clear in its first row (a tile's rows wrap, and would show under it) and under its scalloped edge. `tones` are the picture's own cloud colours, dark to light. */
export function deckTile(k: number, sky: number, tones: readonly number[], seed = 0): { width: number; height: number; rgba: Uint8Array } {
  const deck = DECKS[k]!, height = Math.max(4, Math.round(deck.h * sky)) + 1, deep = Math.max(3, deck.belly * sky), rgba = new Uint8Array(DECK_WIDTH * height * 4);
  const ramp = Array.from({ length: STEPS }, (_, i) => mix(tones[0]!, tones.at(-1)!, i / (STEPS - 1)));
  // the farther the deck, the paler: the air lies before it
  const body = 3 + (DECKS.length - 1 - k);
  const big = bellies(deck.count, seed + k * 17), small = bellies(deck.count * 3, seed + k * 17 + 5), torn = bellies(deck.count * 2, seed + k * 17 + 9);
  const hang = (list: ReturnType<typeof bellies>, x: number): number => {
    const b = list.find(({ from, wide }) => x < from + wide) ?? list.at(-1)!, at = ((x - b.from) / b.wide) * 2 - 1;
    return Math.sqrt(Math.max(0, 1 - at * at)) * b.deep;
  };
  const low = height - deep * 1.4;
  for (let x = 0; x < DECK_WIDTH; x++) {
    // the deck sags and rises along its length, in whole waves of the tile
    const wave = (n: number): number => Math.sin(((x / DECK_WIDTH) * n + hash2(k, n, 1403)) * Math.PI * 2), base = low - deep * (0.3 + 0.2 * wave(2) + 0.1 * wave(5));
    const a = hang(big, x + 0.5), b = hang(small, x + 0.5), c = hang(torn, x + 0.5);
    // each belly is lit from its rim: one shade within the next, thickest at its deepest, as a brush lays them
    const edge = base + deep * (a + 0.4 * b), shade = base + deep * (0.42 * a - 0.12 + 0.1 * b), dark = base + deep * (0.8 * a - 0.1 + 0.12 * c), rim = edge - 1.6;
    // a paler band where the deck's back rises into the light, high over its bellies
    const back = base - deep * (0.55 + 0.7 * c);
    for (let y = 1; y < Math.min(height, edge); y++) {
      const step = y > rim ? body : y > dark ? body - 2 : y > shade ? body - 1 : y < back ? body + 1 : body, rgb = ramp[Math.max(0, Math.min(STEPS - 1, step))]!, o = (y * DECK_WIDTH + x) * 4;
      rgba[o] = rgb >> 16; rgba[o + 1] = (rgb >> 8) & 0xff; rgba[o + 2] = rgb & 0xff; rgba[o + 3] = 255;
    }
  }
  return { width: DECK_WIDTH, height, rgba };
}

/** How far deck `k` has drifted at `t` ms in `wind`, in fine pixels. */
export const deckSlide = (k: number, wind: Wind, t: number): number => (t / 1000) * DRIFT[wind]! * DECKS[k]!.pace;
