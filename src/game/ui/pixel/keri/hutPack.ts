import { packFrames, packLiveWater, packOverlay, unpackFrames, unpackLiveWater, unpackOverlay, type PackedFrames, type PackedLiveWater, type PackedOverlay } from '../pack.ts';
import { packPlaces, toBytes, toText, unpackPlaces, type PackedPlaces } from './firePack.ts';
import type { HutLayers } from './hutLayers.ts';
import type { HutPicture } from './hutPicture.ts';

/** The painted docks hut as it travels from the build to the game (`virtual:keri-pictures`), like the docks (`docksPack.ts`): from inside, and from the sea with what its fire lights. */
export interface PackedHut extends PackedFrames {
  fore: PackedOverlay;
  clouds: PackedOverlay[];
  water: PackedLiveWater;
  gull: number;
}
export interface PackedHutOutside extends PackedHut {
  places: PackedPlaces;
  glints: { at: string; own: string };
}

export function packHut(picture: HutLayers): PackedHut {
  return {
    ...packFrames(picture.palette, picture.frames),
    fore: packOverlay(picture.fore),
    clouds: picture.clouds.map((c) => packOverlay({ x: c.x, y: c.y, frames: [c.bitmap] })),
    water: packLiveWater(picture.water),
    gull: picture.gull,
  };
}

export function unpackHut(packed: PackedHut): HutLayers {
  return {
    ...unpackFrames(packed),
    fore: unpackOverlay(packed.fore),
    clouds: packed.clouds.map((c) => {
      const { x, y, frames } = unpackOverlay(c);
      return { x, y, bitmap: frames[0]! };
    }),
    water: unpackLiveWater(packed.water),
    gull: packed.gull,
  };
}

export function packHutOutside(picture: HutPicture): PackedHutOutside {
  const { places, water } = picture.fire;
  return { ...packHut(picture), places: packPlaces(places), glints: { at: toText(water.at), own: toText(water.own) } };
}

export function unpackHutOutside(packed: PackedHutOutside): HutPicture {
  return { ...unpackHut(packed), fire: { places: unpackPlaces(packed.places), water: { at: new Uint32Array(toBytes(packed.glints.at)), own: new Uint8Array(toBytes(packed.glints.own)) } } };
}
