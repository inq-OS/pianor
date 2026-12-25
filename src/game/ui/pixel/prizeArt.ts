/**
 * The characters' prizes in the band's inventory (ft_1_21.AC15; ft_1_20 item model): each a painted thing, as
 * MI2's inventory shows things, not a sign on a scrap (the scraps are the piece maker's music signs, `itemArt.ts`). A
 * prize is the student's to keep and stands for one won exchange, so it is drawn to look worth having: bold flat bands, a
 * dark line round it in the darkest tone of its own colour (the house rule, `docs/art-direction.md` section 1), a glint.
 *
 * On the fine grid (d110), the size of a piece maker item (`ITEM_SIZE`), so a slot shows one with `fineIcon`. A picture
 * key in `content/items/items.json` names one here; an item without one shows its name. Palette indices only.
 */
import { createBitmap, type Bitmap } from './bitmap';
import { coinPicture, type CoinKind } from './errandArt';
import { ITEM_SIZE } from './itemArt';
import { C } from './palette';

/** A leaf's inks: its blade dark to light, its line, its veins, its stalk and its glint (none on a plain leaf). */
interface LeafInk {
  readonly gold: readonly [number, number, number];
  readonly line: number;
  readonly vein: number;
  readonly veinShade: number;
  readonly stalk: number;
  readonly glint?: number;
}

/** The golden leaf's gold, dark to light, its line, its stalk and its glint. */
export const LEAF_INK = { gold: [C.goldDark, C.gold, C.goldLight], line: C.orangeDark, vein: C.goldDark, veinShade: C.orangeDark, stalk: C.brownLight, glint: C.downLight } as const satisfies LeafInk;

/** The plain oak leaf's green (Puuvaim's first rung, ft_1_21.AC18): the same leaf, green, lined in deep green, no glint. */
export const OAK_LEAF_INK = { gold: [C.leafDark, C.leaf, C.leafLight], line: C.halo, vein: C.leafDark, veinShade: C.halo, stalk: C.brownLight } as const satisfies LeafInk;

/** The leaf's axis in the picture: from where the stalk meets the blade to the tip. */
const LEAF = { base: { x: 13, y: 31 }, tip: { x: 48, y: 6 }, halfWidth: 14 } as const;

/**
 * How far out from the midrib the blade reaches at `u` (0 at the stalk, 1 at the tip) on one side (`side` -1 or 1), as a
 * share of the leaf's half width: an oak's leaf, round lobes with deep bays between them, the two sides a little out of
 * step (the oak is Estonian folk belief's holy tree; Puuvaim's own tree is no kind in particular).
 */
export function leafReach(u: number, side: -1 | 1): number {
  if (u <= 0 || u >= 1) return 0;
  const body = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.8);
  const lobes = 0.5 + 0.5 * Math.pow(Math.abs(Math.cos(Math.PI * (u * 3.6 + (side > 0 ? 0.3 : 0.05)))), 0.45);
  return body * lobes;
}

/**
 * Puuvaim's golden leaf (`golden-leaf`): an oak leaf of gold lying aslant, its stalk curled at the lower left. The half
 * toward the light (upper left) is pale gold, the far half deeper, folded along a midrib; veins run out to the lobes, and
 * a glint sits on the lit edge.
 */
export function goldenLeaf(): Bitmap {
  return leaf(LEAF_INK);
}

/** Puuvaim's plain oak leaf (`oak-leaf`, the first rung of his ladder): the golden leaf's shape, green and with no glint. */
export function oakLeaf(): Bitmap {
  return leaf(OAK_LEAF_INK);
}

function leaf(ink: LeafInk): Bitmap {
  const { width, height } = ITEM_SIZE;
  const out = createBitmap(width, height);
  const put = (x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < width && y < height) out.pixels[y * width + x] = c; };
  const ax = LEAF.tip.x - LEAF.base.x, ay = LEAF.tip.y - LEAF.base.y;
  const length = Math.hypot(ax, ay);
  const along = { x: ax / length, y: ay / length };
  const across = { x: -along.y, y: along.x }; // toward the lower right: the far, shaded half
  const inside = (x: number, y: number): { u: number; v: number; reach: number } | null => {
    const dx = x + 0.5 - LEAF.base.x, dy = y + 0.5 - LEAF.base.y;
    const u = (dx * along.x + dy * along.y) / length;
    const v = dx * across.x + dy * across.y;
    const reach = LEAF.halfWidth * leafReach(u, v < 0 ? -1 : 1);
    return reach > 0 && Math.abs(v) <= reach ? { u, v, reach } : null;
  };
  // where each vein leaves the midrib: they run out toward the lobes, slanting toward the tip
  const veins = [0.16, 0.36, 0.56, 0.74];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = inside(x, y);
      if (!at) continue;
      const edge = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([ex, ey]) => !inside(x + ex!, y + ey!));
      if (edge) { put(x, y, ink.line); continue; }
      const lit = at.v < 0;
      const out01 = Math.abs(at.v) / Math.max(1, at.reach);
      let c: number = lit ? (out01 > 0.45 ? ink.gold[2] : ink.gold[1]) : (out01 > 0.55 ? ink.gold[1] : ink.gold[0]);
      // the midrib, and the veins leaving it toward the tip, out to the lobes
      if (Math.abs(at.v) < 0.7 && at.u < 0.93) c = lit ? ink.vein : ink.veinShade;
      for (const start of veins) {
        const onVein = Math.abs(at.u * length - (start * length + Math.abs(at.v) * 0.8)) < 0.6;
        if (onVein && out01 < 0.75 && Math.abs(at.v) > 0.7) c = lit ? ink.vein : ink.veinShade;
      }
      put(x, y, c);
    }
  }
  // the stalk: a short curl down and to the left from the blade's foot
  const stalk: readonly (readonly [number, number])[] = [[12, 32], [11, 33], [10, 34], [9, 34], [8, 35], [7, 35], [6, 34], [5, 33]];
  for (const [x, y] of stalk) {
    put(x, y, ink.stalk);
    if (out.pixels[(y + 1) * width + x] === 0) put(x, y + 1, ink.line);
    if (out.pixels[(y - 1) * width + x] === 0) put(x, y - 1, ink.line);
  }
  put(4, 33, ink.line);
  // a glint on the lit edge: a small cross of light
  const g = { x: 26, y: 13 };
  if (ink.glint !== undefined) for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) put(g.x + x, g.y + y, ink.glint);
  return out;
}

