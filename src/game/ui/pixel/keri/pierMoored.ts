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

type Put = (x: number, y: number, colour: number) => void;
/** A boat: where its stem meets the water, the way from there to its stern, its length and its beam, and the foot of the bollard it is tied to. */
interface Boat { stem: readonly [number, number]; stern: readonly [number, number]; long: number; beam: number; post: V3 }
/** The boat alongside the platform, and whoever visits, at the berth in the harbour. */
const BOAT: Boat = { stem: [57.67, -91.68], stern: [-0.495, 0.869], long: 3.6, beam: 1.6, post: BOLLARDS[0]! }, VISITOR: Boat = { stem: [42.3, -89.9], stern: [-0.95, 0.31], long: 4.2, beam: 1.75, post: BERTH };
/** The middle of the coil on the platform, and its half width. */
const COIL = { at: [55.43, -95.88], r: 0.36 } as const;
/** Its turns, the lowest first: how far off the middle each lies, how wide it is, and how much longer than wide. */
const TURNS = [[0.02, 0, 0.38, 1.1], [-0.05, 0.04, 0.34, 1.18], [0.06, -0.03, 0.31, 1.05], [-0.02, -0.06, 0.24, 1.3]] as const;

/** Paints only where nothing of the stage stands nearer than `far` metres. */
export const behind = (put: Put, { w, h, made, at, far: off }: Stage, far: number): Put => (x, y, c) => {
  const px = Math.round(x), py = Math.round(y), i = py * w + px;
  if (px >= 0 && py >= 0 && px < w && py < h && (!made[i] || at[i * 3 + 1]! < 0 || off[i]! > far)) put(px, py, c);
};
/** A bit of rope at a place in metres: one flat tone over a dark lower edge, a glint and a dark tick of the lay here and there, told by `along`. */
function rope(put: Put, stage: Stage, p: V3, along: number, light = 1): void {
  const [x, y, far] = seen(stage.view, p), thick = Math.max(1, Math.round((0.05 * stage.view.k) / far)), lay = behind(put, stage, far - 0.12);
  if (far < 1) return;
  const strand = Math.floor(along / 0.035), tick = strand % 6 === 0 && noise2(along * 2.3, 1, 812) > 0.3, glint = noise2(along * 1.9, 5, 813) > 0.5;
  for (let d = 0; d <= thick; d++) lay(x, y + d - thick / 2, of(F.tan, d === thick ? 0.02 : (tick && thick > 1 ? 0.36 : d === 0 && glint ? 0.86 : 0.64) * light));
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
  // the coil, thrown down: turns of any width lying over each other, the far side of each first, its end run out over the stones
  const towards = Math.atan2(stage.view.ahead[2], stage.view.ahead[0]) / DEG;
  for (let r = 0; r < COIL.r * 0.9; r += 0.01) for (let q = 0; q < 360; q += 1.5) { const [x, y, far] = seen(stage.view, [cx + r * Math.cos(q * DEG), LOW + 0.02, cz + r * Math.sin(q * DEG)]); if (far > 1) behind(put, stage, far - 0.12)(x, y, of(F.tan, 0)); }
  for (let t = 0; t < 1; t += 0.01) rope(put, stage, [cx - COIL.r * 0.7 - 0.7 * t, LOW + 0.03, cz - COIL.r * 0.7 - 0.24 * Math.sin(5 * t)], t * 0.7);
  TURNS.forEach(([dx, dz, r, long], turn) => {
    for (let d = 0; d <= 180; d += 0.8) for (const g of [-1, 1]) {
      const q = towards + g * d, own = q * DEG - turn * 1.1, wide = r * (1 + 0.16 * (noise2(2 * Math.cos(q * DEG) + turn * 5, 2 * Math.sin(q * DEG), 811) - 0.5));
      rope(put, stage, [cx + dx + wide * (long * Math.cos(own) * Math.cos(turn * 1.1) - Math.sin(own) * Math.sin(turn * 1.1)), LOW + 0.03 + 0.035 * turn, cz + dz + wide * (long * Math.cos(own) * Math.sin(turn * 1.1) + Math.sin(own) * Math.cos(turn * 1.1))], (q + 720) * DEG * r + turn * 0.4, d < 60 ? 0.55 : 1);
    }
  });
}
