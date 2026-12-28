import { MAP_MAIN } from '../../../../core/layout/keriMap.ts';
import { add, cross, dot, norm, sub, type V3, type View } from '../paint/stage.ts';
import { fbm, noise2 } from '../paint/noise.ts';

/**
 * The island's top half as the travel map draws it (`mapTopPicture.ts`): a caricature in map metres, x to the east and z
 * to the north, the lighthouse near the middle and drawn twice its size. The viewer hangs in the air west of the
 * island and looks east, so north is on the left. Everything here is numbers: the shore, the lie of the land, the ways and
 * where each place stands. The far shore behind the village is broader than on the real island, and the tail (Kagusäär,
 * cobbles and shingle) leaves the shore steeply and bends to the right under the water.
 */

export type Flat = readonly [x: number, z: number];

/** The drawn shore, round the whole island; its western end lies behind the viewer. */
const COAST: readonly Flat[] = [
  [88, -128], [85, -120], [81, -90], [79, -86], [72, -81], [38, -86], [35, -90], [29, -110], [20, -112], [14, -119], [8, -121], [4, -118], [-7, -102],
  [-20, -91], [-26, -88], [-32, -80], [-41, -76], [-48, -70], [-58, -69], [-63, -60], [-70, -54], [-76, -56], [-80, -55], [-85, -46], [-90, -41],
  [-96, -38], [-106, -40], [-106, -37], [-102, -34], [-103, -30], [-106, -28], [-108, -35], [-112, -35], [-114, -28], [-120, -18], [-127, -12],
  [-131, -4], [-136, 1], [-168, 5], [-186, 3], [-192, 4], [-204, -5], [-210, -4], [-214, -7], [-218, -6], [-218, -1], [-210, 1], [-206, 6], [-206, 10],
  [-208, 14], [-212, 17], [-220, 19], [-226, 26], [-236, 30], [-252, 43], [-255, 46], [-258, 58], [-262, 60], [-268, 59], [-270, 61], [-274, 76],
  [-286, 85], [-292, 84], [-292, 86], [-288, 88], [-284, 96], [-286, 99], [-288, 99], [-292, 92], [-299, 98], [-296, 106], [-299, 112], [-305, 118],
  [-311, 138], [-316, 144], [-314, 146], [-310, 145], [-304, 140], [-266, 141], [-254, 139], [-248, 136], [-236, 143], [-222, 140], [-214, 141],
  [-210, 139], [-200, 131], [-186, 134], [-172, 132], [-169, 130], [-166, 124], [-156, 120], [-148, 125], [-140, 123], [-134, 126], [-126, 127],
  [-114, 116], [-96, 120], [-80, 136], [-77, 142], [-74, 145], [-68, 146], [-62, 151], [-48, 154], [-44, 152], [-40, 145], [-32, 139], [-24, 140],
  [0, 129], [10, 128], [20, 122], [28, 126], [52, 126], [78, 139], [86, 136], [96, 138], [104, 135], [115, 138], [121, 132], [122, 120], [126, 118],
  [134, 118], [137, 114], [139, 90], [138, 87], [136, 87], [132, 91], [132, 88], [138, 56], [138, 48], [144, 36], [174, 22], [190, 9], [222, -2],
  [246, -20], [263, -38], [269, -50], [267, -56], [254, -79], [236, -88], [230, -89], [226, -88], [210, -80], [192, -75], [176, -67], [166, -70],
  [158, -76], [172, -87], [212, -101], [240, -119], [245, -124], [244, -126], [230, -120], [220, -114], [190, -106], [180, -106], [139, -92],
  [128, -84], [118, -80], [102, -82], [96, -84], [89, -102], [93, -124], [90, -128],
];

const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How far a point lies from a line of points, and how far along it the nearest place is. */
export function lineAt(line: readonly Flat[], x: number, z: number, closed = false): { off: number; along: number; side: number } {
  let best = Infinity, along = 0, run = 0, side = 0;
  for (let i = closed ? 0 : 1, j = closed ? line.length - 1 : 0; i < line.length; j = i++) {
    const [ax, az] = line[j]!, [bx, bz] = line[i]!, dx = bx - ax, dz = bz - az, long = Math.hypot(dx, dz) || 1e-6;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (long * long))), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
    if (d < best) { best = d; along = run + long * t; side = dx * (z - az) - dz * (x - ax); }
    run += long;
  }
  return { off: Math.sqrt(best), along, side: Math.sign(side) };
}

