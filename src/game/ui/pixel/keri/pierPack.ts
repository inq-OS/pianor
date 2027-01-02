import type { Bitmap } from '../bitmap.ts';
import { packFrames, packOverlay, packPixels, unpackBitmap, unpackFrames, unpackOverlay, type Overlay, type PackedFrames, type PackedOverlay } from '../pack.ts';
import { packPlaces, toBytes, toText, unpackPlaces, type PackedPlaces } from './firePack.ts';
import type { FireOver, PierFire } from './pierFire.ts';
import type { PierLookUp } from './pierArrival.ts';
import type { PierPicture } from './pierPicture.ts';

/** The pier's pictures as they travel from the build to the game (`virtual:keri-pictures`). */

/** What the game shows of any of them; the look up, the walk and the look down have no clouds of their own that drift. */
export interface PierView {
  palette: readonly number[];
  frames: readonly Bitmap[];
  clouds: readonly { x: number; y: number; bitmap: Bitmap }[];
  fore: Overlay;
  gull?: number;
}
const NOTHING: Overlay = { x: 0, y: 0, frames: [] };

/** From the sea: the sky bare, the clouds, what stands before them, and what the fire lights. */
export interface PackedPier extends PackedFrames {
  fore: PackedOverlay;
  clouds: PackedOverlay[];
  gull: number;
  fire: { stone: PackedPlaces; sea: PackedPlaces; at: string; own: string; cell: string; w: number };
}
export interface PierFromSea extends PierView { fire: PierFire }
export function packPier({ palette, frames, fore, clouds, gull, fire: { stone, sea, water, w } }: PierPicture): PackedPier {
  return {
    ...packFrames(palette, frames), fore: packOverlay(fore), clouds: clouds.map((c) => packOverlay({ x: c.x, y: c.y, frames: [c.bitmap] })), gull,
    fire: { stone: packPlaces(stone), sea: packPlaces(sea), at: toText(water.at), own: toText(water.own), cell: toText(water.cell), w },
  };
}
export function unpackPier(packed: PackedPier): PierFromSea {
  const { stone, sea, at, own, cell, w } = packed.fire;
  return {
    ...unpackFrames(packed), fore: unpackOverlay(packed.fore), gull: packed.gull,
    clouds: packed.clouds.map((c) => { const { x, y, frames } = unpackOverlay(c); return { x, y, bitmap: frames[0]! }; }),
    fire: { stone: unpackPlaces(stone), sea: unpackPlaces(sea), water: { at: new Uint32Array(toBytes(at)), own: new Uint8Array(toBytes(own)), cell: new Uint16Array(toBytes(cell)) }, w },
  };
}

/** The look up her, with where its fire stands. */
export interface PackedLookUp extends PackedFrames { gull: number; fire: (Omit<FireOver, 'before'> & { before: string }) | null }
export interface PierUp extends PierView { fire: FireOver | null }
export function packLookUp({ width, height, pixels, palette, gull, fire }: PierLookUp): PackedLookUp {
  return { ...packFrames(palette, [{ width, height, pixels }]), gull, fire: fire && { ...fire, before: packPixels(fire.before) } };
}
export function unpackLookUp(packed: PackedLookUp): PierUp {
  const { fire, gull } = packed;
  return { ...unpackFrames(packed), clouds: [], fore: NOTHING, gull, fire: fire && { ...fire, before: unpackBitmap(fire.before, fire.box.w, fire.box.h).pixels } };
}

/** The look down from the rocks, with the water's colours from the deep's black to foam, for the breath that comes up in it. */
export interface PackedDown extends PackedFrames { tones: readonly number[] }
export interface PierDown extends PierView { tones: readonly number[] }
export const packDown = (bitmap: Bitmap, palette: readonly number[], tones: readonly number[]): PackedDown => ({ ...packFrames(palette, [bitmap]), tones });
export const unpackDown = (packed: PackedDown): PierDown => ({ ...unpackFrames(packed), clouds: [], fore: NOTHING, tones: packed.tones });

/**
 * A leg of the walk round the platform (`PIER_LEGS`): the pictures of its turns, the same at every hour of the sky, for only
 * their colours change, and what the fire lights of each. There are many, so they travel deflated, which the browser undoes by itself, and in legs, so that the first is soon there.
 */
export interface PackedLeg { w: number; h: number; turns: readonly string[]; warm: readonly string[] }
/** A picture of the walk, and the places of it that change colour while the fire burns. */
export interface LegTurn extends Bitmap { readonly warm: { readonly at: Uint32Array; readonly colours: Uint8Array } }
export type Leg = readonly LegTurn[];
const inflated = async (text: string): Promise<Uint8Array> => new Uint8Array(await new Response(new Blob([toBytes(text)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
export async function unpackLeg({ w, h, turns, warm }: PackedLeg): Promise<Leg> {
  return Promise.all(turns.map(async (text, n) => {
    const pixels = await inflated(text), lit = await inflated(warm[n]!), at: number[] = [];
    lit.forEach((c, i) => { if (c) at.push(i); });
    return { width: w, height: h, pixels, warm: { at: Uint32Array.from(at), colours: Uint8Array.from(at, (i) => lit[i]!) } };
  }));
}
/** A turn of the walk as it is seen: with the fire's light on it while the fire `burns`. */
export function turnSeen({ width, height, pixels, warm }: LegTurn, burns: boolean): Bitmap {
  if (!burns) return { width, height, pixels };
  const lit = pixels.slice();
  warm.at.forEach((i, k) => { lit[i] = warm.colours[k]!; });
  return { width, height, pixels: lit };
}
