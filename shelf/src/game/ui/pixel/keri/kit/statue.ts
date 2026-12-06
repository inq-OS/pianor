import { hash2 } from '../../paint/noise';
import { runOf, type KitItem } from './kit';

/**
 * The statue at the pier's end: a woman in a long robe holding the beacon's fire pan above her head with both arms,
 * on a plinth of dressed stone (stage 2 picked silhouette A). Twice a standing figure's height to her head. Painted by
 * day only so far: the pan's fire at dusk and night, and its light on her, come with the scene (stage 4).
 * AX-3 provisional: by day the pan holds a low fire. TODO(painter, R2): the maintainer says whether it burns by day.
 */

type Pt = readonly [number, number];
/** The figure's parts as polygons, feet at (0, 0), in fine pixels; drawn back to front. */
const PARTS: readonly { name: string; poly: readonly Pt[]; folds?: readonly number[] }[] = [
  { name: 'mantle', poly: [[-11, -62], [-16, -48], [-18, -26], [-13, -28], [-9, -50]] },
  { name: 'skirt', poly: [[-9, -44], [9, -44], [13, -20], [16, -4], [20, 0], [-15, 0], [-14, -4], [-12, -20]], folds: [-0.55, -0.15, 0.25, 0.6] },
  { name: 'bodice', poly: [[-8, -44], [8, -44], [10, -58], [11, -62], [-11, -62], [-10, -58]], folds: [0.1] },
  { name: 'neck', poly: [[-2, -67], [2, -67], [2, -61], [-2, -61]] },
  { name: 'left arm', poly: [[-12, -61], [-8, -62], [-11, -74], [-12, -87], [-16, -87], [-16, -74]] },
  { name: 'right arm', poly: [[12, -61], [8, -62], [11, -74], [12, -87], [16, -87], [16, -74]] },
  { name: 'head', poly: ellipse(0, -71.5, 6, 6.8) },
];
/** The wreath (a lillepärg) on her hair: a band of leaves round the head, bumpy on top, with flowers on it. */
const WREATH: readonly Pt[] = [[-7, -74], [-7.5, -76.5], [-5, -78], [-3, -77.5], [-1, -78.5], [1, -78.5], [3, -77.5], [5, -78], [7.5, -76.5], [7, -74], [0, -75]];
const FLOWERS: readonly Pt[] = [[-6, -76], [-3, -77], [1, -78], [4, -77], [6, -75]];
/** The iron rungs to climb her, from the plinth's foot to her raised arm: [x, y] of each rung's middle, feet at (0, 0), lowest first. */
const RUNGS: readonly Pt[] = [[-13, 21], [-13, 15], [-13, 9], [-13, 3], [-10, -6], [-11, -13], [-12, -20], [-12, -27], [-11, -34], [-10, -41], [-12, -48], [-13, -55], [-14, -62], [-14, -69], [-14, -76]];
/** The rungs missing until a character puts them back (from the bottom, counted from 0). */
const GAP = new Set([6, 7, 8, 9]);
const PAN: readonly Pt[] = [[-22, -88], [22, -88], [18, -83], [8, -80], [-8, -80], [-18, -83]];

function ellipse(cx: number, cy: number, rx: number, ry: number): Pt[] {
  return Array.from({ length: 24 }, (_, i) => [cx + rx * Math.cos((i / 24) * Math.PI * 2), cy + ry * Math.sin((i / 24) * Math.PI * 2)] as const);
}

/** The pixels inside a polygon (centres, even-odd), as rows: row -> [from, to] columns. */
function rowsOf(poly: readonly Pt[]): Map<number, [number, number]> {
  const rows = new Map<number, [number, number]>();
  const ys = poly.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const yc = y + 0.5, xs: number[] = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]!;
      if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    });
    if (xs.length < 2) continue;
    const from = Math.ceil(Math.min(...xs) - 0.5), to = Math.floor(Math.max(...xs) - 0.5);
    if (to >= from) rows.set(y, [from, to]);
  }
  return rows;
}

export interface StatueOptions {
  /** Whether the pan holds its fire. */
  fire: boolean;
  /** The climb: `gap` with some rungs missing (only their holes), `mended` with all in place. */
  rungs: 'gap' | 'mended';
}