/** Paints an ellipse-like blob: `fill(u, v)` picks the ink at a point inside (u, v from -1 to 1), its edge in `line`. */
export function blob(out: Bitmap, centre: { x: number; y: number }, r: { x: number; y: number }, line: number, fill: (u: number, v: number) => number, keep = false): void {
  const inside = (x: number, y: number) => ((x + 0.5 - centre.x) / r.x) ** 2 + ((y + 0.5 - centre.y) / r.y) ** 2 <= 1;
  for (let y = Math.floor(centre.y - r.y); y <= Math.ceil(centre.y + r.y); y++) {
    for (let x = Math.floor(centre.x - r.x); x <= Math.ceil(centre.x + r.x); x++) {
      if (x < 0 || y < 0 || x >= out.width || y >= out.height || !inside(x, y)) continue;
      if (keep && out.pixels[y * out.width + x] !== 0) continue;
      const edge = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([ex, ey]) => !inside(x + ex!, y + ey!));
      out.pixels[y * out.width + x] = edge ? line : fill((x + 0.5 - centre.x) / r.x, (y + 0.5 - centre.y) / r.y);
    }
  }
}

/** The acorn's inks: the nut dark to light, the cup dark to light, the line, the stalk, the glint. */
export const ACORN_INK = { nut: [C.orangeDark, C.buffDark, C.buff], cup: [C.umberDark, C.umber, C.umberLight], line: C.umberDeep, stalk: C.brownDark, glint: C.downLight } as const;

/**
 * Puuvaim's acorn (`acorn`, the second rung): an oak's nut, the next thing an oak gives after its leaf. It lies aslant, a
 * long nut of polished wood with a point at its foot, lit from the upper left; its cup in rows of small scales, each with a
 * dark foot; its stalk still on.
 */
export function acorn(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [nutDark, nut, nutLight] = ACORN_INK.nut, [cupDark, cup, cupLight] = ACORN_INK.cup;
  const long = { from: { x: 23, y: 11 }, to: { x: 38.5, y: 36.5 } } as const;
  aslant(out, long.from, long.to, ACORN_INK.line, (u) => (u > 0.93 ? 1.4 : 10.5 * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.3) / 0.66) ** 2.4))), (u, v) => {
    // `side` runs from the shaded side to the lit one
    const side = v / 11.5;
    if (side > 0.42 && side < 0.6 && u > 0.38 && u < 0.62) return ACORN_INK.glint;
    return side > 0.3 ? nutLight : side > -0.35 ? nut : nutDark;
  });
  // the cup: a deep bowl over the nut's upper third, its scales in rows that shift by half a scale
  aslant(out, { x: 19, y: 5 }, { x: 28, y: 19.5 }, ACORN_INK.line, (u) => 12.5 * Math.pow(Math.sin(Math.min(1, u * 1.15 + 0.08) * Math.PI * 0.5), 0.6) * (u > 0.88 ? 0.93 : 1), (u, v) => {
    const row = Math.floor(u * 5), across = v + (row % 2) * 2.2 + 44, step = across % 4.4;
    if (u * 5 - row > 0.72 || step < 1) return cupDark;
    return v > 4 ? cupLight : v > -6 ? cup : cupDark;
  });
  for (const [x, y] of [[19, 6], [18, 5], [17, 4], [16, 4], [15, 3]] as const) { out.pixels[y * out.width + x] = C.brownLight; out.pixels[(y + 1) * out.width + x] = ACORN_INK.stalk; }
  return out;
}

/** The singing branch's inks: the bark dark to light, its line, its leaves, and the notes it hums. */
export const BRANCH_INK = { bark: [C.brownDark, C.brown, C.brownLight], line: C.umberDeep, leaf: [C.leafDark, C.leaf, C.leafLight], note: C.redDark, noteEdge: C.cream } as const;

/** An oak's leaf in small, from its stalk at `base` to its `tip`, `half` wide to each side: round lobes, a midrib, its half toward the light pale. */
function smallLeaf(out: Bitmap, base: { x: number; y: number }, tip: { x: number; y: number }, half: number, ink: { leaf: readonly [number, number, number]; line: number }): void {
  const [dark, mid, light] = ink.leaf, up = tip.x > base.x ? -1 : 1;
  aslant(out, base, tip, ink.line, (u, side) => Math.max(1.2, half * leafReach(Math.min(0.99, u), side)), (u, v) => (Math.abs(v) < 0.6 && u < 0.85 ? dark : v * up > 0 ? light : mid));
}

