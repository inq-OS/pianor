import { clamp01 } from '../paint/ease.ts';
import { fbm, noise2 } from '../paint/noise.ts';

/**
 * The fisherman's rowing boat seen from its bow (`docs/keri/scene-docks.md`): the same tarred, clinker-built boat as
 * `rowBoat.ts` paints from the side, here small and moored nose first toward the viewer. Its planks are laid over the
 * hull's shape as the eye sees it, each in a few flat tones with a lit lower edge; nearly empty, only its oars lie in it.
 */

type Put = (x: number, y: number, colour: number) => void;
/** A place: metres to the right of its stern, over the water, and away from its stern toward the bow. */
type Spot = readonly [number, number, number];

/** How the picture sees the boat's water: the horizon's row, the eye over the water in metres, the pixels per metre at one metre, the column straight ahead. */
export interface BowLens { horizon: number; eye: number; k: number; middle: number }
export interface BowBoat {
  /** Where the stem meets the water: its column and its row. */
  x: number;
  y: number;
  /** Its length and its beam in metres, and how far it is turned from pointing straight at the viewer, in degrees (over 0: the stern to the right). */
  long: number;
  beam: number;
  turn: number;
}
/** Its runs of the palette, dark to light. */
export interface BowRuns { hull: readonly number[]; inside: readonly number[]; rail: readonly number[]; sea: readonly number[]; rope: readonly number[]; ink: number }

const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;

/** The rail's height and the hull's half beam (a share of the whole) at `t` from the stern (0) to the bow (1): a banana, full in the middle, sharp at the bow. */
const sheer = (t: number): number => 0.47 + 0.36 * t ** 2.6 + 0.2 * (1 - t) ** 2.4;
const half = (t: number): number => Math.sqrt(clamp01(1 - ((t - 0.42) / 0.585) ** 2)) ** 0.85 - 0.3 * (1 - t) ** 3;
const PLANKS = 5;

/** Lays a pixel of a thing at a spot of the boat; `kind` tells the things apart, `nearer` lifts it toward the viewer by so many metres. */
type Lay = (p: Spot, colour: number, kind: number, nearer?: number) => void;
const HULL = 1, INSIDE = 2, THWART = 3, RAIL = 4, STEM = 5, OAR = 6;

/** The hull's skin at `t` along it and `h` from the water (0) to the rail (1), on one side. */
function skin(boat: BowBoat, t: number, h: number, side: number): Spot {
  const out = half(t) * (boat.beam / 2) * (0.5 + 0.5 * Math.sin(clamp01(h) * 1.5) ** 0.8), rake = 0.34 * t ** 8 * h - 0.12 * (1 - t) ** 6 * h;
  return [side * out, -0.04 + h * (sheer(t) + 0.04), boat.long * t + rake];
}

/** Its sides: outside tarred strakes, a dark line under each lap and the lit edge over it, the side toward the light warmer; inside the same planks in the shade, with ribs. */
function layHull(lay: Lay, boat: BowBoat, runs: BowRuns): void {
  for (const side of [-1, 1]) for (let t = 0; t <= 1; t += 0.0022) for (let h = 0; h <= 1; h += 0.006) {
    const p = skin(boat, t, h, side), plank = (1 - h) * PLANKS, n = Math.floor(plank), f = plank - n, light = side > 0 ? 0.44 : 0.2;
    lay(p, of(runs.hull, h < 0.1 ? 0.05 : f > 0.84 ? 0 : f > 0.62 ? light + 0.24 : light + 0.2 * (fbm(t * 9, n * 3, 2, 151) - 0.5) - 0.03 * n), HULL);
    if (h > 0.22) lay([p[0] * 0.93, p[1], p[2] - 0.03], of(runs.inside, Math.round(t * 60) % 7 === 0 ? 0.62 : f > 0.8 ? 0.12 : side < 0 ? 0.42 : 0.26), INSIDE, -0.01);
  }
  // the stem: one thick upright timber the planks run into
  for (let h = 0; h <= 1.05; h += 0.004) for (let s = -1; s <= 1; s += 0.1) { const [, y, z] = skin(boat, 1, h, 1); lay([s * 0.045, y, z + 0.05], of(runs.hull, h > 1.02 ? 0.9 : s > 0.1 ? 0.78 : 0.4), STEM, 0.1); }
}

/** What lies inside: the bottom boards, the flat stern, two thwarts, the little deck at the bow. */
function layInside(lay: Lay, boat: BowBoat, runs: BowRuns): void {
  for (let s = -1; s <= 1; s += 0.01) {
    for (let t = 0.04; t < 0.95; t += 0.003) lay([s * half(t) * boat.beam * 0.42, 0.14, boat.long * t], of(runs.inside, 0.16), INSIDE);
    for (let h = 0; h <= 1; h += 0.012) lay([s * half(0) * boat.beam * 0.5, h * sheer(0), 0.02], of(runs.inside, Math.floor(h * 4.99) % 2 ? 0.5 : 0.4), INSIDE);
    for (const [t, deep] of [[0.16, 0.3], [0.5, 0.26]] as const) {
      const across = s * half(t) * boat.beam * 0.46;
      for (let d = 0; d <= 1; d += 0.04) lay([across, sheer(t) - 0.13, boat.long * t + d * deep], of(runs.inside, 0.86 - 0.1 * noise2(s * 9, t * 40, 152)), THWART);
      for (let k = 0; k < 4; k++) lay([across, sheer(t) - 0.14 - k * 0.012, boat.long * t + deep], of(runs.inside, 0.3), THWART);
    }
    for (let t = 0.84; t < 0.995; t += 0.003) lay([s * half(t) * boat.beam * 0.47, sheer(t) - 0.03, boat.long * t + 0.2 * t ** 8], of(runs.inside, 0.66 + 0.14 * Math.round(noise2(s * 6, t * 9, 153))), THWART);
  }
}

