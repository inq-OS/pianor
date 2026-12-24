import { packFrames, packPixels, unpackBitmap, unpackFrames, type Overlay, type PackedFrames } from '../pack.ts';
import type { Bitmap } from '../bitmap.ts';
import type { DeepStill } from './deepLife.ts';

/** The view down into the water beside the statue as it travels from the build to the game (`virtual:keri-pictures`): the still picture, and what hides the things that move in it (`deepLife.ts`). */
export interface PackedDeep extends PackedFrames {
  near: string;
  pool: DeepStill['pool'];
}
/** What the game shows: there is no sky down here, so no clouds and nothing that stands before them. */
export interface DeepView {
  palette: readonly number[];
  frames: readonly Bitmap[];
  clouds: readonly [];
  fore: Overlay;
  still: DeepStill;
}

export function packDeep(still: DeepStill, palette: readonly number[], size: { w: number; h: number }): PackedDeep {
  return { ...packFrames(palette, [{ width: size.w, height: size.h, pixels: still.pixels }]), near: packPixels(still.near), pool: still.pool };
}

export function unpackDeep(packed: PackedDeep): DeepView {
  const { palette, frames } = unpackFrames(packed), near = unpackBitmap(packed.near, packed.w, packed.h).pixels;
  return { palette, frames, clouds: [], fore: { x: 0, y: 0, frames: [] }, still: { pixels: frames[0]!.pixels, near, pool: packed.pool } };
}