/** A note with a light line round it, its head's middle at (`x`, `y`). */
function hummed(out: Bitmap, x: number, y: number, ink: { note: number; line: number }): void {
  const body = [[-1, -1], [0, -1], [1, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [-2, 1], [-1, 1], [0, 1], ...Array.from({ length: 8 }, (_, i) => [1, -2 - i]), [2, -9], [2, -8], [3, -8], [3, -7], [4, -6]] as const;
  const at = (dx: number, dy: number) => (y + dy) * out.width + x + dx;
  for (const [dx, dy] of body) for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (x + dx! + ex < out.width && y + dy! + ey >= 0) out.pixels[at(dx! + ex, dy! + ey)] = ink.line;
  for (const [dx, dy] of body) out.pixels[at(dx!, dy!)] = ink.note;
}

/**
 * Puuvaim's singing branch (`singing-branch`, the fourth rung): a crooked twig of his own tree, aslant, its broken end
 * pale, with oak leaves and an acorn on it, and notes among the leaves, for it hums the tree's tunes.
 */
export function singingBranch(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [barkDark, bark, barkLight] = BRANCH_INK.bark, ink = { leaf: BRANCH_INK.leaf, line: C.halo } as const;
  const wood = (a: { x: number; y: number }, b: { x: number; y: number }, from: number, to: number) => aslant(out, a, b, BRANCH_INK.line, (u) => from + (to - from) * u, (u, v) => (v < -0.6 ? barkLight : v < from * 0.35 ? (Math.floor(u * 30) % 7 === 0 ? barkDark : bark) : barkDark));
  // the leaves behind the wood first
  smallLeaf(out, { x: 22, y: 25 }, { x: 14, y: 6 }, 7, ink);
  smallLeaf(out, { x: 41, y: 17 }, { x: 52, y: 26 }, 6, ink);
  // a side twig, then the twig itself in two bends
  wood({ x: 27, y: 23 }, { x: 31, y: 10 }, 1.8, 1.2);
  wood({ x: 25, y: 25 }, { x: 47, y: 13 }, 2.6, 1.5);
  wood({ x: 4, y: 32 }, { x: 27, y: 23.5 }, 3.4, 2.8);
  for (const [x, y] of [[5, 30], [5, 31], [5, 32], [6, 32], [6, 31], [6, 33]] as const) out.pixels[y * out.width + x] = C.buffLight;
  smallLeaf(out, { x: 30, y: 23 }, { x: 41, y: 36 }, 6, ink);
  // an acorn on its stalk under the twig
  blob(out, { x: 20, y: 32 }, { x: 4, y: 4.6 }, BRANCH_INK.line, (u, v) => (u + v < -0.3 ? C.buffLight : u + v > 0.7 ? C.buffDark : C.buff));
  blob(out, { x: 20, y: 28.8 }, { x: 5, y: 2.6 }, BRANCH_INK.line, (u) => (u < 0 ? C.umberLight : C.umber));
  hummed(out, 36, 13, { note: BRANCH_INK.note, line: BRANCH_INK.noteEdge });
  hummed(out, 47, 13, { note: BRANCH_INK.note, line: BRANCH_INK.noteEdge });
  return out;
}

/** The seed of life's inks: the seed dark to light, its line, the sprout's green, and the light around it. */
export const SEED_INK = { seed: [C.goldDark, C.gold, C.goldLight], line: C.orangeDark, sprout: [C.leafDark, C.leaf, C.leafLight], root: [C.umberDark, C.buffDark, C.buffLight], light: [C.goldLight, C.downLight] } as const;

/**
 * Puuvaim's seed of life (`seed-of-life`, the top rung: the whole song, ft_1_32 slice 4): a golden seed split by the
 * sprout that rises from it, light welling out of the split, two young oak leaves on the sprout and roots feeling their way
 * down, points of light round it: the thing all the tree's gifts came from.
 */
export function seedOfLife(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [seedDark, seed, seedLight] = SEED_INK.seed, [leafDark, leaf] = SEED_INK.sprout, [glow, spark] = SEED_INK.light;
  const set = (x: number, y: number, c: number) => { out.pixels[y * out.width + x] = c; };
  // the roots, thin and pale, behind the seed
  const roots = [[[26, 32], [23, 34], [20, 35], [16, 35]], [[29, 33], [29, 35]], [[31, 32], [34, 34], [37, 34], [40, 35]]].flatMap((points) => points.slice(1).flatMap(([x, y], i) => run([points[i]![0]!, points[i]![1]!], [x!, y!])));
  for (const [x, y] of roots) for (let dy = -1; dy <= 2; dy++) for (const dx of [-1, 0, 1]) set(x + dx, y + dy, SEED_INK.root[0]);
  for (const [x, y] of roots) { set(x, y, SEED_INK.root[2]); set(x, y + 1, SEED_INK.root[1]); }
  // the seed: broad at its foot, drawn in to its split top
  aslant(out, { x: 28, y: 14 }, { x: 28, y: 34.5 }, SEED_INK.line, (u) => 11.5 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.62), (u, v) => {
    // `v` runs from the right side (below 0) to the left
    const side = v / 11.5, round = side - (u - 0.45) * 0.7;
    if (side > 0.42 && side < 0.6 && u > 0.36 && u < 0.62) return spark;
    return round > 0.35 ? seedLight : round > -0.35 ? seed : seedDark;
  });
  // the split and the light in it
  for (let y = 16; y <= 28; y++) {
    const half = Math.round((28 - y) * 0.42), mid = 28 + (y % 4 < 2 ? 0 : 1);
    for (let x = mid - half - 1; x <= mid + half + 1; x++) set(x, y, x === mid - half - 1 || x === mid + half + 1 ? SEED_INK.line : Math.abs(x - mid) < 2 ? spark : glow);
  }
  // the sprout in one bend, a leaf to each side
  smallLeaf(out, { x: 28, y: 12 }, { x: 10, y: 7 }, 5.2, { leaf: SEED_INK.sprout, line: C.halo });
  smallLeaf(out, { x: 29, y: 10 }, { x: 46, y: 5 }, 5, { leaf: SEED_INK.sprout, line: C.halo });
  for (let y = 9; y <= 19; y++) { const x = 28 + (y < 13 ? 1 : 0); set(x - 1, y, C.halo); set(x, y, leaf); set(x + 1, y, leafDark); set(x + 2, y, C.halo); }
  // the light round it: small crosses and dots
  for (const at of [{ x: 9, y: 22 }, { x: 47, y: 19 }, { x: 24, y: 4 }, { x: 48, y: 30 }] as const) {
    for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) set(at.x + x, at.y + y, x === 0 && y === 0 ? spark : glow);
  }
  for (const [x, y] of [[9, 31], [52, 24], [42, 14], [14, 16], [5, 14], [52, 10]] as const) set(x, y, glow);
  return out;
}

/**
 * Paints a long thing lying aslant from `base` to `tip`: `reach(u, side)` is how far out from its middle line it reaches
 * at `u` (0 at the base, 1 at the tip; `side` -1 toward the upper left, 1 toward the lower right), in fine pixels; `fill`
 * picks the ink inside, or 0 to leave a hole. Its edge, and the rim of a hole, are drawn in `line`.
 */
export function aslant(
  out: Bitmap, base: { x: number; y: number }, tip: { x: number; y: number }, line: number,
  reach: (u: number, side: -1 | 1) => number, fill: (u: number, v: number, out01: number) => number,
): void {
  const ax = tip.x - base.x, ay = tip.y - base.y;
  const length = Math.hypot(ax, ay);
  const along = { x: ax / length, y: ay / length };
  const across = { x: -along.y, y: along.x };
  const at = (x: number, y: number) => {
    const dx = x + 0.5 - base.x, dy = y + 0.5 - base.y;
    const u = (dx * along.x + dy * along.y) / length, v = dx * across.x + dy * across.y;
    const r = u <= 0 || u >= 1 ? 0 : reach(u, v < 0 ? -1 : 1);
    return r > 0 && Math.abs(v) <= r ? { u, v, out01: Math.abs(v) / r } : null;
  };
  const solid = (x: number, y: number) => { const p = at(x, y); return p !== null && fill(p.u, p.v, p.out01) !== 0; };
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const p = at(x, y);
      if (!p) continue;
      const c = fill(p.u, p.v, p.out01);
      if (c === 0) continue;
      const edge = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([ex, ey]) => !solid(x + ex!, y + ey!));
      out.pixels[y * out.width + x] = edge ? line : c;
    }
  }
}

