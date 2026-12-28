import { noise2 } from '../paint/noise.ts';
import { seen, type Stage, type V3 } from '../paint/stage.ts';
import { paintBowBoat } from './bowBoat.ts';
import { F, of } from './pierInks.ts';
import { BERTH, BOLLARDS, LOW } from './pierShape.ts';
import { DEG } from './plazaBuild.ts';

/**
 * What whoever comes by sea leaves at the platform: a rowing boat alongside, its rope over to a bollard, a coil of rope on the
 * stones. They lie where the picture from the sea has them (`pierPicture.ts`), here in metres, so that the walk round the platform
 * finds them from every side; whatever stands nearer hides them.
 */

export type Put = (x: number, y: number, colour: number) => void;
/** A boat: where its stem meets the water, the way from there to its stern, its length and its beam, and the foot of the bollard it is tied to. */
interface Boat { stem: readonly [number, number]; stern: readonly [number, number]; long: number; beam: number; post: V3 }
/** The boat alongside the platform, and whoever visits, at the berth in the harbour. */
const BOAT: Boat = { stem: [57.67, -91.68], stern: [-0.495, 0.869], long: 3.6, beam: 1.6, post: BOLLARDS[0]! }, VISITOR: Boat = { stem: [42.3, -89.9], stern: [-0.95, 0.31], long: 4.2, beam: 1.75, post: BERTH };
/** The middle of the coil on the platform, and its half width. */
const COIL = { at: [55.43, -95.88], r: 0.36 } as const;
/** Its loops, the lowest first: how far off the middle each lies, how wide it is, how much longer than wide, and which way its long side points. */
const TURNS = [[0.03, 0.02, 0.4, 1.15, 0.2], [-0.1, 0.06, 0.32, 1.3, 1.3], [0.12, -0.05, 0.27, 1.5, 2.5], [-0.03, -0.02, 0.24, 1.2, 0.7]] as const;

/** Paints only where nothing of the stage stands nearer than `far` metres. */
export const behind = (put: Put, { w, h, made, at, far: off }: Stage, far: number): Put => (x, y, c) => {
  const px = Math.round(x), py = Math.round(y), i = py * w + px;
  if (px >= 0 && py >= 0 && px < w && py < h && (!made[i] || at[i * 3 + 1]! < 0 || off[i]! > far)) put(px, py, c);
};
/** A bit of rope at a place in metres, `wide` thick: brown, dark below, with the pale slanting dashes of its lay on top, worn off here and there; `along` is how far along it lies. */
export function rope(put: Put, stage: Stage, p: V3, along: number, wide = 0.05, light = 1): void {
  const [x, y, far] = seen(stage.view, p), thick = Math.max(1, Math.round((wide * stage.view.k) / far)), lay = behind(put, stage, far - 0.12);
  if (far < 1) return;
  for (let d = 0; d <= thick; d++) {
    const twist = (((along + 0.3 * wide * d) / (1.5 * wide)) % 1 + 1) % 1, worn = noise2(along * 3.1, 5, 813);
    lay(x, y + d - thick / 2, of(F.tan, d === thick ? 0 : twist < 0.3 ? 0.14 : d < 0.45 * thick && twist < 0.78 && worn > 0.36 ? (worn > 0.62 ? 0.92 : 0.72) * light : 0.42 * light));
  }
}

