import type { WorldPoint } from '../world/world';

/**
 * An open fire that somebody keeps (ft_1_19.AC16): it burns high only while somebody is around it, and sinks to its embers when they
 * have gone. Pure, stepped by the time given; the scene draws `high`. AX-3 provisional: the numbers.
 */
export const TENDED = {
  /** Around it: this near (fine pixels; one up or down the picture is `depth` across it). */
  reach: 122, depth: 1.6,
  /** How long it burns on after the last one left, ms, and how long it takes to rise and to sink. */
  keeps: 5_000, rises: 1_800, sinks: 5_000,
} as const;

export class TendedFire {
  /** How high it burns: 0 embers alone, 1 all its flames. */
  high = 0;
  private alone = Infinity;
  private seen = false;

  constructor(readonly at: WorldPoint) {}

  /** `ms` later, with `people` in the scene: one who rests by it makes it up, one who only passes keeps it going. The first look of a visit finds it as they have it, and with `still` (reduced motion) every one does: up or down at once. */
  tick(ms: number, people: Iterable<WorldPoint & { readonly walking: boolean }>, still = false): void {
    const near = [...people].filter((p) => Math.hypot(p.x - this.at.x, (p.y - this.at.y) * TENDED.depth) <= TENDED.reach);
    const kept = near.some((p) => !p.walking) || (near.length > 0 && this.high > 0);
    this.alone = kept ? 0 : this.alone + ms;
    const burns = kept || (!still && this.alone < TENDED.keeps);
    if (!this.seen || still) this.high = burns ? 1 : 0;
    else this.high = Math.max(0, Math.min(1, this.high + (burns ? ms / TENDED.rises : -ms / TENDED.sinks)));
    this.seen = true;
  }
}