/** A rope's twist along a list of points: every other pixel the light strand, lined above and below where it is bare. */
function rope(out: Bitmap, points: readonly (readonly [number, number])[], ink: { light: number; dark: number; line: number }, keep = false): void {
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < out.width && y < out.height && out.pixels[y * out.width + x] === 0;
  points.forEach(([x, y], i) => {
    if (keep && !free(x, y)) return;
    if (x < 0 || y < 0 || x >= out.width || y >= out.height) return;
    out.pixels[y * out.width + x] = i % 3 === 0 ? ink.dark : ink.light;
    if (free(x, y - 1)) out.pixels[(y - 1) * out.width + x] = ink.line;
    if (free(x, y + 1)) out.pixels[(y + 1) * out.width + x] = ink.line;
  });
}

/** The points of a straight run from `a` to `b`, one per column (or per row when it is steeper). */
function run(a: readonly [number, number], b: readonly [number, number]): [number, number][] {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  return Array.from({ length: n + 1 }, (_, i) => [Math.round(a[0] + ((b[0] - a[0]) * i) / Math.max(1, n)), Math.round(a[1] + ((b[1] - a[1]) * i) / Math.max(1, n))] as [number, number]);
}

/** The tarred twine of the fisherman's net and his rope: a hemp brown, lined in the deepest umber. */
const TWINE = { light: C.honey, dark: C.honeyDark, line: C.umberDeep } as const;

/** The cork float's inks: the cork dark to light, its pores, its line, and the headrope's twine. */
export const FLOAT_INK = { cork: [C.buffDeep, C.buffDark, C.buff], pore: C.umber, line: C.umberDark, twine: TWINE } as const;

/**
 * The fisherman's cork net float (`net-float`, the first rung, *võrguujuk*): a plain thing from his boat. A fat roll of
 * cork threaded on the net's headrope, lit from the upper left, pitted with pores; a few meshes of the net hang under
 * the rope on either side. No glint: the first rung is plain (ft_1_21.AC18).
 */
export function netFloat(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [corkDark, cork, corkLight] = FLOAT_INK.cork;
  // a few meshes of the net hanging from the headrope at both ends: diamonds of twine
  const mesh = (x0: number, count: number, y0: number, slope: number) => {
    for (let i = 0; i < count; i++) {
      const x = x0 + i * 7, y = Math.round(y0 - i * 7 * slope);
      const diamond = [...run([x, y], [x + 3, y + 5]), ...run([x + 3, y + 5], [x, y + 10]), ...run([x, y + 10], [x - 3, y + 5]), ...run([x - 3, y + 5], [x, y])];
      for (const [px, py] of diamond) if (px >= 0 && px < out.width && py < out.height) out.pixels[py * out.width + px] = py > y + 6 ? TWINE.dark : TWINE.light;
    }
  };
  mesh(4, 2, 26, 7 / 55); mesh(46, 2, 20, 7 / 55);
  // the cork roll: a barrel aslant along the rope, its ends rounded off
  aslant(out, { x: 11, y: 25 }, { x: 45, y: 16 }, FLOAT_INK.line, (u) => 11 * Math.pow(Math.sin(Math.PI * u), 0.35), (u, v, o) => {
    if (hash(Math.round(u * 40), Math.round(v)) % 9 === 0 && o < 0.85) return FLOAT_INK.pore;
    if (v < 0) return o > 0.5 ? corkLight : cork;
    return o > 0.55 ? corkDark : cork;
  });
  // the headrope, two strands thick, across the slot and through the roll: seen only outside it
  for (const dy of [0, 1]) rope(out, run([0, 25 + dy], [55, 18 + dy]), TWINE, true);
  return out;
}

/** A fixed scatter for pores and speckles: the same picture every time. */
function hash(x: number, y: number): number {
  return Math.abs(((x * 73856093) ^ (y * 19349663)) >>> 0) % 997;
}

/** The net needle's inks: its wood dark to light, its line, and the twine wound on it. */
export const NEEDLE_INK = { wood: [C.brown, C.brownLight, C.buff], line: C.umberDeep, twine: TWINE } as const;

/**
 * The fisherman's net needle (`net-needle`, the second rung, *võrgunõel*): the flat wooden shuttle a net is knotted and
 * mended with. Long and aslant, pointed at the upper right, with the open eye and its tongue near the point, a notch at
 * the heel, and tarred twine wound on it between them.
 */
export function netNeedle(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [woodDark, wood, woodLight] = NEEDLE_INK.wood;
  const half = 7;
  aslant(out, { x: 3, y: 36 }, { x: 54, y: 4 }, NEEDLE_INK.line, (u) => (u > 0.8 ? half * Math.pow((1 - u) / 0.2, 0.7) : half), (u, v, o) => {
    // the heel's notch, the eye round the tongue
    if (u < 0.07 && Math.abs(v) < 3) return 0;
    const inEye = u > 0.52 && u < 0.8 && Math.abs(v) < 3.6;
    const tongue = u > 0.55 && Math.abs(v) < 1.5 * Math.min(1, (0.8 - u) / 0.1);
    if (inEye && !tongue) return 0;
    // the twine wound between the heel and the eye, in turns across it
    if (u > 0.12 && u < 0.48 && o < 0.7) return Math.floor(u * 64) % 2 === 0 ? TWINE.light : TWINE.dark;
    if (v < 0) return o > 0.45 ? woodLight : wood;
    return o > 0.5 ? woodDark : wood;
  });
  // a short end of twine left hanging from the eye
  rope(out, [[33, 18], [33, 19], [32, 20], [32, 21], [31, 22], [31, 23], [30, 24]], TWINE, true);
  return out;
}

/** The gull's feather's inks: the vane from shade to white, its line, the black of the tip, its white spot, the quill. */
export const FEATHER_INK = { vane: [C.silver, C.downShade, C.down], line: C.silverDark, tip: [C.ink, C.duskDark], spot: C.downLight, quill: C.downLight } as const;

/**
 * A gull's feather (`gull-feather`, the third rung, *kajakasulg*): a long flight feather of the gulls over the docks,
 * aslant, its quill at the lower left. The vane is narrow on the leading side and wide on the trailing one, grey white
 * with the barbs drawn in, the tip black with the white spot a herring gull has there.
 */
