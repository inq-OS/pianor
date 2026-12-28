import { add, Build, cross, mul, norm, type V3 } from '../paint/stage.ts';
import { corner, type Flat } from './plazaBuild.ts';

/**
 * The vine of green bronze that winds round the worshipper's chalice (`pierPan.ts`), ornament and ladder in one: from the edge of the
 * foot up the stem, round the vase, and in one wide turn under the pan out to its edge, where it hooks over. Its leaves stand out as
 * steps, and under the pan, where nobody can stand, tendrils bent into loops are there to hold on to.
 */

/** How long a stretch of vine lies between two leaves, in metres; how thick it is; how steeply it winds (the turn it makes for each metre it climbs, times how thick the stem is there). */
const STEP = 0.4, THICK = 0.075, STEM_WINDS = 1.75, PAN_WINDS = 8.6;
/** The parts of the mesh, for its painter. */
export const VINE = 1, LEAF = 2, LOOP = 3;

interface Node { p: V3; out: V3; flat: boolean; y: number }
/** The vine's middle line, laid on the outline `prof` (how thick, how high) turned round `mid`; it comes to the outline's end at the angle `end`. */
function winding(mid: V3, prof: readonly Flat[], end: number, under: number): Node[] {
  const steps: { r: number; y: number; nr: number; ny: number; turn: number }[] = [];
  let turn = 0;
  for (let i = 1; i < prof.length; i++) {
    const [r0, y0] = prof[i - 1]!, [r1, y1] = prof[i]!, long = Math.hypot(r1 - r0, y1 - y0), n = Math.max(1, Math.round(long / 0.04));
    for (let k = 0; k < n; k++) {
      const t = k / n, r = r0 + (r1 - r0) * t;
      steps.push({ r, y: y0 + (y1 - y0) * t, nr: (y1 - y0) / long, ny: (r0 - r1) / long, turn });
      turn += ((long / n) * (y0 < under ? STEM_WINDS : PAN_WINDS)) / Math.max(0.42, r);
    }
  }
  // it lies over the grooves of the turned stem, not in them
  const smooth = (i: number, of: (s: (typeof steps)[number]) => number): number => { let sum = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(steps.length - 1, i + 3); k++) { sum += of(steps[k]!); n++; } return sum / n; };
  return steps.map(({ y: at, turn: a }, i) => {
    const nr = smooth(i, (s) => s.nr), ny = smooth(i, (s) => s.ny), l = Math.hypot(nr, ny) || 1, w = end + a - turn, c = Math.cos(w), s = Math.sin(w), r = smooth(i, (q) => q.r) + (0.7 * THICK * nr) / l, y = smooth(i, (q) => q.y) + (0.7 * THICK * ny) / l;
    return { p: add(mid, [r * c, y, r * s]), out: [(nr / l) * c, ny / l, (nr / l) * s], flat: at > under, y: at };
  });
}
/** One leaf from `base` along `dir`: broad near its stalk, a sharp tip, its two halves folded up a little from the rib. */
function leaf(b: Build, base: V3, dir: V3, face: V3, long: number, wide: number): void {
  const side = norm(cross(dir, face)), up = norm(cross(side, dir)), N = 7;
  const at = (i: number, s: number) => {
    const t = i / N, w = wide * Math.sin(Math.PI * t ** 0.62) ** 0.85 * (i % 2 ? 1 : 0.86);
    return corner(add(add(base, mul(dir, long * t)), add(mul(side, s * w), mul(up, 0.3 * Math.abs(s) * w - 0.12 * long * t * t))), t, s, norm(add(up, mul(side, -0.45 * s))));
  };
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) b.quad(at(i, 0), at(i + 1, 0), at(i + 1, s), at(i, s), 1, LEAF);
}
/** Lays the vine on the chalice. `grip`: heights where her hands close round the stem, with no leaf between her fingers. */
export function vine(b: Build, mid: V3, prof: readonly Flat[], { end, under, grip }: { end: number; under: number; grip: readonly (readonly [number, number])[] }): void {
  const line = winding(mid, prof, end, under), last = line.length - 1;
  b.pole(line.map((n) => n.p), (t) => THICK * (1 - 0.35 * t), 1, VINE, 8);
  let gone = 0.2, side = 1;
  for (let i = 1; i < last - 2; i++) {
    const { p, out, flat, y } = line[i]!, was = line[i - 1]!.p, along = norm([p[0] - was[0], p[1] - was[1], p[2] - was[2]]), across = norm(cross(along, out));
    gone += Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]);
    if (gone < (flat ? STEP * 0.8 : STEP) || grip.some(([from, to]) => y > from && y < to)) continue;
    gone = 0; side = -side;
    if (!flat) { leaf(b, p, norm(add(add(mul(out, 0.9), [0, 0.28, 0]), mul(along, 0.35))), [0, 1, 0], 0.4, 0.15); continue; }
    leaf(b, p, norm(add(add(mul(across, side), mul(along, 0.5)), mul(out, 0.25))), out, 0.42, 0.15);
    // the tendril opposite the leaf bends down into a loop and comes back to the vine
    b.pole(Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI; return add(p, add(add(mul(along, -0.15 * Math.cos(a)), mul(out, 0.24 * Math.sin(a))), mul(across, -0.1 * side * Math.sin(a)))); }), () => 0.03, 1, LOOP, 6);
  }
  // at the edge it curls up and hooks over
  const { p } = line[last]!, inward = norm([mid[0] - p[0], 0, mid[2] - p[2]]);
  b.pole(([[0, 0], [-0.16, 0.06], [-0.3, 0.2], [-0.34, 0.4], [-0.24, 0.56], [-0.06, 0.58], [0.06, 0.46]] as const).map(([o, up]) => add(p, [o * inward[0], up, o * inward[2]])), (t) => THICK * (0.66 - 0.2 * t), 1, VINE, 8);
}
