import { packFrames, packLiveWater, packOverlay, unpackFrames, unpackLiveWater, unpackOverlay, type PackedFrames, type PackedLiveWater, type PackedOverlay } from '../pack.ts';
import type { Bitmap } from '../bitmap.ts';
import type { SmokeTones } from '../paint/smoke.ts';
import type { PlazaPicture } from './plazaPicture.ts';

/** The painted plaza as it travels from the build to the game (`virtual:keri-pictures`), like the knoll (`knollPack.ts`). */
export interface PackedPlaza extends PackedFrames {
  fore: PackedOverlay;
  clouds: PackedOverlay[];
  water: PackedLiveWater;
  gull: number;
  smoke: SmokeTones;
  flags: PackedOverlay[];
  ropes: PackedOverlay;
}

/** One painted thing with its corner in the picture. */
type Placed = { x: number; y: number; bitmap: Bitmap };
const packed = ({ x, y, bitmap }: Placed): PackedOverlay => packOverlay({ x, y, frames: [bitmap] });
const placed = (o: PackedOverlay): Placed => {
  const { x, y, frames } = unpackOverlay(o);
  return { x, y, bitmap: frames[0]! };
};

export function packPlaza(picture: PlazaPicture): PackedPlaza {
  return {
    ...packFrames(picture.palette, picture.frames),
    fore: packOverlay(picture.fore),
    clouds: picture.clouds.map(packed),
    water: packLiveWater(picture.water),
    gull: picture.gull,
    smoke: picture.smoke,
    flags: picture.flags.map(packed),
    ropes: packOverlay(picture.ropes),
  };
}

export function unpackPlaza(from: PackedPlaza): PlazaPicture {
  return {
    ...unpackFrames(from),
    fore: unpackOverlay(from.fore),
    clouds: from.clouds.map(placed),
    water: unpackLiveWater(from.water),
    gull: from.gull,
    smoke: from.smoke,
    flags: from.flags.map(placed),
    ropes: unpackOverlay(from.ropes),
  };
}