const within = (line: readonly Flat[], x: number, z: number): boolean => {
  let odd = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [ax, az] = line[i]!, [bx, bz] = line[j]!;
    if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) odd = !odd;
  }
  return odd;
};

/** The part of the world the picture shows, told on a grid of two metres. */
const GRID = { x0: -240, z0: -190, w: 276, h: 196, step: 2 } as const;
let shoreGrid: Float32Array | null = null;
function gridOf(): Float32Array {
  if (shoreGrid) return shoreGrid;
  const out = new Float32Array(GRID.w * GRID.h);
  for (let j = 0; j < GRID.h; j++) for (let i = 0; i < GRID.w; i++) {
    const x = GRID.x0 + i * GRID.step, z = GRID.z0 + j * GRID.step;
    out[j * GRID.w + i] = lineAt(COAST, x, z, true).off * (within(COAST, x, z) ? 1 : -1);
  }
  return (shoreGrid = out);
}
/** Metres from the shore: above 0 on land, below 0 at sea. */
export function inland(x: number, z: number): number {
  const g = gridOf(), u = Math.max(0, Math.min(GRID.w - 1.001, (x - GRID.x0) / GRID.step)), v = Math.max(0, Math.min(GRID.h - 1.001, (z - GRID.z0) / GRID.step));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (p: number, q: number): number => g[(j + q) * GRID.w + i + p]!;
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}
/** The nearest place on the shore, told by the metres walked along it: the bank's slabs keep to it. */
export const alongShore = (x: number, z: number): number => lineAt(COAST, x, z, true).along;

/** Where each place stands. */
export const SPOT = {
  light: [11, 31.5], plaza: [43, -14], crossroads: [-77, 50], signpost: [-60, 11.5], knoll: [-75, -17], docks: [-112.5, 144.4], jetty: [-124, 121], memorial: [-24, 50],
  well: [-84, 29], statue: [98, -130.7], fire: [-84, -12], pine: [-67, -35],
} as const satisfies Record<string, Flat>;

/** What a way is: Keri's old concrete slabs, a trodden trail, or the boats' slip (rails over trodden ground, `mapTopThings.ts`). */
export type WayKind = 'slabs' | 'trail' | 'slip';
/** Half a way round the lighthouse, as an arc of the ring at 22 metres: the side building stands against the tower where the ring is open. */
const ring = (from: number, to: number): Flat[] => Array.from({ length: 28 }, (_, i): Flat => { const a = ((from + ((to - from) * i) / 27) * Math.PI) / 180; return [11 + 22 * Math.cos(a), 31.5 + 22 * Math.sin(a)]; });
/** From the boat shack's gable down into the bay behind the pier. */
export const SLIP: readonly Flat[] = [[17.5, -55], [24, -66], [32, -77], [41, -90], [46, -99]];
/** From the pier, where the boats come in, past the boat shed's back to the plaza. */
const ROAD: readonly Flat[] = [[80, -72], [79, -60], [75, -46], [69, -33], [60, -22]];
const ROAD_LONG = ROAD.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - ROAD[i]![0], z - ROAD[i]![1]), 0);
/** The ways, each with its half width in metres. */
export const WAYS: readonly { kind: WayKind; half: number; line: readonly Flat[] }[] = [
  { kind: 'slabs', half: 2.7, line: [[-225, 46], [-185, 45], [-155, 46], [-134, 49], [-122, 53], [-106, 50], [-92, 46], [-73, 40], [-56, 32], [-40, 26], [-14, 15], [0, 12], [9, 6.6], [10.3, -11.7], [11.8, -30]] },
  { kind: 'slabs', half: 2.6, line: [[-92, 46], [-80, 54], [-68, 62], [-57, 75], [-51, 88], [-36, 99]] },
  { kind: 'trail', half: 1.7, line: [[-120, 54], [-115, 66], [-117, 78], [-124, 88], [-130, 97], [-131, 108], [-127, 117], [-123, 122]] },
  { kind: 'slabs', half: 2.2, line: [[9, 6.6], [18, -2], [31, -12]] },
  // round the back of the tower and of the building that leans on it, to the plaza
  { kind: 'slabs', half: 2.2, line: [...ring(-95, -352), [47, 30], [58, 21], [61, 8], [55, -2]] },
  { kind: 'slip', half: 4.2, line: SLIP },
  { kind: 'slabs', half: 3.6, line: ROAD },
];
/** How far a point lies outside the nearest way's edge, in metres (below 0 on it), its edges worn. */
export function offWay(x: number, z: number): number {
  let best = Infinity;
  for (const way of WAYS) best = Math.min(best, lineAt(way.line, x, z).off - way.half * (way.kind === 'trail' ? 0.55 + 0.9 * noise2(x / 8, z / 8, 617) : 1));
  return best + 1.3 * (noise2(x / 5, z / 5, 611) - 0.5);
}
/** The nearest way: what it is, and how far along it the point lies in metres (its slabs lie across it). */
export function wayAt(x: number, z: number): { kind: WayKind; along: number } {
  let best = Infinity, along = 0, kind: WayKind = 'slabs';
  for (const way of WAYS) { const q = lineAt(way.line, x, z); if (q.off - way.half < best) { best = q.off - way.half; ({ along } = q); ({ kind } = way); } }
  return { kind, along };
}
/** The paved plaza: 0 in its middle, 1 at its edge. */
export const PAVED = { x: 18.5, z: 15 } as const;
export const onPlaza = (x: number, z: number): number => Math.hypot((x - SPOT.plaza[0]) / PAVED.x, (z - SPOT.plaza[1]) / PAVED.z);

