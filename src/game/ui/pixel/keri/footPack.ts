import { packFrames, packOverlay, unpackFrames, unpackOverlay, type PackedFrames, type PackedOverlay } from '../pack.ts';
import type { FootPicture } from './footPicture.ts';

/** One side of the lighthouse's foot as it travels from the build to the game (`virtual:keri-pictures`), like the docks' hut (`hutPack.ts`). */
export interface PackedFoot extends PackedFrames {
  fore: PackedOverlay;
  clouds: PackedOverlay[];
  gull: number;
  flowers: { bunches: PackedOverlay[]; leaves: PackedOverlay };
}

export function packFoot({ palette, frames, fore, clouds, gull, flowers }: FootPicture): PackedFoot {
  return {
    ...packFrames(palette, frames),
    fore: packOverlay(fore),
    clouds: clouds.map((c) => packOverlay({ x: c.x, y: c.y, frames: [c.bitmap] })),
    gull,
    flowers: { bunches: flowers.bunches.map(packOverlay), leaves: packOverlay(flowers.leaves) },
  };
}

export function unpackFoot(packed: PackedFoot): FootPicture {
  return {
    ...unpackFrames(packed),
    fore: unpackOverlay(packed.fore),
    clouds: packed.clouds.map((c) => {
      const { x, y, frames } = unpackOverlay(c);
      return { x, y, bitmap: frames[0]! };
    }),
    gull: packed.gull,
    flowers: { bunches: packed.flowers.bunches.map(unpackOverlay), leaves: unpackOverlay(packed.flowers.leaves) },
  };
}
