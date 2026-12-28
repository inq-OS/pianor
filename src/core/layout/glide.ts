/** How far (whole fine pixels) a view has glided `time` ms after it set out on a way of `far` pixels that takes `ms`: eased in and out. */
export function glideAt(time: number, ms: number, far: number): number {
  const u = Math.min(1, Math.max(0, time / ms));
  return Math.round(far * u * u * (3 - 2 * u));
}