export function gullFeather(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [vaneDark, vane, vaneLight] = FEATHER_INK.vane;
  const [tipDark, tip] = FEATHER_INK.tip;
  aslant(out, { x: 4, y: 37 }, { x: 54, y: 5 }, FEATHER_INK.line, (u, side) => {
    if (u < 0.2) return u > 0.02 ? 1.6 : 0; // the bare quill
    const t = (u - 0.2) / 0.8;
    const rise = Math.min(1, t / 0.22), round = t > 0.78 ? Math.sqrt(Math.max(0, 1 - ((t - 0.78) / 0.22) ** 2)) : 1;
    return Math.max(1.6, (side < 0 ? 3.8 : 8.5) * Math.sqrt(rise) * round);
  }, (u, v, o) => {
    const t = (u - 0.2) / 0.8;
    if (Math.abs(v) < 0.8 || u < 0.2) return t > 0.86 ? tip : FEATHER_INK.quill;
    // the barbs: thin lines slanting out from the shaft toward the tip
    const barb = ((Math.floor(u * 70 - Math.abs(v) * 0.8) % 3) + 3) % 3 === 0 && o < 0.92;
    if (t > 0.72) {
      if ((t - 0.86) ** 2 / 0.003 + (v - 3.6) ** 2 / 3.2 < 1) return FEATHER_INK.spot;
      return barb ? tipDark : tip;
    }
    if (barb) return vaneDark;
    if (v < 0) return vaneLight;
    return o > 0.6 ? vaneDark : vane;
  });
  return out;
}

/** The holed stone's inks: the stone dark to light, its speckles, its line and the glint. */
export const STONE_INK = { stone: [C.silverDark, C.silver, C.downShade], speck: C.duskLight, line: C.duskDeep, glint: C.downLight } as const;

/**
 * A sea stone with a hole worn through it (`holed-stone`, the fourth rung, *näkikivi*): a smooth grey beach stone that
 * the sea bored, the kind kept for luck. Lit from the upper left with a glint; the hole's upper rim
 * in shade, its lower rim catching the light.
 */
export function holedStone(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [stoneDark, stone, stoneLight] = STONE_INK.stone;
  const hole = { x: 33, y: 20, rx: 5.6, ry: 4.4 };
  const inHole = (x: number, y: number) => ((x + 0.5 - hole.x) / hole.rx) ** 2 + ((y + 0.5 - hole.y) / hole.ry) ** 2 <= 1;
  blob(out, { x: 28, y: 23 }, { x: 19, y: 13 }, STONE_INK.line, (u, v) => {
    if (hash(Math.round(u * 19), Math.round(v * 13)) % 13 === 0) return STONE_INK.speck;
    if (u + v * 1.2 < -0.75) return stoneLight;
    if (u + v * 1.2 > 0.7) return stoneDark;
    return stone;
  });
  // the hole: through to the slot behind; its rim shaded above and lit below
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      if (inHole(x, y)) { out.pixels[y * out.width + x] = 0; continue; }
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([ex, ey]) => inHole(x + ex!, y + ey!));
      if (!near || out.pixels[y * out.width + x] === 0) continue;
      out.pixels[y * out.width + x] = y + 0.5 < hole.y ? STONE_INK.line : y + 0.5 < hole.y + 2 ? stoneDark : stoneLight;
    }
  }
  for (const [x, y] of [[17, 16], [16, 16], [18, 16], [17, 15], [17, 17], [19, 15]] as const) out.pixels[y * out.width + x] = STONE_INK.glint;
  return out;
}

/** The ship's bell's inks: the brass dark to light, its line, the mouth's dark, the bell rope, and the light round it. */
export const BELL_INK = { brass: [C.goldDark, C.gold, C.goldLight], line: C.orangeDark, mouth: C.umberDeep, rope: { light: C.cream, dark: C.buffDark, line: C.umberDark }, light: [C.goldLight, C.downLight] } as const;

/**
 * The ship's bell (`ships-bell`, the top rung, *laevakell*: the whole song): the fisherman's treasure. A brass bell on
 * its crown loop, a raised band round its waist, flaring to a thick lip, the dark of its mouth and the clapper showing
 * under it, a white bell rope hanging from the clapper; a glint up its lit side and points of light round it, as the
 * other characters' treasures have.
 */
export function shipsBell(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [brassDark, brass, brassLight] = BELL_INK.brass;
  const cx = 26, top = 8, lip = 28;
  const halfAt = (y: number) => {
    const t = (y - top) / (lip - top);
    return 6.5 + 7 * t * t + (y >= lip - 2 ? 2 : 0);
  };
  const inside = (x: number, y: number) => y >= top && y <= lip && Math.abs(x + 0.5 - cx) <= halfAt(y) && !(y === top && Math.abs(x + 0.5 - cx) > 5);
  // the mouth under the lip: a dark half ellipse, and the clapper's ball in it
  blob(out, { x: cx, y: lip + 1 }, { x: 13, y: 3.5 }, BELL_INK.line, () => BELL_INK.mouth);
  // the bell rope: from the clapper down and away to the lower right, a knot near its end
  for (const dx of [0, 1]) rope(out, [...run([cx + dx, lip + 4], [cx + 6 + dx, 36]), ...run([cx + 7 + dx, 36], [cx + 18, 37])], BELL_INK.rope);
  blob(out, { x: cx + 18, y: 37 }, { x: 2.4, y: 2.2 }, BELL_INK.rope.line, () => BELL_INK.rope.light);
  blob(out, { x: cx + 1, y: lip + 3 }, { x: 2.6, y: 2.4 }, BELL_INK.line, () => brassDark);
  for (let y = top; y <= lip; y++) {
    for (let x = 0; x < out.width; x++) {
      if (!inside(x, y)) continue;
      const edge = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([ex, ey]) => !inside(x + ex!, y + ey!));
      const s = (x + 0.5 - cx) / halfAt(y); // -1 at the lit side, 1 at the shaded one
      let c: number = s < -0.55 ? brassLight : s > 0.35 ? brassDark : brass;
      if (s > -0.48 && s < -0.3 && y > top + 2 && y < lip - 3) c = C.downLight; // the glint running down its lit side
      if (y === top + 13 || y === top + 14) c = y === top + 13 ? (s < -0.4 ? C.downLight : brassLight) : brassDark; // the raised band
      if (y >= lip - 1) c = s < -0.3 ? brassLight : brassDark; // the lip's thick rim
      out.pixels[y * out.width + x] = edge ? BELL_INK.line : c;
    }
  }
  // the crown: a loop of brass on top
  blob(out, { x: cx, y: top - 3 }, { x: 4, y: 4 }, BELL_INK.line, (u, v) => (u * u + v * v < 0.3 ? 0 : u < 0 ? brassLight : brass));
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const d = ((x + 0.5 - cx) / 4) ** 2 + ((y + 0.5 - (top - 3)) / 4) ** 2;
    if (d < 0.3 && out.pixels[y * out.width + x] === brass) out.pixels[y * out.width + x] = 0;
  }
  // points of light round the treasure
  const [glow, spark] = BELL_INK.light;
  for (const at of [{ x: 8, y: 12 }, { x: 46, y: 9 }, { x: 47, y: 26 }] as const) {
    for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) out.pixels[(at.y + y) * out.width + at.x + x] = x === 0 && y === 0 ? spark : glow;
  }
  for (const [x, y] of [[6, 27], [41, 4], [52, 17], [13, 35]] as const) out.pixels[y * out.width + x] = glow;
  return out;
}

