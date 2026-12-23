import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';

/**
 * What grows in the plaza's bed (`plazaPicture.ts`): the tree the player plants there, at each of its ages. The bed keeps
 * its middle free for it. Every age stands on the same foot and in the same earth, so the picture changes nowhere else.
 * The tree follows the painter's recipe (`projects/painter/artists-notes/trees.md`): a trunk that twists, limbs thick at
 * their root, a crown of leaf heaps lit on top over a near-black underside.
 */

export const TREE_AGES = ['none', 'sprout', 'young', 'grown'] as const;
/** `none` is the bed that waits: turned earth with a hole dug in it. */
export type TreeAge = (typeof TREE_AGES)[number];

type Put = (x: number, y: number, colour: number) => void;
type Pt = readonly [number, number];
export interface TreeInks { leaf: readonly number[]; bark: readonly number[]; earth: readonly number[] }

const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;

/** The heaps of the crown, from the tree's foot (up is negative), back to front, in fine pixels. */
interface Heap { x: number; y: number; rx: number; ry: number }
const CROWNS: Readonly<Record<TreeAge, readonly Heap[]>> = {
  none: [],
  sprout: [],
  young: [{ x: 4, y: -36, rx: 9, ry: 6.5 }, { x: -6, y: -31, rx: 9, ry: 6 }, { x: 9, y: -28, rx: 8, ry: 5 }],
  grown: [
    { x: 4, y: -70, rx: 20, ry: 11 }, { x: -17, y: -63, rx: 17, ry: 10 }, { x: 24, y: -61, rx: 17, ry: 10 },
    { x: -30, y: -52, rx: 14, ry: 8 }, { x: 3, y: -55, rx: 20, ry: 11 }, { x: 35, y: -50, rx: 12, ry: 7 }, { x: -12, y: -46, rx: 12, ry: 6 }, { x: 20, y: -46, rx: 12, ry: 6 },
  ],
};
/** The wood: each limb from `a` by `b` to `c`, `r` thick at its root and `end` of that at its tip. */
const LIMBS: Readonly<Record<TreeAge, readonly { a: Pt; b: Pt; c: Pt; r: number; end: number }[]>> = {
  none: [],
  sprout: [{ a: [0, 6], b: [2, 2], c: [0, -1], r: 0.8, end: 1 }],
  young: [{ a: [0, 1], b: [5, -12], c: [0, -28], r: 2.1, end: 0.6 }, { a: [2, -17], b: [8, -20], c: [9, -28], r: 1.2, end: 0.7 }],
  grown: [
    { a: [3, 1], b: [-9, -14], c: [1, -30], r: 6.4, end: 0.72 }, { a: [-4, 3], b: [8, -14], c: [-3, -27], r: 3.8, end: 0.7 },
    { a: [-1, -26], b: [-7, -38], c: [-24, -47], r: 4.2, end: 0.45 }, { a: [2, -27], b: [12, -36], c: [27, -46], r: 4, end: 0.45 }, { a: [1, -28], b: [-3, -42], c: [5, -56], r: 3.8, end: 0.5 },
  ],
};

/** The crown as round things in metres over the foot, for its shade on the ground: across, up, half width. */
export const treeShade = (age: TreeAge, pixels: number): readonly { across: number; up: number; r: number }[] =>
  CROWNS[age].map((h) => ({ across: h.x / pixels, up: -h.y / pixels, r: (h.rx + h.ry) / 2 / pixels }));

/** The turned earth in the bed's middle: a low mound in short strokes, and the hole while no tree stands in it. */
export function paintEarth(put: Put, x: number, y: number, { earth }: TreeInks, age: TreeAge): void {
  for (let dy = -8; dy <= 8; dy++) for (let dx = -21; dx <= 21; dx++) {
    const d = Math.hypot(dx / 20, dy / 7.4) + 0.24 * (noise2((x + dx) / 4, (y + dy) / 2, 402) - 0.5);
    if (d > 1) continue;
    const furrow = noise2((x + dx) / 4.5 + dy * 0.7, (y + dy) / 1.2, 401);
    put(x + dx, y + dy, of(earth, 0.2 + 0.14 * furrow - 0.012 * dy - 0.05 * d));
  }
  if (age !== 'none') return;
  // the hole: its far wall in the light, its near side dark, the dug earth heaped round it
  for (let dy = -5; dy <= 5; dy++) for (let dx = -12; dx <= 12; dx++) {
    const d = Math.hypot(dx / 8, dy / 3.2) + 0.2 * (noise2((x + dx) / 2.4, (y + dy) / 1.6, 403) - 0.5);
    if (d < 1) put(x + dx, y + dy, of(earth, dy < -1.4 && dx > -3 ? 0.13 : 0));
    else if (d < 1.42) put(x + dx, y + dy, of(earth, dy > 0 ? 0.42 : dx > 2 ? 0.36 : 0.28));
  }
}

