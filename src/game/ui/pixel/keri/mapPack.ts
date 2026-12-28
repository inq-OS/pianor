import { packFrames, packOverlay, unpackFrames, unpackOverlay, type PackedFrames, type PackedOverlay } from '../pack.ts';
import type { MapFire } from './mapFire.ts';
import type { MapTopPicture } from './mapTopPicture.ts';

/** The painted map of Keri as it travels from the build to the game (`virtual:keri-pictures`), like the room (`roomPack.ts`). */
export interface PackedMap extends PackedFrames {
  clouds: PackedOverlay[];
  scroll: { sheet: PackedOverlay; shadow: PackedOverlay; palette: readonly number[] };
  fires: MapFire[];
}

export function packMap({ palette, frames, clouds, scroll, fires }: MapTopPicture): PackedMap {
  const { x, y, picture, shadow } = scroll;
  return {
    ...packFrames(palette, frames), fires,
    clouds: clouds.map((c) => packOverlay({ x: c.x, y: c.y, frames: [c.bitmap] })),
    scroll: { sheet: packOverlay({ x, y, frames: [picture] }), shadow: packOverlay({ x, y, frames: [shadow] }), palette: scroll.palette },
  };
}

export function unpackMap(packed: PackedMap): MapTopPicture {
  const { sheet, shadow, palette } = packed.scroll, one = (o: PackedOverlay) => unpackOverlay(o).frames[0]!;
  return {
    ...unpackFrames(packed), fires: packed.fires,
    clouds: packed.clouds.map((c) => ({ x: c.x, y: c.y, bitmap: one(c) })),
    scroll: { x: sheet.x, y: sheet.y, picture: one(sheet), shadow: one(shadow), palette },
  };
}
