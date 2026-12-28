import { add, mul, norm, type Build, type V3 } from '../paint/stage.ts';
import { corner, type Flat } from './plazaBuild.ts';

/**
 * The growth in the worshipper's chalice (`pierPan.ts`), ornament and hidden ladder in one. Nothing of it is set on the chalice: the
 * chalice itself is cast as a plant. Ribs rise from the edge of the foot, twist round the stem as its own ridges, open over the vase and
 * run on in the same spiral under the pan, till each ends in a blossom that sits on its edge, half of it past the iron. Where a rib swells a leaf grows out of it, flat on the iron,
 * only its tip lifted: a step for a toe. Under the pan, where nobody can stand, the ribs stand off the iron between two leaves, so
 * that a hand closes round them.
 */

/** How many ribs; how fast they wind on the stem and under the pan (the turn for each metre along the iron, times how thick the chalice is there); how thick they are on the stem and under the pan. */
const RIBS = 5, WINDS = 1.2, OPENS = 2.3, SLIM = 0.05, THICK = 0.07;
/** The parts of the mesh, for its painter. */
export const RIB = 1, LEAF = 2, SLOT = 3, PETAL = 4, HEART = 5;
/** What grows out of each rib, and where: how far along the outline from its end, in metres, and how large. */
export interface Growth { leaves: readonly (readonly [number, number])[]; shoots: readonly (readonly [number, number])[]; pods: readonly (readonly [number, number])[]; knots: readonly number[] }

