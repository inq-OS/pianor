import { packFrames, packLiveWater, packOverlay, unpackFrames, unpackLiveWater, unpackOverlay, type PackedFrames, type PackedLiveWater, type PackedOverlay } from '../pack.ts';
import type { KnollPicture } from './knollPicture.ts';
import type { SmokeTones } from '../paint/smoke.ts';

/** The painted knoll as it travels from the build to the game (`virtual:keri-pictures`), like the room (`roomPack.ts`). */
export interface PackedKnoll extends PackedFrames {
  fore: PackedOverlay;
  clouds: PackedOverlay[];
  embers: PackedOverlay;
  smoke: SmokeTones;
  feast: { rack: PackedOverlay; ground: PackedOverlay; front: PackedOverlay; ember: readonly number[] };
  water: PackedLiveWater;
  gull: number;
}

export function packKnoll(picture: KnollPicture): PackedKnoll {
  return {
    ...packFrames(picture.palette, picture.frames),
    fore: packOverlay(picture.fore),
    clouds: picture.clouds.map((c) => packOverlay({ x: c.x, y: c.y, frames: [c.bitmap] })),
    embers: packOverlay(picture.embers),
    smoke: picture.smoke,
    feast: { rack: packOverlay(picture.feast.rack), ground: packOverlay(picture.feast.ground), front: packOverlay(picture.feast.front), ember: picture.feast.ember },
    water: packLiveWater(picture.water),
    gull: picture.gull,
  };
}

export function unpackKnoll(packed: PackedKnoll): KnollPicture {
  return {
    ...unpackFrames(packed),
    fore: unpackOverlay(packed.fore),
    clouds: packed.clouds.map((c) => {
      const { x, y, frames } = unpackOverlay(c);
      return { x, y, bitmap: frames[0]! };
    }),
    embers: unpackOverlay(packed.embers),
    smoke: packed.smoke,
    feast: { rack: unpackOverlay(packed.feast.rack), ground: unpackOverlay(packed.feast.ground), front: unpackOverlay(packed.feast.front), ember: packed.feast.ember },
    water: unpackLiveWater(packed.water),
    gull: packed.gull,
  };
}
