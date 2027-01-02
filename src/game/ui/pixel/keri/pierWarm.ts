import { fireGrid, FIREPAN_LOOK, windFireAt } from './windFire.ts';
import type { Stage, V3 } from '../paint/stage.ts';
import { noise2 } from '../paint/noise.ts';
import { lampsOf, LEAST, lightAt, type Lamp, type LitPlaces } from './fireLight.ts';
import { COUNTED, GRAIN, PAN, PIER_WIND } from './pierFire.ts';
import { fromPan } from './pierFireLit.ts';
import { F } from './pierInks.ts';
import { pierView } from './pierShape.ts';

/**
 * What the fire in the great pan lights on the walk round the platform, for the hours it burns: the same light as in the view
 * from the sea (`pierFireLit.ts`), so the stairs that glow there glow here. It lies as a second picture over the one of each turn, whose
 * own colours change with the hour alone. The fire swings, and its light here is that of its middle: the walk stands still.
 */

/** How much stronger it burns than counted, and the light from which a stone takes it. */
const E = F.ember, GAIN = 1.9, EDGE = 0.14;
/** The fire's lamps over some moments of its swing, each as strong as its share. */
const MOMENTS = [0, 1300, 2900, 4300, 6100];
let fire: readonly Lamp[] | undefined;
const lamps = (): readonly Lamp[] => (fire ??= MOMENTS.flatMap((t) => { const grid = fireGrid(PAN.half * 0.88); return lampsOf(windFireAt(t, grid, FIREPAN_LOOK, PIER_WIND, 3).tones, grid).map((l) => ({ x: l.x / GRAIN, y: l.y / GRAIN, power: l.power / MOMENTS.length })); }));

const whole = (k: number): number => Math.max(-32000, Math.min(32000, k));

/** The colours the fire gives a painted turn: 0 where it does not reach. */
export function warmed(pic: Uint8Array, stage: Stage, sea: readonly (V3 | undefined)[]): Uint8Array {
  const { place, way } = fromPan(pierView()), out = new Uint8Array(pic.length), own = new Map<number, number>(), waves = new Map(F.sea.map((c, k) => [c, k / (F.sea.length - 1)]));
  for (const run of [F.crag, F.tan, F.boards, F.shingle, F.bush, F.iron, F.lime, F.cask, F.rust]) run.forEach((c, k) => own.set(c, k / (run.length - 1)));
  const one: LitPlaces = { px: new Int16Array(1), py: new Int16Array(1), pz: new Int16Array(1), nx: new Int8Array(1), ny: new Int8Array(1), nz: new Int8Array(1), dim: new Uint8Array(1) };
  const light = (at: V3, faces: V3): number => {
    [one.px[0], one.py[0], one.pz[0]] = [whole(at[0]), whole(at[1]), whole(at[2])];
    [one.nx[0], one.ny[0], one.nz[0]] = [faces[0] * 127, faces[1] * 127, faces[2] * 127];
    return lightAt(one, 0, lamps(), COUNTED) * GAIN;
  };
  for (let i = 0; i < pic.length; i++) {
    const g = sea[i], wave = waves.get(pic[i]!), tone = own.get(pic[i]!);
    if (g && wave !== undefined) {
      const v = light(place(g), [0, -1, 0]) * (0.35 + 0.6 * wave), far = Math.hypot(g[0] - stage.view.eye[0], g[2] - stage.view.eye[2]), size = 0.17 * 2 ** Math.floor(Math.log2(Math.max(1.6, far)) - 2);
      const stroke = noise2(g[0] / size, g[2] / size, 91);
      if (v > LEAST * 0.6 && stroke > 0.95 - 0.8 * Math.min(0.62, v)) out[i] = E[Math.max(2, Math.min(9, Math.round(1.5 + v * 10)))]!;
    } else if (tone !== undefined && tone >= 0.2 && stage.made[i]) {
      // a plane that faces the fire takes it whole, with an edge; its own light and dark go on under it in the fire's colours
      const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], v = light(place(p), way([stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!])) + 0.05 * (noise2((p[0] + p[2]) * 1.6, p[1] * 3, 96) - 0.5);
      if (v > EDGE) out[i] = E[Math.max(1, Math.min(9, Math.round(1.6 + 5 * (v - EDGE) + 7.5 * (tone - 0.4))))]!;
    }
  }
  return out;
}