interface Place { p: V3; out: V3; r: number; y: number }
/** The chalice's skin by the way along its outline and the angle round it, its grooves smoothed. */
function skin(mid: V3, prof: readonly Flat[]): { long: number; at: (q: number, w: number, off: number) => Place } {
  const far = [0];
  for (let i = 1; i < prof.length; i++) far.push(far[i - 1]! + Math.hypot(prof[i]![0] - prof[i - 1]![0], prof[i]![1] - prof[i - 1]![1]));
  const long = far.at(-1)!, spot = (q: number): Flat => {
    const t = Math.max(0, Math.min(long, q)), i = Math.max(1, far.findIndex((f) => f >= t)), f = (t - far[i - 1]!) / (far[i]! - far[i - 1]! || 1), [r0, y0] = prof[i - 1]!, [r1, y1] = prof[i]!;
    return [r0 + (r1 - r0) * f, y0 + (y1 - y0) * f];
  };
  return { long, at: (q, w, off) => {
    const [r, y] = [-0.08, -0.04, 0, 0.04, 0.08].reduce<Flat>((sum, d) => { const s = spot(q + d); return [sum[0] + s[0] / 5, sum[1] + s[1] / 5]; }, [0, 0]), a = spot(q - 0.1), b = spot(q + 0.1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = (b[1] - a[1]) / l, ny = (a[0] - b[0]) / l, c = Math.cos(w), s = Math.sin(w), R = r + off * nr;
    return { p: add(mid, [R * c, y + off * ny, R * s]), out: [nr * c, ny, nr * s], r, y };
  } };
}
/** Lays the ribs and their leaves on the outline `prof` (how thick, how high) turned round `mid`; the first rib ends at the angle `end`. */
export function growth(b: Build, mid: V3, prof: readonly Flat[], { end, under, leaves, shoots, pods, knots }: { end: number; under: number } & Growth): void {
  const { long, at } = skin(mid, prof), N = 170, turns = [0];
  for (let i = 1; i <= N; i++) { const { r, y } = at(((i - 0.5) / N) * long, 0, 0); turns.push(turns[i - 1]! + ((long / N) * (y > under ? OPENS : WINDS)) / Math.max(0.3, r)); }
  const turn = (q: number): number => { const k = Math.max(0, Math.min(N - 0.001, (q / long) * N)), i = Math.floor(k); return turns[i]! + (turns[i + 1]! - turns[i]!) * (k - i) - turns[N]!; };
  for (let k = 0; k < RIBS; k++) {
    const w = (q: number): number => end + (k * 2 * Math.PI) / RIBS + turn(q);
    b.pole(Array.from({ length: N + 1 }, (_, i) => {
      const q = (i / N) * long, flat = at(q, 0, 0).y > under, near = Math.min(...[...leaves, ...shoots].map(([s]) => Math.abs(long - s - q)));
      return at(q, w(q), flat ? 0.02 + 0.075 * Math.min(1, near / 0.3) * Math.min(1, (long - q) / 0.4) : 0.01).p;
    }), (t) => (at(t * long, 0, 0).y > under ? THICK : SLIM) * Math.min(1, 0.2 + 9 * t, 0.15 + 7 * (1 - t)) + 0.055 * Math.max(0, ...knots.map((s) => 1 - (Math.abs(long - s - t * long) / 0.16) ** 2)), 1, RIB, 8);
    // a leaf turns away from its rib, under the pan by turns inward and outward
    for (const [n, [from, size]] of leaves.entries()) { const q = long - from, flat = at(q, 0, 0).y > under; leaf(b, at, [q, w(q)], Math.atan(flat ? OPENS : WINDS) + (flat && n % 2 ? 0.7 : -0.75), size); }
    for (const [from, size] of shoots) shoot(b, at, [long - from, w(long - from)], Math.atan(OPENS) - 1.15, size);
    // pods sit in pairs on both sides of the rib, like the bladders of wrack
    for (const [from, size] of pods) for (const s of [-1, 1]) {
      const q = long - from, aim = Math.atan(OPENS) + 0.9 * s, r = at(q, 0, 0).r;
      b.pole(Array.from({ length: 9 }, (_, i) => { const l = 0.03 + (size * i) / 8; return at(q + l * Math.cos(aim), w(q) + (l * Math.sin(aim)) / r, 0.045).p; }), (t) => 0.012 + 0.36 * size * Math.sin(Math.PI * t) ** 0.7, 1, RIB, 8);
    }
    // it ends in a blossom on the pan's edge, the last hold of the climb
    const edge = prof.at(-1)!;
    blossom(b, mid, edge[0] + 0.1, edge[1] + 0.19, w(long));
    // a knot has rotted out: a hole as deep as a hand, where something could be pushed in
    for (const from of knots) {
      const q = long - from, h = w(q), top = at(q, 0, 0).y > under ? 0.2 : 0.1, { p, out, r } = at(q, h, top), way = norm(add(at(q + 0.05, h + (WINDS * 0.05) / r, top).p, mul(p, -1)));
      b.pole([-0.08, -0.05, 0, 0.05, 0.08].map((l) => add(add(p, mul(way, l)), mul(out, -0.4 * Math.abs(l)))), (t) => 0.01 + 0.045 * Math.sin(Math.PI * t), 1, SLOT, 8);
    }
  }
}
/** A young shoot that leaves its rib at `q0`, `w0`, runs `size` metres over the iron the way `aim` points, and ends rolled up like a fern's. */
function shoot(b: Build, at: (q: number, w: number, off: number) => Place, [q0, w0]: readonly [number, number], aim: number, size: number): void {
  const path: V3[] = [], step = 0.025, roll = 0.62;
  let q = q0, w = w0, way = aim, gone = 0;
  while (gone < size + roll) {
    const rolled = Math.max(0, (gone - size) / roll);
    path.push(at(q, w, 0.03 + 0.04 * rolled).p);
    way += step / (rolled ? 0.15 - 0.105 * rolled : 1.1);
    q += step * Math.cos(way); w += (step * Math.sin(way)) / at(q, 0, 0).r; gone += step;
  }
  b.pole(path, (t) => (t > 0.94 ? 0.055 : 0.052 - 0.018 * t), 1, RIB, 8);
}
/** How far a blossom's petals reach from its heart, in metres, and how steeply it leans up out of the pan's level. */
const BLOOM = { reach: 0.7, lean: 0.38 } as const;
/** A blossom on the pan's edge at the angle `w`: its heart sits on the edge `wide` metres from the pan's middle, one half lies on the iron and the other stands out past it, so that five of them round the pan are its battlements. Five broad petals with a notch in each, cupped, over a thick heart. */
function blossom(b: Build, mid: V3, wide: number, y: number, w: number): void {
  const c = Math.cos(w), s = Math.sin(w), up = Math.sin(BLOOM.lean), flat = Math.cos(BLOOM.lean), side: V3 = [-s, 0, c], out: V3 = [c * flat, up, s * flat], down: V3 = [c * up, -flat, s * up], heart = add(mid, [wide * c, y, wide * s]);
  const spot = (a: number, r: number, off: number): V3 => add(heart, add(add(mul(out, r * Math.cos(a)), mul(side, r * Math.sin(a))), mul(down, off)));
  const N = 8, M = 6;
  for (let k = 0; k < 5; k++) {
    const mine = (k * 2 * Math.PI) / 5, at = (i: number, j: number): ReturnType<typeof corner> => {
      const t = i / N, v = (2 * j) / M - 1, half = 0.6 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.62 * t)) ** 0.7, a = mine + half * v, r = BLOOM.reach * t * (1 - 0.2 * Math.abs(v) ** 3 - 0.13 * Math.exp(-((v / 0.22) ** 2)) * t);
      return corner(spot(a, r, 0.13 - 0.34 * t * t - 0.05 * v * v), t, v, norm(add(down, add(mul(out, 0.5 * t * Math.cos(mine) + 0.45 * v * -Math.sin(mine)), mul(side, 0.5 * t * Math.sin(mine) + 0.45 * v * Math.cos(mine))))));
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) b.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), 1, PETAL);
  }
  b.pole([0.06, 0.14, 0.21, 0.24].map((off) => spot(0, 0, off)), (t) => 0.15 - 0.09 * t * t, 1, HEART, 12);
}
/** One leaf that grows out of a rib, `q0` along the outline and at the angle `w0`, and lies on the iron: `aim` is the way it points, from straight up the outline (0) to round the chalice (a quarter turn). It is broad near its stalk, its edge notched, its tip lifted. */
function leaf(b: Build, at: (q: number, w: number, off: number) => Place, [q0, w0]: readonly [number, number], aim: number, size: number): void {
  const N = 9, up = Math.cos(aim), round = Math.sin(aim), r = Math.max(0.2, at(q0 + 0.4 * size * up, 0, 0).r), corners = (i: number, s: number) => {
    const t = i / N, wide = s * 0.27 * size * Math.sin(Math.PI * t ** 0.7) ** 0.8 * (i % 3 === 2 ? 0.8 : 1), along = size * t, a = w0 + (along * round + wide * up) / r, { p, out } = at(q0 + along * up - wide * round, a, 0.05 + 0.12 * size * t ** 3 - 0.03 * Math.abs(s)), tilt: V3 = [-Math.sin(a), 0, Math.cos(a)];
    return corner(p, t, s, norm(add(out, mul(tilt, 0.6 * s))));
  };
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) b.quad(corners(i, 0), corners(i + 1, 0), corners(i + 1, s), corners(i, s), 1, LEAF);
}
