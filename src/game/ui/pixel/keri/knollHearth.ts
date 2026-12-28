import { KNOLL_FIRE } from '../../../../core/layout/knoll.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { lump } from './kit/shape.ts';

/**
 * What the knoll's high fire stands in (ft_1_19.AC16): the wood somebody laid on it, the heap of coals under it and the ring's stones in its
 * light, after the bonfire (mi2-bg-0-005): the far stones show the viewer their bright faces, the near ones their dark backs with a hot rim on
 * top, and each throws its shade away from the fire. The flames rise from behind the near wood, the coals and the near stones (`front`), so
 * their foot is never seen as an edge. Pure.
 */

/** A stone of the ring as the painter lays it: where it touches the ground, its half width and half height, and its seed. */
export interface RingStone { readonly far: boolean; readonly x: number; readonly y: number; readonly rx: number; readonly ry: number; readonly seed: number }

/** The runs it is painted in, dark to light, and how strong the fire is beside the hour's own light (0 by day to 1 at night). */
export interface HearthLook { readonly stone: readonly number[]; readonly earth: readonly number[]; readonly shingle: readonly number[]; readonly ash: readonly number[]; readonly ember: readonly number[]; readonly ink: number; readonly strength: number }

type Put = (x: number, y: number, colour: number) => void;
/** A piece of wood: its butt and its tip from the ring's middle in fine pixels, how thick at each, and how far it is bent. */
interface Stick { readonly a: readonly [number, number]; readonly b: readonly [number, number]; readonly r: readonly [number, number]; readonly bend: number }

/** The wood behind the flames, and the wood before them: found pieces laid by hand, leaning on one another, their butts out over the coals. */
const BEHIND: readonly Stick[] = [{ a: [-19, -5], b: [5, -23], r: [2.6, 1.4], bend: 1.5 }, { a: [16, -4], b: [3, -20], r: [2.4, 1.4], bend: -1.5 }];
const BEFORE: readonly Stick[] = [{ a: [-29, 5], b: [15, -6], r: [4.4, 3], bend: -1.6 }, { a: [29, 3], b: [-6, -14], r: [3.4, 2], bend: -1 }];
/** The heap of coals: its half width, how high its top stands over the ring's middle and how far down it comes before the near stones. AX-3 provisional: every number. */
const HEAP = { half: 27, top: 3, foot: 7 } as const;
/** How high over the ground the fire's light comes from, and how much longer the ring is into the picture than it looks. */
const LAMP = 15, DEEP = KNOLL_FIRE.rx / KNOLL_FIRE.ry;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Lays the hearth through `put` and tells `front` every pixel that stands before the flames. */
export function paintHearth(put: Put, front: (x: number, y: number) => void, stones: readonly RingStone[], look: HearthLook): void {
  for (const s of stones) shade(put, s, look);
  for (const s of stones) if (s.far) stoneInLight(put, s, look);
  heap(put, front, look, false);
  for (const s of BEHIND) stick(put, s, look);
  heap(put, front, look, true);
  for (const s of BEFORE) stick((x, y, c) => { put(x, y, c); front(x, y); }, s, look);
  for (const s of stones) if (!s.far) stoneInLight((x, y, c) => { put(x, y, c); front(x, y); }, s, look);
}

/** A stone's shade on the ground, long on the side away from the fire. */
function shade(put: Put, s: RingStone, { earth, strength }: HearthLook): void {
  if (strength < 0.3) return;
  const gx = s.x - KNOLL_FIRE.x, gy = s.y - KNOLL_FIRE.y, far = Math.hypot(gx, gy * DEEP), ux = gx / far, uy = (gy * DEEP) / far / DEEP, long = (6 + 9 * strength) * (s.far ? 1 : 0.55);
  for (let k = 0; k < long; k += 0.5) for (let j = -s.rx; j <= s.rx; j += 0.5) {
    const wide = 1 - (k / long) ** 2, y = s.y + uy * k * 1.6 + (Math.abs(uy) < 0.12 ? 1 : 0) + (j / s.rx) * ux * 1.6;
    if (Math.abs(j) > s.rx * wide || hash2(Math.round(s.x + ux * k + j), Math.round(y), 211) < 0.3 * (k / long)) continue;
    if (!s.far || Math.abs(gx) > KNOLL_FIRE.rx * 0.6) put(s.x + ux * k + j * (1 - Math.abs(ux) * 0.6), y, earth[0]!);
  }
}