/** The prizes' pictures by their picture key in `content/items/items.json`. */
export const PRIZE_PICTURES: Readonly<Record<string, () => Bitmap>> = {
  'oak-leaf': oakLeaf,
  acorn,
  'golden-leaf': goldenLeaf,
  'singing-branch': singingBranch,
  'seed-of-life': seedOfLife,
  // the fisherman's five (ft_1_21.AC18)
  'net-float': netFloat,
  'net-needle': netNeedle,
  'gull-feather': gullFeather,
  'holed-stone': holedStone,
  'ships-bell': shipsBell,
  // a wanderer's keepsakes (ft_1_37); coins pile up in stacks with the count (`prizePicture`'s count, errandArt.ts)
  'copper-coin': () => coinPicture('copper'),
  'silver-coin': () => coinPicture('silver'),
  'glass-bead': glassBead,
  'brass-button': brassButton,
  'pearl-button': pearlButton,
  'pencil-stub': pencilStub,
  'blue-eggshell': blueEggshell,
  rosin,
  'lamp-prism': lampPrism,
  'tuning-fork': tuningFork,
  'signal-whistle': signalWhistle,
  'key-lamp': keyLamp,
};

/** The pictures whose look grows with how many the student holds: the coins, by their metal. */
const COUNTED: Readonly<Record<string, CoinKind>> = { 'copper-coin': 'copper', 'silver-coin': 'silver', 'errand-coin': 'errand' };

/** A wanderer's glass bead (`glass-bead`): a round bead of blue glass on its side, its hole showing, one white speck. */
function glassBead(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  blob(out, { x: 28, y: 22 }, { x: 11, y: 10 }, C.blueDark, (u, v) => (u + v < -0.8 ? C.blueLight : u + v > 0.7 ? C.blueDark : C.blue));
  blob(out, { x: 29, y: 23 }, { x: 3.5, y: 3 }, C.blueDark, () => C.night);
  for (const [x, y] of [[22, 16], [23, 16], [22, 17]] as const) out.pixels[y * out.width + x] = C.white;
  return out;
}

/** A button off the accordionist's accordion (`pearl-button`): a domed disc of mother-of-pearl with a pink and a blue shimmer, in its brass ring. */
function pearlButton(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  blob(out, { x: 28, y: 21 }, { x: 12, y: 12 }, C.orangeDark, (u, v) => (Math.hypot(u, v) > 0.8 ? (u + v < -0.3 ? C.goldLight : C.gold) : u + v < -0.75 ? C.white : u - v > 0.65 ? C.pinkLight : v - u > 0.65 ? C.blueLight : C.moonLight));
  return out;
}

/** The fiddler's rosin (`rosin`): an amber cake with a groove worn by the bow across it, in a fold of blue cloth. */
function rosin(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  blob(out, { x: 28, y: 26 }, { x: 16, y: 9 }, C.ink, (u, v) => (u + v > 0.6 ? C.blueDark : C.blue));
  blob(out, { x: 28, y: 20 }, { x: 11, y: 9 }, C.orangeDark, (u, v) => (Math.abs(v + 0.1) < 0.14 ? C.goldDark : u + v < -0.7 ? C.goldLight : u + v > 0.6 ? C.orangeDark : C.gold));
  return out;
}

/** A tuning fork (`tuning-fork`), standing: two prongs, the bend, the stem and its ball, and beside the prongs the hum they give. */
function tuningFork(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const set = (x: number, y: number, colour: number) => { out.pixels[y * out.width + x] = colour; };
  const bar = (x: number, from: number, to: number) => { for (let y = from; y <= to; y++) for (let i = 0; i < 4; i++) set(x + i, y, i === 0 ? C.white : i === 3 ? C.silverDark : C.silver); };
  bar(18, 5, 20);
  bar(28, 5, 20);
  for (let x = 18; x <= 31; x++) for (let y = 20; y <= 23; y++) if (!((x === 18 || x === 31) && y > 21)) set(x, y, y === 20 ? C.white : y === 23 ? C.silverDark : C.silver);
  bar(23, 24, 33);
  blob(out, { x: 25, y: 34 }, { x: 4, y: 3 }, C.silverDark, (u, v) => (u + v < -0.5 ? C.white : C.silver));
  for (const [x, side] of [[13, -1], [36, 1]] as const) for (let i = 0; i < 2; i++) for (let y = 7 - i; y <= 15 + i; y++) set(x + side * i * 4 + (Math.abs(y - 11) > 2 + i ? -side : 0), y, C.goldLight);
  return out;
}

/** The border guard's signal whistle (`signal-whistle`): a round brass chamber, the mouthpiece to its left with the slot the sound comes out of, and a red cord through its ring. */
function signalWhistle(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const set = (x: number, y: number, colour: number) => { out.pixels[y * out.width + x] = colour; };
  for (let i = 0; i < 17; i++) for (const [d, colour] of [[0, C.redLight], [1, C.red], [2, C.redDark]] as const) set(41 + Math.round(3 * Math.sin((16 - i) / 3)), 5 + i + d, colour);
  blob(out, { x: 39, y: 23 }, { x: 3.5, y: 3.5 }, C.orangeDark, () => C.goldDark);
  for (let x = 8; x <= 30; x++) for (let y = 12; y <= 21; y++) set(x, y, x === 8 || y === 12 || y === 21 ? C.orangeDark : y < 15 ? C.goldLight : y > 18 ? C.goldDark : C.gold);
  blob(out, { x: 30, y: 23 }, { x: 10, y: 11 }, C.orangeDark, (u, v) => (u + v < -0.7 ? C.goldLight : u + v > 0.7 ? C.goldDark : C.gold));
  for (let x = 18; x <= 23; x++) for (let y = 12; y <= 16; y++) if (x - 18 >= y - 12) set(x, y, C.night);
  blob(out, { x: 31, y: 24 }, { x: 3, y: 3 }, C.orangeDark, (u, v) => (u + v < 0 ? C.goldDark : C.gold));
  return out;
}

