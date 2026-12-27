import type { BarPlay } from '../progression/practiceLog';
import type { HeatSection } from './barHeat';

/**
 * Where the student keeps stopping (core_10 rule 5), from the stops in the practice log. Pure. One stop is chance (the door
 * bell); the same note stopped at again in the latest plays of its bar is a place to practise.
 */

/** The latest `plays` plays of a bar are looked at; a note stopped at in `least` of them counts. AX-3 provisional. */
export const STOPPED = { plays: 5, least: 2 } as const;

export interface StoppedAt {
  bar: number;
  /** The note waited for, in ticks from the start of its bar. */
  tick: number;
  /** In how many of the `of` latest plays of the bar the student stopped there. */
  times: number;
  of: number;
}

/** The notes the student keeps stopping at, in the order of the piece. */
export function stoppedAt(plays: readonly BarPlay[]): StoppedAt[] {
  const bars = new Map<number, BarPlay[]>();
  for (const play of plays) bars.set(play.bar, [...(bars.get(play.bar) ?? []), play]);
  return [...bars].sort(([a], [b]) => a - b).flatMap(([bar, all]) => {
    const latest = all.slice(-STOPPED.plays);
    const times = new Map<number, number>();
    for (const play of latest) for (const tick of new Set(play.stops)) times.set(tick, (times.get(tick) ?? 0) + 1);
    return [...times].filter(([, n]) => n >= STOPPED.least).sort(([a], [b]) => a - b).map(([tick, n]) => ({ bar, tick, times: n, of: latest.length }));
  });
}

/**
 * `heat` (`pieceHeat`) warmed by the stops: half the share of the latest plays stopped in, as timing counts half, where that is
 * more than the bar's misses.
 */
export function heatWithStops(heat: readonly (number | null)[], stops: readonly StoppedAt[]): (number | null)[] {
  return heat.map((h, bar) => (h === null ? null : Math.max(h, ...stops.filter((s) => s.bar === bar).map((s) => s.times / s.of / 2))));
}

/** `section` from the bar before when the stop is at its first note (`opens`: a bar's first played tick): the way into that note is what needs the practice. */
export function withLeadIn<T extends Pick<HeatSection, 'first'>>(section: T, stops: readonly StoppedAt[], opens: (bar: number) => number): T {
  return section.first > 0 && stops.some((s) => s.bar === section.first && s.tick === opens(section.first)) ? { ...section, first: section.first - 1 } : section;
}