/** A ring stone as the fire lights it: what looks at the fire goes hot in flat steps, a near one only along its top; the rest keeps the hour's own stone, darker for the glare beside it. */
function stoneInLight(put: Put, s: RingStone, { stone, ember, ink, strength }: HearthLook): void {
  const cy = s.y - s.ry * 0.7, lx = KNOLL_FIRE.x - s.x, lz = (KNOLL_FIRE.y - s.y) * DEEP, long = Math.hypot(lx, LAMP, lz);
  const inside = (x: number, y: number): number => lump(x, y, s.x, cy, s.rx, s.ry, s.seed);
  for (let y = Math.floor(cy - s.ry * 1.4); y <= Math.ceil(cy + s.ry * 1.4); y++) for (let x = Math.floor(s.x - s.rx * 1.4); x <= Math.ceil(s.x + s.rx * 1.4); x++) {
    const v = inside(x, y);
    if (v < 0) continue;
    const nx = (x - s.x) / s.rx, ny = (y - cy) / s.ry, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const rough = (noise2(x / 2.6, y / 2, s.seed + 5) - 0.5) * 0.36, toward = (nx * lx - ny * LAMP + nz * lz) / long;
    // the rim over which the fire looks at the viewer: the two pixels under a top edge, the lower one cooler
    const rim = !s.far && ny < 0.1 ? (inside(x, y - 1) < 0 ? 0.9 : inside(x, y - 2) < 0 ? 0.52 : 0) : 0;
    const light = Math.max(rim * (0.75 + nx * Math.sign(lx) * 0.4), toward + rough) * strength;
    // a far one's face is pale with one thin warm edge: a run from yellow to red on it is the flame's own and reads as a second fire
    const warm = s.far ? (light > 0.66 ? 5 : light > 0.56 ? 3 : 0) : light > 0.84 ? 5 : light > 0.7 ? 4 : light > 0.58 ? 3 : light > 0.46 ? 2 : light > 0.36 ? 1 : 0;
    if (warm) { put(x, y, ember[warm]!); continue; }
    // away from the fire it is the hour's stone in three flat tones and a dark foot; by day hardly touched
    const tone = strength < 0.3 ? 2.6 - ny * 1.3 : (strength < 1 ? 0.95 : 1.55) - ny * 0.9 - (s.far ? 0.3 : 0);
    put(x, y, v < 1.2 / s.ry && ny > -0.1 ? ink : stone[Math.max(0, Math.min(4, Math.round(tone + rough)))]!);
  }
}

/** Lumps of coal, two rows of them for a pixel's own: how far a pixel is from the nearest one's middle (0 to 1 and over), and how hot that one is. */
function coalAt(x: number, y: number): { far: number; heat: number } {
  const w = 6, h = 3.6, row = Math.floor(y / h);
  let far = 9, heat = 0;
  for (let j = row - 1; j <= row + 1; j++) for (let i = Math.floor(x / w) - 1; i <= Math.floor(x / w) + 1; i++) {
    const cx = (i + 0.5 * (j & 1) + 0.25 + 0.5 * hash2(i, j, 213)) * w, cy = (j + 0.3 + 0.4 * hash2(i, j, 214)) * h, size = 0.8 + 0.5 * hash2(i, j, 215);
    const d = Math.hypot((x - cx) / (3.3 * size), (y - cy) / (2.1 * size));
    if (d < far) { far = d; heat = hash2(i, j, 216); }
  }
  return { far, heat };
}