/**
 * The keepsake of a student who no longer needs the key light (`key-lamp`, ft_1_61 rule 6): a little brass hand lamp, its flame in a
 * round glass, a ring to carry it by, and its glow round it.
 */
function keyLamp(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const [brassDark, brass, brassLight] = BELL_INK.brass, line = BELL_INK.line, cx = 26;
  const set = (x: number, y: number, colour: number) => { out.pixels[y * out.width + x] = colour; };
  const metal = (u: number) => (u < -0.45 ? brassLight : u > 0.35 ? brassDark : brass);
  // the ring at its side
  blob(out, { x: cx + 13, y: 29 }, { x: 6, y: 5.6 }, line, () => brass);
  blob(out, { x: cx + 13, y: 29 }, { x: 3.4, y: 3 }, line, () => 0);
  // the foot: a dish, and the oil's round belly on it
  blob(out, { x: cx, y: 35 }, { x: 14, y: 4 }, line, (u, v) => (v < -0.2 ? metal(u) : brassDark));
  blob(out, { x: cx, y: 30 }, { x: 10, y: 5.6 }, line, (u, v) => (u + v > 0.75 ? brassDark : u + v < -0.5 ? brassLight : brass));
  // the glass: a globe narrowing to its chimney, the flame in it
  blob(out, { x: cx, y: 8 }, { x: 4, y: 6 }, C.blueDark, (u) => (u < -0.3 ? C.white : C.goldLight));
  blob(out, { x: cx, y: 17.5 }, { x: 8.5, y: 8 }, C.blueDark, (u, v) => (Math.hypot(u, v - 0.15) < 0.62 ? C.goldLight : u + v < -0.75 ? C.white : C.downLight));
  for (let y = 9; y <= 12; y++) for (let x = cx - 3; x <= cx + 2; x++) set(x, y, x === cx - 3 ? C.white : C.goldLight);
  for (let y = 11; y <= 23; y++) {
    const half = y < 18 ? ((y - 10) / 8) * 3 : 3 - ((y - 18) / 6) * 1.6;
    for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) set(x, y, Math.abs(x - cx) > half - 1.1 || y > 21 ? C.orange : y > 16 ? C.white : C.gold);
  }
  for (const [x, y] of [[cx - 5, 13], [cx - 6, 14], [cx - 6, 15], [cx - 6, 16]] as const) set(x, y, C.white);
  // the collar that holds the glass
  for (let y = 24; y <= 26; y++) for (let x = cx - 6; x <= cx + 5; x++) set(x, y, y === 26 || x === cx - 6 || x === cx + 5 ? line : metal((x - cx) / 6));
  // its light round it
  const [glow, spark] = BELL_INK.light;
  for (const [ax, ay] of [[11, 11], [42, 9]] as const) for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) set(ax + x, ay + y, x === 0 && y === 0 ? spark : glow);
  for (const [x, y] of [[8, 22], [44, 18], [15, 4], [37, 3]] as const) set(x, y, glow);
  return out;
}

/** A prism of the old lamp (`lamp-prism`): a bar of clear glass cut to three faces, standing on its end, the light broken into colors where it leaves it. */
function lampPrism(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  const set = (x: number, y: number, colour: number) => { out.pixels[y * out.width + x] = colour; };
  for (let y = 7; y <= 34; y++) for (let x = 17; x <= 28; x++) {
    const top = 7 + Math.abs(x - 22) / 2, foot = 34 - Math.abs(x - 22) / 2;
    if (y < top || y > foot) continue;
    const edge = x === 17 || x === 28 || y - top < 1 || foot - y < 1;
    set(x, y, edge ? C.blueDark : x === 22 ? C.white : x < 22 ? C.moonLight : (x + y) % 9 === 0 ? C.white : C.blueLight);
  }
  // the light falls on past it, one band to a color
  [C.red, C.gold, C.leafLight, C.blue].forEach((colour, band) => { for (let x = 30; x <= 42; x++) for (const d of [0, 1]) set(x, 17 + band * 2 + d + Math.floor(((x - 30) * (band + 1)) / 7), colour); });
  return out;
}

/** Half of a hatched egg (`blue-eggshell`), the birdwatcher's find: light blue with brown specks, its broken rim jagged and the dark inside showing. */
function blueEggshell(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  blob(out, { x: 28, y: 20 }, { x: 13, y: 13 }, C.blueDark, (u, v) => (u + v < -0.5 ? C.white : u + v > 0.75 ? C.blue : C.blueLight));
  for (let x = 0; x < out.width; x++) {
    const rim = 17 + [0, 2, 4, 2, 1, 3][x % 6]!;
    for (let y = 0; y < rim; y++) out.pixels[y * out.width + x] = C.clear;
    if (x >= 17 && x <= 39) for (let y = rim; y < rim + 2; y++) out.pixels[y * out.width + x] = C.moonLight;
  }
  for (const [x, y] of [[22, 25], [27, 28], [33, 25], [30, 23], [24, 29], [35, 27]] as const) out.pixels[y * out.width + x] = C.brown;
  return out;
}

/** The Tartu student's pencil (`pencil-stub`), short from a summer of notes: a yellow stick lying aslant, its point to the left, a brass ring and a rubber at its end. */
function pencilStub(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height), length = 30, half = 4;
  for (let along = 0; along < length; along++) {
    // the cone of the point: lead, then bare wood
    const wide = along < 9 ? Math.ceil((along / 9) * half) : half;
    for (let side = -wide; side <= wide; side++) {
      const colour = Math.abs(side) === wide ? C.ink : along < 3 ? C.ink : along < 9 ? C.skin : along > 25 ? C.pinkLight : along > 22 ? C.gold : side < -1 ? C.goldLight : side < 2 ? C.gold : C.orangeDark;
      out.pixels[(30 - Math.round(along / 2) + side) * out.width + 13 + along] = colour;
    }
  }
  return out;
}

/** A wanderer's brass button (`brass-button`): a round coat button of brass with a raised rim and four holes. */
function brassButton(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  blob(out, { x: 28, y: 21 }, { x: 11, y: 11 }, C.orangeDark, (u, v) => (Math.hypot(u, v) > 0.72 ? (u + v < -0.3 ? C.goldLight : C.gold) : u + v > 0.5 ? C.goldDark : C.gold));
  for (const [x, y] of [[25, 18], [31, 18], [25, 24], [31, 24]] as const) blob(out, { x, y }, { x: 1.6, y: 1.6 }, C.umberDeep, () => C.umberDeep);
  out.pixels[13 * out.width + 22] = C.white;
  return out;
}

