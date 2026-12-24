import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { DOCKS_HUT_WAY } from '../../../../core/layout/docksHut.ts';
import { blit, type Bitmap } from '../bitmap.ts';
import { cropTogether, type Overlay } from '../pack.ts';
import { LiveRecorder, type LiveWater } from '../paint/live.ts';
import { hutPalette, SHARED } from './hutScene.ts';

/**
 * A picture of the docks hut in the parts the game lays over each other: the picture with its sky bare, the clouds that
 * drift over that sky, what stands before them, and the water's strokes that the game lights itself.
 */
export interface HutLayers {
  palette: readonly number[];
  frames: Bitmap[];
  clouds: Cloud[];
  fore: Overlay;
  water: LiveWater;
  gull: number;
}
/** A cloud and where it stands: its left edge and top in fine pixels. */
export interface Cloud { x: number; y: number; bitmap: Bitmap }

/** Records the water that moves while `pixels` are painted. */
export const hutRecorder = (w: number, h: number, pixels: Uint8Array, horizon: number): LiveRecorder => new LiveRecorder(w, h, () => pixels, horizon, DOCKS_HUT_WAY, SHARED.run.foam);

/** `out` is the finished picture, 0 wherever the sky is bare; `covered` tells where something was painted over the moving water; `through` is the row down to which somebody is seen through what stands before the sky. */
export function hutLayers(size: { w: number; h: number }, out: Uint8Array, sky: Uint8Array, clouds: Cloud[], live: LiveRecorder, covered: Uint8Array, phase: SkyPhase, through = 0): HutLayers {
  const { w, h } = size, reach = w * Math.max(through, ...clouds.map((c) => c.y + c.bitmap.height));
  const fore = out.map((c, i) => (i < reach ? c : 0)), picture: Bitmap = { width: w, height: h, pixels: out.map((c, i) => c || sky[i]!) };
  live.settle();
  return {
    palette: hutPalette(phase), frames: [picture], clouds, fore: cropTogether([{ width: w, height: h, pixels: fore }]),
    water: live.seal(picture, (i) => covered[i] === 1), gull: SHARED.fine.cloud[0]!,
  };
}

/** The picture as it stands with its clouds where they are painted, nothing moving. */
export function hutStill({ frames, clouds, fore }: HutLayers): Bitmap {
  const out: Bitmap = { ...frames[0]!, pixels: frames[0]!.pixels.slice() };
  for (const c of clouds) blit(out, c.bitmap, c.x, c.y);
  blit(out, fore.frames[0]!, fore.x, fore.y);
  return out;
}
