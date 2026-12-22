/** A share (0 to 1) as the whole percent shown: 100 only when it is all of it, so a missed note never reads as 100 percent. */
export function sharePercent(share: number): number {
  return share < 1 ? Math.min(99, Math.round(share * 100)) : 100;
}
