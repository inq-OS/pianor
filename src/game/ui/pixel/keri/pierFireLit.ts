import { mul, seen, type Stage, type V3, type View } from '../paint/stage.ts';
import { litPlaces, type LitPlace } from './fireLight.ts';
import { COUNTED, GRAIN, type PierFire } from './pierFire.ts';
import { CUP } from './pierHold.ts';
import { F } from './pierInks.ts';
import { fromHer } from './pierSculpt.ts';

/** What the fire in the great pan can light in the pier's picture, found as the picture is painted; `pierFire.ts` lights it as the game runs. */

/** The sea's light is worked out once for each cell of it, this many pixels wide. */
const CELL = 4;

/** How a place in metres lies from the middle of the pan's rim (`pierHold.ts`), as the light counts it: right, down, toward the viewer; and the same for a way. */
export function fromPan(view: View): { place: (p: V3) => V3; way: (n: V3) => V3 } {
  const pan = fromHer([CUP.at[0], CUP.rim, CUP.at[2]]), far = seen(view, pan)[2], flat = Math.hypot(view.ahead[0], view.ahead[2]), ahead = [view.ahead[0] / flat, view.ahead[2] / flat] as const;
  const right = seen(view, [pan[0] + ahead[1], pan[1], pan[2] - ahead[0]])[0] > seen(view, pan)[0] ? 1 : -1, k = view.k / far / GRAIN;
  const way = ([x, y, z]: V3): V3 => [right * (x * ahead[1] - z * ahead[0]), -y, -(x * ahead[0] + z * ahead[1])];
  return { way, place: (p) => mul(way([p[0] - pan[0], p[1] - pan[1], p[2] - pan[2]]), k) };
}

/** Finds what the fire can light in the painted picture. `open` tells the places that belong to neither her nor the dark skerries, `water` where the sea lies. */
export function pierFire(pic: Uint8Array, w: number, stage: Stage, water: readonly (V3 | undefined)[], open: (i: number) => boolean): PierFire {
  const { place, way } = fromPan(stage.view), own = new Map<number, number>(), waves = new Map(F.sea.map((c, k) => [c, k / (F.sea.length - 1)]));
  for (const run of [F.crag, F.tan, F.boards, F.shingle, F.bush, F.iron, F.lime]) run.forEach((c, k) => own.set(c, k / (run.length - 1)));
  const stone = new Map<number, LitPlace>(), cells = new Map<number, LitPlace>(), at: number[] = [], tones: number[] = [], of: number[] = [];
  const three = (a: Float32Array, i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!], wide = Math.ceil(w / CELL);
  for (let i = 0; i < pic.length; i++) {
    if (!open(i)) continue;
    const g = water[i], wave = waves.get(pic[i]!), tone = own.get(pic[i]!), x = i % w, y = (i - x) / w;
    if (g && wave !== undefined) {
      const cell = Math.floor(y / 2) * wide + Math.floor(x / CELL);
      if (!cells.has(cell)) cells.set(cell, { from: place(g), faces: [0, -1, 0], dim: 0, own: 1 });
      at.push(i); tones.push(wave * 255); of.push(cell);
    } else if (tone !== undefined && (g || stage.made[i])) stone.set(i, { from: place(g ? [g[0], 0.4, g[2]] : three(stage.at, i)), faces: g ? [0, -0.6, 0.8] : way(three(stage.n, i)), dim: 0, own: tone });
  }
  const sea = litPlaces(cells, COUNTED), index = new Map(Array.from(sea.at, (cell, k) => [cell, k])), lit = at.map((_, k) => k).filter((k) => index.has(of[k]!));
  return { stone: litPlaces(stone, COUNTED), sea, water: { at: Uint32Array.from(lit, (k) => at[k]!), own: Uint8Array.from(lit, (k) => tones[k]!), cell: Uint16Array.from(lit, (k) => index.get(of[k]!)!) }, w };
}