function limb(put: Put, x: number, y: number, { a, b, c, r, end }: (typeof LIMBS)['grown'][number], bark: readonly number[], n: number): void {
  const long = Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) * 1.8);
  for (let k = 0; k <= long; k++) {
    const t = k / long, u = 1 - t, px = x + u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], py = y + u * u * a[1] + 2 * u * t * b[1] + t * t * c[1];
    // the foot spreads into its roots
    const thick = r * (1 - (1 - end) * t) * (n < 2 && r > 3 ? 1 + 0.9 * Math.max(0, 1 - t / 0.2) ** 2 : 1) * (1 + 0.3 * (noise2(k / 7, n, 411) - 0.5));
    for (let dx = -Math.ceil(thick); dx <= Math.ceil(thick); dx++) {
      const across = dx / Math.max(0.8, thick);
      if (Math.abs(across) > 1) continue;
      // the light comes from the left; grooves wind round the wood in long strokes
      const groove = noise2(across * 1.6 + k / 13, k / 9 + across * 2 + n * 5, 412);
      const tone = r < 1.5 ? 0.5 - 0.3 * across : across > 0.72 ? 0.04 : 0.46 - 0.34 * across + (groove > 0.62 ? -0.22 : 0);
      put(Math.round(px + dx), Math.round(py), of(bark, clamp01(tone)));
    }
  }
}

/** A heap of leaf: small lumps that each catch the light, dark at its foot, a ragged edge, tufts hanging under it. */
function heap(put: Put, x: number, y: number, h: Heap, leaf: readonly number[], n: number): void {
  for (let dy = -Math.ceil(h.ry * 1.3); dy <= Math.ceil(h.ry * 1.3); dy++) for (let dx = -Math.ceil(h.rx * 1.2); dx <= Math.ceil(h.rx * 1.2); dx++) {
    const gx = h.x + dx, gy = h.y + dy, edge = 0.5 * (noise2(gx / 3.2 + n * 9, gy / 2.4, 421) - 0.5) + 0.2 * (hash2(gx >> 1, gy, 422) - 0.5);
    const d = Math.hypot(dx / h.rx, dy / h.ry) + edge;
    if (d > 1) continue;
    const lump = fbm(gx / 5 + n * 7, gy / 3.2, 2, 423), v = dy / h.ry;
    put(x + gx, y + gy, of(leaf, clamp01(0.5 - 0.5 * v - 0.16 * (dx / h.rx) + 0.8 * (lump - 0.5) - (d > 0.8 && v > 0 ? 0.24 : 0))));
  }
}

/** Paints the tree at an age with its foot at (x, y) in fine pixels. */
export function paintTree(put: Put, x: number, y: number, inks: TreeInks, age: TreeAge): void {
  LIMBS[age].forEach((l, n) => limb(put, x, y, l, inks.bark, n));
  CROWNS[age].forEach((h, n) => heap(put, x, y, h, inks.leaf, n));
  if (age !== 'sprout') return;
  // two seed leaves and the first true one, bright against the dark earth
  const light = of(inks.leaf, 0.95), mid = of(inks.leaf, 0.7), dark = of(inks.leaf, 0.4);
  ['.lll...lll.', 'lllml.lllml', '.mmdm.mmdm.', '...dd.dd...'].forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') put(x - 5 + i, y - 4 + j, c === 'l' ? light : c === 'm' ? mid : dark); }));
  put(x, y - 5, light); put(x, y - 6, light); put(x + 1, y - 5, mid);
}