/** The coals: burnt lumps with the heat between them, hottest in the middle; the back of the heap, or the front that stands before the flames. */
function heap(put: Put, front: (x: number, y: number) => void, { ember, ash }: HearthLook, near: boolean): void {
  for (let dx = -HEAP.half; dx <= HEAP.half; dx++) {
    const u = dx / HEAP.half, round = Math.sqrt(1 - u * u), x = KNOLL_FIRE.x + dx;
    const top = Math.round(-HEAP.top * round - 4 * (noise2(dx / 2.6, 1, 212) - 0.4)), foot = Math.round(HEAP.foot * round + 2 * (noise2(dx / 4, 2, 212) - 0.5));
    for (let dy = near ? top : -Math.round(6 * round); dy <= (near ? foot : 0); dy++) {
      const { far, heat } = coalAt(dx, dy), middle = 1 - Math.abs(u) ** 1.5 * 0.8 - Math.max(0, dy) * 0.06;
      // between the lumps it glows; a lump is black with ash on its top, or burnt through and red
      const glow = clamp01(middle * (0.62 + 0.5 * noise2(dx / 5, dy / 3, 217)));
      const c = far > 0.95 ? ember[Math.round(glow * 4)]! : heat > 1 - 0.3 * middle ? ember[far < 0.5 ? 2 : 1]! : far > 0.7 ? ember[glow > 0.55 ? 1 : 0]! : ash[heat < 0.16 ? 1 : 0]!;
      put(x, KNOLL_FIRE.y + dy, c);
      if (near) front(x, KNOLL_FIRE.y + dy);
    }
  }
}

/** A piece of the wood: burnt black where it lies in the fire, with the heat in its cracks and along its lit edge, and plain wood where its butt stands out. */
function stick(put: Put, { a, b, r, bend }: Stick, { ember, earth, shingle, ash, ink, strength }: HearthLook): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uy = (b[1] - a[1]) / long, seed = Math.round(a[0] * 3 + b[1]);
  // across it, upward
  const nx = ux > 0 ? uy : -uy, ny = ux > 0 ? -ux : ux;
  for (let k = 0; k <= long * 2; k++) {
    const t = k / (long * 2), bow = Math.sin(t * Math.PI) * bend + (noise2(t * 5, 1, seed) - 0.5) * 1.4, half = r[0] + (r[1] - r[0]) * t + (noise2(t * 7, 2, seed) - 0.5) * 0.9;
    const x = a[0] + (b[0] - a[0]) * t + nx * bow, y = a[1] + (b[1] - a[1]) * t + ny * bow, burnt = Math.hypot(x, y * 1.3) < 13 + 5 * (noise2(t * 9, 3, seed) - 0.5);
    for (let j = -half; j <= half; j += 0.5) {
      const v = j / half, crack = noise2(t * long * 0.5, v * 1.3, seed + 7), end = t < 1.8 / long && Math.abs(a[0]) > 25;
      // a dark body with one lit edge on top, broken here and there
      const c = burnt
        ? (v > 0.62 ? ember[crack > 0.5 ? 4 : 2]! : crack > 0.76 ? ember[1]! : v > 0.1 && crack < 0.4 ? ash[1]! : v < -0.3 ? ink : ash[0]!)
        : end ? shingle[v > -0.2 ? 3 : 1]! : v > 0.7 && strength > 0.3 ? ember[crack > 0.55 ? 4 : 2]! : v > 0.3 ? (strength > 0.3 ? earth[3]! : shingle[2]!) : v > -0.2 ? earth[crack > 0.5 ? 2 : 1]! : ink;
      put(KNOLL_FIRE.x + x + nx * j, KNOLL_FIRE.y + y + ny * j, c);
    }
  }
}