function boat(put: Put, stage: Stage, horizon: number, { stem: [sx, sz], stern: [dx, dz], long, beam }: Boat): void {
  const { view, w } = stage, { eye, right, ahead, k } = view, lies = (x: number, z: number): readonly [number, number] => [(x - eye[0]) * right[0] + (z - eye[2]) * right[2], (x - eye[0]) * ahead[0] + (z - eye[2]) * ahead[2]];
  const [ax, az] = lies(sx, sz), [bx, bz] = lies(sx + dx * long, sz + dz * long), near = Math.min(az, bz);
  if (near < 2.5 || Math.min(Math.abs(ax / az), Math.abs(bx / bz)) > 0.8) return;
  const turn = (Math.atan2(bx - ax, bz - az) - Math.atan2(ax, az)) / DEG, lay = behind(put, stage, near), hull = new Map<number, number>();
  paintBowBoat((x, y, c) => { if (F.sea.includes(c)) return; lay(x, y, c); hull.set(Math.round(x), Math.max(hull.get(Math.round(x)) ?? 0, y)); }, { horizon, eye: eye[1], k, middle: w / 2 }, { x: w / 2 + (k * ax) / az, y: horizon + (k * eye[1]) / az, long, beam, turn }, { hull: F.boards, inside: F.boards, rail: F.shingle, sea: F.sea, rope: F.tan, ink: F.boards[0]! });
  // its dark lies on the swell under it
  for (const [x, y] of hull) for (let d = 1; d < 9; d++) if (noise2(x / 9 + d * 0.3, d / 1.5, 795) > 0.2 + d * 0.06) lay(x, y + d, of(F.sea, d < 4 ? 0 : 0.14));
}

/** The rope from a boat's stem over to its bollard, slack, and three turns of it round the neck. */
function tied(put: Put, stage: Stage, { stem: [sx, sz], post }: Boat): void {
  const neck: V3 = [post[0], post[1] + 0.42, post[2]], { ahead } = stage.view, off = Math.hypot(sx - neck[0], sz - neck[2]), from: V3 = [neck[0] + (0.2 * (sx - neck[0])) / off, neck[1], neck[2] + (0.2 * (sz - neck[2])) / off];
  for (let t = 0; t <= 1; t += 0.004) rope(put, stage, [sx + (from[0] - sx) * t, 0.62 + (from[1] - 0.62) * t - 0.07 * off * Math.sin(Math.PI * t), sz + (from[2] - sz) * t], t * off);
  for (let turn = 0; turn < 3; turn++) for (let q = 0; q < 360; q += 1.5) { const c = Math.cos(q * DEG), s = Math.sin(q * DEG); if (c * ahead[0] + s * ahead[2] < 0.15) rope(put, stage, [neck[0] + 0.24 * c, neck[1] - 0.06 * turn, neck[2] + 0.24 * s], q * DEG * 0.24 + turn * 0.03); }
}

/** Lays the boat, its rope and the coil over a picture of the walk whose stage this is, and the visitor's boat if one is there. */
export function moored(put: Put, stage: Stage, horizon: number, visitor = false): void {
  for (const one of visitor ? [BOAT, VISITOR] : [BOAT]) { boat(put, stage, horizon, one); tied(put, stage, one); }
  const [cx, cz] = COIL.at;
  // the coil, thrown down: loops of any width lying over each other, the stone to be seen between them, its end run out over the stones
  const towards = Math.atan2(stage.view.ahead[2], stage.view.ahead[0]) / DEG;
  for (let t = 0; t < 1; t += 0.008) rope(put, stage, [cx - COIL.r * 0.7 - 0.8 * t, LOW + 0.03, cz - COIL.r * 0.6 - 0.2 * Math.sin(6 * t)], t * 0.8);
  TURNS.forEach(([dx, dz, r, long, way], turn) => {
    for (let d = 0; d <= 180; d += 0.8) for (const g of [-1, 1]) {
      const q = (towards + g * d) * DEG, own = q - way, wide = r * (1 + 0.3 * (noise2(1.4 * Math.cos(q) + turn * 5, 1.4 * Math.sin(q), 811) - 0.5)), [u, v] = [long * wide * Math.cos(own), wide * Math.sin(own)];
      rope(put, stage, [cx + dx + u * Math.cos(way) - v * Math.sin(way), LOW + 0.03 + 0.02 * turn, cz + dz + u * Math.sin(way) + v * Math.cos(way)], (q + 12) * r + turn * 0.4, 0.05, d < 60 ? 0.7 : 1);
    }
  });
}