/** The tail: its course and how wide the pale water over it is. */
export const TAIL: readonly (readonly [x: number, z: number, half: number])[] = [
  [139, -80, 15], [173, -96, 14], [209, -106, 13], [237, -120, 13], [268, -141, 14], [300, -162, 16], [345, -189, 19], [392, -225, 23], [422, -265, 27], [436, -306, 30], [434, -347, 32], [420, -400, 34],
];

/** How wide the beach is here, before the bank. */
export const beach = (x: number, z: number): number => 3.5 + 13 * fbm(x / 52 + 4, z / 52, 2, 612) ** 1.6;
/** How high the bank stands and how far inland it takes to climb. */
const BANK = 8, CLIMB = 4.5;
interface Swell { at: Flat; round: number; high: number }
const SWELLS: readonly Swell[] = [
  { at: SPOT.light, round: 44, high: 6 }, { at: [-70, -24], round: 34, high: 11 }, { at: [-196, 67], round: 45, high: 5 }, { at: [150, -30], round: 60, high: 13 },
  { at: [-38, 78], round: 26, high: 7 }, { at: [70, 80], round: 46, high: 11 }, { at: [205, -50], round: 34, high: 7 },
  // a dip before the way to the docks, so that it is seen all along
  // and the ground cut away for the boats' slip
  { at: [32, -76], round: 20, high: -7 },
  { at: [-148, 102], round: 27, high: -12 },
];
/** Three backs of the land, long and low, each with a sunny and a shaded flank. */
const RIDGES: readonly { line: readonly Flat[]; wide: number; high: number }[] = [
  { line: [[-62, 8], [-44, 2], [-30, -14], [-34, -34]], wide: 10, high: 9 },
  { line: [[-44, 76], [-14, 84], [14, 74], [44, 84]], wide: 12, high: 10 },
  { line: [[104, 50], [128, 10], [166, -18], [214, -46]], wide: 13, high: 12 },
  { line: [[-140, 14], [-116, 24], [-104, 14]], wide: 9, high: 7 },
];
/** The land's height in metres over the sea. */
export function landHeight(x: number, z: number): number {
  const d = inland(x, z);
  if (d <= 0) return Math.max(-3, d);
  const k = beach(x, z), inner = smooth(k + CLIMB, k + 34, d), flat = smooth(0.9, 1.7, onPlaza(x, z)) * smooth(17, 34, Math.hypot(x - SPOT.light[0], z - SPOT.light[1]));
  let h = Math.min(2, 0.4 * d) + BANK * smooth(k, k + CLIMB, d) * (0.75 + 0.5 * noise2(x / 40, z / 40, 613));
  for (const q of SWELLS) h += q.high * Math.exp(-1.4 * (((x - q.at[0]) / q.round) ** 2 + ((z - q.at[1]) / q.round) ** 2)) * inner;
  // the island's own swells: long backs that lie across the view, so their far sides fall into shade
  for (const q of RIDGES) h += q.high * Math.exp(-((lineAt(q.line, x, z).off / q.wide) ** 2)) * inner * (0.8 + 0.4 * noise2(x / 11, z / 11, 616));
  h += inner * smooth(-2, 16, offWay(x, z)) * (0.25 + 0.75 * flat) * (13 * (fbm(x / 46, z / 62, 2, 614) - 0.5) + 6 * (noise2(x / 15, z / 21, 615) - 0.5));
  // the plaza lies level, tipped a little to the viewer so that all of it is seen
  const level = smooth(1.75, 1.02, onPlaza(x, z));
  // the boats' slip runs down through the bank in a cutting, wider on the viewer's side so that it is seen to the water
  const cut = lineAt(SLIP, x, z), open = smooth(cut.side > 0 ? 13 : 40, 6, cut.off);
  if (open > 0) h += open * (Math.min(h, 14.5 * Math.max(0, 1 - cut.along / 45) + 0.4 + 0.03 * cut.off) - h);
  // the road up from the pier climbs evenly to the plaza, with no hump before it that would hide it
  const road = lineAt(ROAD, x, z), even = smooth(12, 5, road.off);
  if (even > 0) h += even * (5 + (14.4 * road.along) / ROAD_LONG - h);
  return h * (1 - level) + (17 + 0.16 * (x - SPOT.plaza[0])) * level;
}
/** On the bank: 0 at its foot, 1 at its brow; below 0 the beach, above 1 the turf. */
export const upBank = (x: number, z: number, d = inland(x, z)): number => (d - beach(x, z)) / CLIMB;
export const onLand = ([x, z]: Flat, up = 0): V3 => [x, Math.max(0, landHeight(x, z)) + up, z];