/** The rail all round, pale on top, and the oars laid along the thwarts with their blades out past the stern. */
function layRail(lay: Lay, boat: BowBoat, runs: BowRuns): void {
  for (const side of [-1, 1]) for (let t = 0; t <= 1; t += 0.0015) for (let w = -1; w <= 1; w += 0.2) for (const drop of [0, 0.03, 0.06]) {
    const [x, y, z] = skin(boat, t, 1, side);
    lay([x + side * w * 0.035, y + 0.02 - drop, z], of(runs.rail, drop > 0.02 ? 0.35 : side > 0 ? 0.95 : 0.74), RAIL, 0.04);
  }
  for (let s = -1; s <= 1; s += 0.01) lay([s * half(0) * boat.beam * 0.5, sheer(0) + 0.02, 0], of(runs.rail, 0.74), RAIL, 0.04);
  for (const [a, b] of [[[-0.2, 0.62, 0.7], [-0.5, 0.92, -0.05]], [[0.02, 0.63, 0.74], [0.3, 0.94, -0.05]]] as const) for (let t = 0; t <= 1; t += 0.002) {
    const at = (j: 0 | 1 | 2): number => a[j] + (b[j] - a[j]) * t, wide = t > 0.76 ? 0.075 : 0.022;
    for (let s = -1; s <= 1; s += 0.2) lay([at(0) + s * wide, at(1), at(2) * boat.long], of(runs.rope, s < -0.2 ? 0.86 : 0.6), OAR, 0.08);
  }
}

/** Its dark on the water under `line` (the row where the water meets it, by column), in level dabs that part as they come nearer. */
function layShade(put: Put, line: ReadonlyMap<number, number>, runs: BowRuns): void {
  const wet = [...line.keys()], w0 = Math.min(...wet), w1 = Math.max(...wet), middle = (w0 + w1) / 2;
  for (let x = w0 - 5; x <= w1 + 5; x++) for (let d = -1; d < 17; d++) {
    const y = line.get(Math.max(w0, Math.min(w1, x)))! + d, gap = noise2(x / 9, y / 1.6, 154), out = Math.abs(x - middle) / (w1 - middle);
    if (out > 1.18 - 0.04 * d || gap < 0.2 + 0.036 * d) continue;
    put(x, y, d < 2 ? of(runs.hull, 0) : gap > 0.62 ? of(runs.hull, 0.12) : of(runs.sea, 0.06));
  }
}

/** Paints it; returns where its mooring ring is, on the stem under the rail. */
export function paintBowBoat(put: Put, lens: BowLens, boat: BowBoat, runs: BowRuns): { x: number; y: number } {
  const away = (lens.eye * lens.k) / (boat.y - lens.horizon), across = ((boat.x - lens.middle) * away) / lens.k;
  // the way from the bow to the stern: along the line of sight, turned
  const angle = Math.atan2(across, away) + (boat.turn * Math.PI) / 180, back = [Math.sin(angle), Math.cos(angle)] as const;
  const seen = ([side, up, on]: Spot): readonly [number, number, number] => {
    const far = boat.long - on, x = across + back[0] * far + back[1] * side, z = away + back[1] * far - back[0] * side;
    return [lens.middle + (lens.k * x) / z, lens.horizon + (lens.k * (lens.eye - up)) / z, z];
  };
  const KEY = 4096, laid = new Map<number, { z: number; colour: number; kind: number }>();
  const lay: Lay = (p, colour, kind, nearer = 0) => {
    const [x, y, far] = seen(p), key = Math.floor(y) * KEY + Math.floor(x), z = far - nearer;
    if (z < (laid.get(key)?.z ?? Infinity)) laid.set(key, { z, colour, kind });
  };
  layHull(lay, boat, runs);
  layInside(lay, boat, runs);
  layRail(lay, boat, runs);

  // where the water meets it, column by column, round the nearer side of the hull
  const line = new Map<number, number>();
  for (const side of [-1, 1]) for (let t = 0; t <= 1; t += 0.002) { const [x, y] = seen(skin(boat, t, 0, side)), c = Math.floor(x); line.set(c, Math.max(line.get(c) ?? 0, Math.floor(y))); }
  layShade(put, line, runs);
  for (const [key, { z, colour, kind }] of laid) {
    // an ink line round the whole, a dark cut where a nearer thing lies over a further one
    const cut = [key - 1, key + 1, key - KEY, key + KEY].some((k) => { const by = laid.get(k); return !by || (kind < RAIL && by.z < z - 0.3); });
    put(key % KEY, Math.floor(key / KEY), !cut ? colour : kind === OAR ? of(runs.rope, 0.2) : kind === RAIL ? of(runs.rail, 0.2) : runs.ink);
  }
  for (const [x, y] of line) if (noise2(x / 4, 8, 155) > 0.52 && !laid.has((y + 1) * KEY + x)) put(x, y + 1, of(runs.sea, 0.9));
  const [rx, ry] = seen([0, sheer(1) - 0.16, boat.long + 0.3]);
  return { x: Math.round(rx), y: Math.round(ry) };
}