export const statue: KitItem<StatueOptions> = {
  id: 'stones/statue',
  family: 'stones',
  about: 'the pier\'s statue: a robed woman of pale stone holding the beacon\'s fire pan over her head, on a plinth',
  state: 'candidate',
  model: 'proposed for the harbour\'s pier end (statue stage 2, silhouette A)',
  note: 'stones.md',
  atlas: 'statue, stone, monument',
  uses: ['stone', 'shingle', 'ember'],
  options: { fire: true, rungs: 'gap' },
  variants: { burning: {}, mended: { rungs: 'mended' }, 'no-fire': { fire: false } },
  box: () => ({ left: 28, right: 28, up: 24 + 106, down: 0 }),
  paint(b, cx, foot, o, seed) {
    const stone = runOf(b.fine, 'stone', statue.id), iron = runOf(b.fine, 'shingle', statue.id);
    const tone = (k: number) => stone[Math.max(0, Math.min(stone.length - 1, Math.round(k * (stone.length - 1))))]!;
    const lit = -Math.sign(b.side || -1); // +1 when the light comes from the left
    // the plinth: a step, a block of dressed stone, a cap that overhangs; lit top, the shade side dark, a chipped corner
    const block = (x0: number, x1: number, y0: number, y1: number, face: number) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / (x1 - x0);
        const shade = lit > 0 ? u > 0.82 : u < 0.18;
        b.put(cx + x, foot + y, y === y0 ? tone(face + 0.25) : y === y1 ? tone(0.12) : shade ? tone(face - 0.25) : tone(face));
      }
    };
    block(-25, 25, -4, -1, 0.5);
    block(-20, 20, -19, -5, 0.55);
    for (const [y, x0, x1] of [[-14, -19, 19], [-9, -19, 19]] as const) for (let x = x0; x <= x1; x++) if (hash2(x, y, seed) > 0.15) b.put(cx + x, foot + y, tone(0.3));
    for (const [x, y0, y1] of [[-6, -18, -15], [9, -13, -10], [-11, -8, -5]] as const) for (let y = y0; y <= y1; y++) b.put(cx + x, foot + y, tone(0.3));
    block(-23, 23, -23, -20, 0.6);
    b.put(cx - 23, foot - 20, tone(0.2)); b.put(cx - 22, foot - 20, tone(0.3)); // a chipped corner
    // the figure: each part lit as a rounded thing from the light's side in flat bands, a dark edge on its shade side
    // and below, a pale rim where its top meets the light, folds of the robe as dark seams that run down to the hem
    const top = foot - 24;
    for (const part of PARTS) {
      const rows = rowsOf(part.poly);
      const inside = (x: number, y: number) => { const r = rows.get(y); return !!r && x >= r[0] && x <= r[1]; };
      for (const [y, [from, to]] of rows) for (let x = from; x <= to; x++) {
        const mid = (from + to) / 2, half = (to - from) / 2 + 0.5;
        const u = (x - mid) / half;
        let k = 0.5 + 0.42 * -u * lit;
        if (part.folds?.some((f) => Math.abs(u - f - 0.04 * Math.sin(y * 0.3)) < 0.5 / half)) k -= 0.25;
        k = Math.round(k * 4) / 4 * 0.6 + 0.3;
        if (!inside(x, y - 1) && lit * u <= 0.2) k = 0.92;
        if (!inside(x + lit, y) || !inside(x, y + 1)) k = 0.2;
        b.put(cx + x, top + y, tone(k));
      }
    }
    // the wreath: carved leaves in the stone, lit on top, small flowers standing out pale
    for (const [y, [from, to]] of rowsOf(WREATH)) for (let x = from; x <= to; x++) b.put(cx + x, top + y, tone(y <= -78 ? 0.85 : (x * lit < 0 ? 0.6 : 0.4)));
    for (const [x, y] of FLOWERS) b.put(cx + x, top + y, tone(0.98));
    // the rungs: iron staples, each a bar of four with a dark hole at each end; a missing one leaves only its holes
    RUNGS.forEach(([x, y], i) => {
      const row = y > 0 ? foot - (24 - y) : top + y;
      b.put(cx + x - 2, row, b.run.ink); b.put(cx + x + 2, row, b.run.ink);
      if (o.rungs === 'gap' && GAP.has(i)) return;
      for (let dx = -2; dx <= 2; dx++) b.put(cx + x + dx, row - 1, iron[Math.floor((iron.length - 1) * (dx * lit < 0 ? 0.9 : 0.7))]!);
      for (let dx = -1; dx <= 1; dx++) b.put(cx + x + dx, row, iron[Math.floor((iron.length - 1) * 0.3)]!);
      for (let dx = -1; dx <= 2; dx++) b.put(cx + x + dx, row + 1, tone(0.2));
    });
    // the pan: black iron, its rim lit in a line, a rivet or two on its band
    for (const [y, [from, to]] of rowsOf(PAN)) for (let x = from; x <= to; x++) {
      const rim = y === -88, band = y === -85 && (x === -12 || x === 4);
      b.put(cx + x, top + y, rim ? iron[Math.floor(iron.length * 0.6)]! : band ? iron[Math.floor(iron.length * 0.4)]! : y >= -82 ? b.run.ink : iron[0]!);
    }
    if (!o.fire) return;
    // a low fire by day: tongues all leaning with the wind, a pale heart
    const ember = runOf(b.run, 'ember', statue.id);
    const tongues: readonly [number, number][] = [[-14, 7], [-7, 12], [0, 15], [7, 11], [13, 8], [-2, 9]];
    tongues.forEach(([x0, h], i) => {
      for (let dy = 0; dy < h; dy++) {
        const w = Math.max(0, Math.round(3.2 * (1 - dy / h)));
        const xc = x0 - Math.round(dy * 0.45);
        for (let dx = -w; dx <= w; dx++) b.put(cx + xc + dx, top - 89 - dy, dy < h * 0.45 && Math.abs(dx) < w ? ember[4]! : dy < h * 0.75 ? ember[3]! : ember[2]!);
      }
      if (hash2(i, seed, 41) > 0.5) b.put(cx + x0 - Math.round(h * 0.6), top - 90 - h - 2, ember[4]!);
    });
  },
};