/**
 * A thing the backpack holds with no picture of its own yet: a small bundle tied with string, so the bag shows a thing
 * and its tooltip names it. Never a stand-in for a prize the painter owes; those are listed in the feature files.
 */
export function bundlePicture(): Bitmap {
  const out = createBitmap(ITEM_SIZE.width, ITEM_SIZE.height);
  blob(out, { x: 28, y: 24 }, { x: 15, y: 11 }, C.umberDark, (u, v) => (u + v < -0.6 ? C.buffLight : u + v > 0.6 ? C.buffDark : C.buff));
  for (let y = 13; y <= 35; y++) out.pixels[y * out.width + 28] = C.redDark;
  for (let x = 13; x <= 43; x++) out.pixels[24 * out.width + x] = C.redDark;
  blob(out, { x: 28, y: 11 }, { x: 4, y: 3 }, C.umberDark, () => C.buff);
  return out;
}

/** The picture of a prize by its key, or null when the painter has not drawn it; `count` of a coin piles that many. */
export function prizePicture(key: string | undefined, count = 1): Bitmap | null {
  if (key === undefined) return null;
  // coins pile up as the student gets more of them (as MI's inventory piles its coins)
  const metal = COUNTED[key];
  if (metal && count > 1) return coinPicture(metal, count);
  const drawn = DRAWN.get(key);
  if (drawn) return drawn;
  const draw = PRIZE_PICTURES[key];
  if (!draw) return null;
  // painted once: the band asks again every time it is drawn
  const picture = draw();
  DRAWN.set(key, picture);
  return picture;
}
const DRAWN = new Map<string, Bitmap>();

/**
 * A backing (as Fate of Atlantis's inventory gives some things): a plain box of one flat colour under a thing whose own
 * colours would sink into the bag's brown lining, a little smaller than the thing so the thing reaches over its edges and
 * the two read as one object. No edge, shade or texture. Only the things in `BACKINGS` get one; the rest lie bare.
 */
export type BackingKind = 'tan';

/** A backing's one colour. */
export const BACKING_INK: Readonly<Record<BackingKind, number>> = { tan: C.buff };

/** The things that lie on a backing in the bag, by picture key, and on which: AX-3 provisional (which and which colour). */
export const BACKINGS: Readonly<Record<string, BackingKind>> = { 'singing-branch': 'tan' };

/** The backing's share of the thing's bounds on each axis: smaller than the thing, so the thing reaches over it. */
export const BACKING_SHARE = 0.8;

/** `picture` laid on a backing of `kind`: a flat box `BACKING_SHARE` of the thing's bounds round their middle, the thing drawn over it whole. */
export function onBacking(picture: Bitmap, kind: BackingKind): Bitmap {
  const { width, height } = picture;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (picture.pixels[y * width + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return picture;
  const out = createBitmap(width, height);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = ((x1 - x0) * BACKING_SHARE) / 2, hh = ((y1 - y0) * BACKING_SHARE) / 2;
  for (let y = Math.round(cy - hh); y <= Math.round(cy + hh); y++) for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) out.pixels[y * width + x] = BACKING_INK[kind];
  for (let i = 0; i < picture.pixels.length; i++) if (picture.pixels[i]) out.pixels[i] = picture.pixels[i]!;
  return out;
}

/** The light round a prize won with no token lost, from the thing outward: each ring's paint, and how much of the way round it goes; the last ones stand out as rays. */
const GLOW = [{ paint: C.cream, share: 1 }, { paint: C.goldLight, share: 1 }, { paint: C.gold, share: 0.55 }] as const;
/** How many rays the light has. */
const RAYS = 13;
/** The fewest pixels of a thing that throws light: the sparks round a treasure throw none. */
const THROWS = 40;

/** Each pixel of `picture` that belongs to a part of at least `THROWS` pixels, joined by their sides or corners. */
function solidParts(picture: Bitmap): Uint8Array {
  const { width, height, pixels } = picture, part = new Uint8Array(width * height), seen = new Uint8Array(width * height);
  pixels.forEach((p, start) => {
    if (!p || seen[start]) return;
    const found = [start];
    seen[start] = 1;
    for (const i of found) {
      const x = i % width, y = Math.floor(i / width);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
        const near = ny * width + nx;
        if (pixels[near] && !seen[near]) { seen[near] = 1; found.push(near); }
      }
    }
    if (found.length >= THROWS) for (const i of found) part[i] = 1;
  });
  return part;
}

/** A prize won with no token lost (ft_1_52 rule 5): the same picture in its own light, bright at its edge and going out in rays, with two glints. */
export function glowing(picture: Bitmap): Bitmap {
  const { width, height } = picture, out = createBitmap(width, height), solid = solidParts(picture);
  let reached = solid;
  GLOW.forEach(({ paint, share }) => {
    const next = reached.slice();
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (reached[i] || ![[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => x + dx! >= 0 && x + dx! < width && y + dy! >= 0 && y + dy! < height && reached[i + dy! * width + dx!])) continue;
      const turn = ((Math.atan2(y - height / 2, x - width / 2) / (2 * Math.PI) + 1) * RAYS) % 1;
      if (turn >= share) continue;
      next[i] = 1;
      out.pixels[i] = paint;
    }
    reached = next;
  });
  picture.pixels.forEach((p, i) => { if (p) out.pixels[i] = p; });
  // a glint where the light first meets it, at its upper left, and one across from it: beside the thing, never over it
  const lit = [...reached.keys()].filter((i) => reached[i] && !picture.pixels[i] && i % width > 2 && i % width < width - 3 && i >= 3 * width && i < width * (height - 3));
  if (lit.length === 0) return out;
  for (const by of [(i: number) => (i % width) + 2 * Math.floor(i / width), (i: number) => -(i % width) - 2 * Math.floor(i / width)]) {
    const at = lit.reduce((best, i) => (by(i) < by(best) ? i : best));
    for (const step of [0, 1, -1, 2, -2, width, -width, 2 * width, -2 * width]) if (!picture.pixels[at + step]) out.pixels[at + step] = C.white;
  }
  return out;
}

/** The picture of a thing as it lies in the open bag: its prize picture, on its backing if it has one. */
export function bagPicture(key: string | undefined, count = 1): Bitmap | null {
  const picture = prizePicture(key, count);
  const kind = key === undefined ? undefined : BACKINGS[key];
  return picture && kind ? onBacking(picture, kind) : picture;
}
