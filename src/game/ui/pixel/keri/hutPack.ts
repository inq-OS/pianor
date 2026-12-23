import { packFrames, packLiveWater, packOverlay, unpackFrames, unpackLiveWater, unpackOverlay, type PackedFrames, type PackedLiveWater, type PackedOverlay } from '../pack.ts';
import type { FirePlaces } from './fireLight.ts';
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
  /** Each list of the places the fire lights as its bytes in base64. */
  places: Record<keyof FirePlaces, string>;
  glints: { at: string; own: string };
}

type Numbers = Uint8Array | Int8Array | Int16Array | Uint32Array;
function toText(list: Numbers): string {
  const bytes = new Uint8Array(list.buffer, list.byteOffset, list.byteLength);
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
const toBytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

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
  const { places: p, water } = picture.fire;
  return {
    ...packHut(picture),
    places: { at: toText(p.at), own: toText(p.own), dim: toText(p.dim), px: toText(p.px), py: toText(p.py), pz: toText(p.pz), nx: toText(p.nx), ny: toText(p.ny), nz: toText(p.nz) },
    glints: { at: toText(water.at), own: toText(water.own) },
  };
}

export function unpackHutOutside(packed: PackedHutOutside): HutPicture {
  const p = packed.places, bytes = (text: string) => new Uint8Array(toBytes(text)), short = (text: string) => new Int16Array(toBytes(text)), way = (text: string) => new Int8Array(toBytes(text));
  return {
    ...unpackHut(packed),
    fire: {
      places: { at: new Uint32Array(toBytes(p.at)), own: bytes(p.own), dim: bytes(p.dim), px: short(p.px), py: short(p.py), pz: short(p.pz), nx: way(p.nx), ny: way(p.ny), nz: way(p.nz) },
      water: { at: new Uint32Array(toBytes(packed.glints.at)), own: bytes(packed.glints.own) },
    },
  };
}