// ---- the viewer

const EYE: V3 = [-419.7, 212, 40.7];
/** Beyond this the world bends away like a globe, so the sea ends in a bowed line near the picture's top. */
const BEND = { from: 900, round: 10000 } as const;
export function bent([x, y, z]: V3): V3 {
  const d = Math.hypot(x - EYE[0], z - EYE[2]) - BEND.from;
  return d > 0 ? [x, y - (d * d) / BEND.round, z] : [x, y, z];
}
export const MAP_VIEW: View = (() => {
  const ahead = norm(sub([0, 0, 26], EYE)), right = norm(cross([0, 1, 0], ahead));
  return { eye: EYE, ahead, right, up: cross(ahead, right), k: 718.7, cx: MAP_MAIN.w / 2, cy: 230.1 };
})();
/** The sea's place seen at a pixel's look, or null for the sky. */
export function seaAt(look: V3): { x: number; z: number; far: number } | null {
  const flat = Math.hypot(look[0], look[2]), m = look[1] / flat;
  let s = m < 0 ? -EYE[1] / m : Infinity;
  if (s > BEND.from) {
    const b = m - (2 * BEND.from) / BEND.round, q = b * b - (4 * (EYE[1] + BEND.from ** 2 / BEND.round)) / BEND.round;
    if (q < 0 || b > 0) return null;
    s = ((-b - Math.sqrt(q)) * BEND.round) / 2;
  }
  const p: V3 = [EYE[0] + (look[0] / flat) * s, 0, EYE[2] + (look[2] / flat) * s];
  return { x: p[0], z: p[2], far: dot(sub(bent(p), EYE), MAP_VIEW.ahead) };
}
/** Toward the sun: in the south, so shadows fall to the left, across the view. */
export const SUN: V3 = norm(add([-0.13, 0, -0.99], [0, 0.72, 0]));
