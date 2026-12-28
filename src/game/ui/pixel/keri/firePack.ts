import type { FirePlaces } from './fireLight.ts';

/** The places a fire lights (`fireLight.ts`) as they travel from the build to the game: each list as its bytes in base64. */
export type PackedPlaces = Record<keyof FirePlaces, string>;

type Numbers = Uint8Array | Int8Array | Int16Array | Uint16Array | Uint32Array;
export function toText(list: Numbers): string {
  const bytes = new Uint8Array(list.buffer, list.byteOffset, list.byteLength);
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
export const toBytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

export const packPlaces = (p: FirePlaces): PackedPlaces => ({ at: toText(p.at), own: toText(p.own), dim: toText(p.dim), px: toText(p.px), py: toText(p.py), pz: toText(p.pz), nx: toText(p.nx), ny: toText(p.ny), nz: toText(p.nz) });
export function unpackPlaces(p: PackedPlaces): FirePlaces {
  const bytes = (text: string) => new Uint8Array(toBytes(text)), short = (text: string) => new Int16Array(toBytes(text)), way = (text: string) => new Int8Array(toBytes(text));
  return { at: new Uint32Array(toBytes(p.at)), own: bytes(p.own), dim: bytes(p.dim), px: short(p.px), py: short(p.py), pz: short(p.pz), nx: way(p.nx), ny: way(p.ny), nz: way(p.nz) };
}
