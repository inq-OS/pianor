/**
 * The strokes of the island's name "Keri", as a broad pen draws them: each a run of points (x, y, half the pen's width) in
 * units of the capital's height, y down from the capital's top. The name of a place is the same in every language, so it
 * is painted, not set from a string (d111).
 */
export const NAME_STROKES: readonly (readonly (readonly [number, number, number])[])[] = [
  // K: the stem, its foot, the arm, and the leg that runs on under the other letters as a swash
  [[0.02, 0.05, 0.03], [0.1, -0.01, 0.045], [0.17, 0.04, 0.065], [0.16, 0.35, 0.08], [0.16, 0.7, 0.08], [0.17, 1.0, 0.07]],
  [[0.03, 1.01, 0.03], [0.32, 1.01, 0.03]],
  [[0.74, 0.0, 0.065], [0.66, 0.06, 0.05], [0.5, 0.24, 0.04], [0.33, 0.44, 0.035], [0.2, 0.56, 0.035]],
  [[0.27, 0.48, 0.04], [0.42, 0.68, 0.07], [0.6, 0.93, 0.08], [0.86, 1.1, 0.06], [1.3, 1.18, 0.04], [1.9, 1.17, 0.03], [2.35, 1.1, 0.025], [2.52, 0.98, 0.035]],
  // e
  [[0.98, 0.72, 0.03], [1.2, 0.7, 0.035], [1.35, 0.62, 0.04], [1.3, 0.47, 0.05], [1.16, 0.41, 0.055], [1.02, 0.52, 0.07], [0.96, 0.72, 0.08], [1.03, 0.92, 0.07], [1.19, 1.0, 0.055], [1.35, 0.95, 0.04], [1.43, 0.86, 0.025]],
  // r: the stem, its foot, the shoulder
  [[1.52, 0.5, 0.03], [1.6, 0.44, 0.05], [1.62, 0.7, 0.075], [1.62, 1.0, 0.07]],
  [[1.5, 1.01, 0.028], [1.76, 1.01, 0.028]],
  [[1.63, 0.62, 0.03], [1.73, 0.48, 0.045], [1.85, 0.42, 0.06], [1.95, 0.48, 0.065]],
  // i
  [[2.04, 0.5, 0.03], [2.12, 0.44, 0.05], [2.14, 0.7, 0.075], [2.15, 0.9, 0.07], [2.22, 1.0, 0.05], [2.34, 0.97, 0.025]],
];

/** A run of points made smooth: a curve through them all (Catmull-Rom), eight steps between each two. */
export function smoothRun(points: readonly (readonly [number, number, number])[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < 8; s++) {
      const t = s / 8;
      const curve = (k: 0 | 1 | 2): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([curve(0), curve(1), Math.max(0.01, curve(2))]);
    }
  }
  const last = points[points.length - 1]!;
  out.push([last[0], last[1], last[2]]);
  return out;
}
