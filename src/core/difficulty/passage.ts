/** The difficulty of a passage of a chart (core_08 rule 4): bar ranges joined in any order, and each named part of a piece. */
import { clefsIn, pickupTicks, withClefs, withoutBarSigns, type Chart, type ClefChange } from '../chart/index.ts';
import { sliceChart } from '../chart/section.ts';
import { leadIns, scoreOf, type Difficulty } from './estimator.ts';

/** A stretch of written bars, 0-based and inclusive. */
export interface BarRange {
  first: number;
  last: number;
}

/**
 * The bar ranges of a chart joined into one chart, played one after the other in the order given; its bars are numbered
 * afresh from 0, so `passageBars(ranges)[i]` is the written bar of its bar i. A note tied into a range from a bar outside
 * it starts there. What `difficultyOfPassage` and the profile of a passage (core_22) read.
 */
export function passageChart(chart: Chart, ranges: readonly BarRange[]): Chart {
  if (ranges.length === 0) throw new Error('a passage needs at least one bar range');
  const slices = ranges.map((r) => sliceChart(chart, r.first, r.last));
  const joined: Chart = { ...withoutBarSigns(slices[0]!), notes: [], rests: [], bars: [], tempoMap: [], meterMap: [], keyMap: [], graces: [], tuplets: [], repeats: [], phrases: [] };
  const sameAsLast = <T extends { tick: number }>(map: T[], entry: T) => map.length > 0 && JSON.stringify({ ...map.at(-1)!, tick: 0 }) === JSON.stringify({ ...entry, tick: 0 });
  const clefs: ClefChange[] = [];
  let tick = 0;
  let bar = 0;
  for (const slice of slices) {
    clefs.push(...clefsIn(slice, 0, Infinity, tick));
    for (const name of ['tempoMap', 'meterMap', 'keyMap'] as const) {
      const map = joined[name] as { tick: number }[];
      for (const entry of slice[name] as { tick: number }[]) if (!sameAsLast(map, entry)) map.push({ ...entry, tick: entry.tick + tick });
    }
    joined.notes.push(...slice.notes.map((n) => ({ ...n, tick: n.tick + tick, bar: n.bar + bar })));
    joined.rests.push(...slice.rests.map((r) => ({ ...r, tick: r.tick + tick, bar: r.bar + bar })));
    joined.graces!.push(...(slice.graces ?? []).map((g) => ({ ...g, tick: g.tick + tick })));
    joined.tuplets!.push(...(slice.tuplets ?? []).map((t) => ({ ...t, startTick: t.startTick + tick, endTick: t.endTick + tick })));
    joined.bars.push(...slice.bars.map((b) => ({ index: b.index + bar, startTick: b.startTick + tick, endTick: b.endTick + tick })));
    tick = joined.bars.at(-1)!.endTick;
    bar = joined.bars.length;
  }
  return { ...joined, ...(joined.roadMap ? { roadMap: undefined } : {}), clefChanges: undefined, ...withClefs(joined.tracks, clefs) };
}

/** The written bar of each bar of `passageChart(chart, ranges)`, in its order. */
export function passageBars(ranges: readonly BarRange[]): number[] {
  return ranges.flatMap((r) => Array.from({ length: r.last - r.first + 1 }, (_, i) => r.first + i));
}

/**
 * Difficulty of any passage: written bar ranges played one after the other, in the order given (a part, a trainer's question,
 * a section the loop repeats, or part A straight into part C). The jumps and hand shifts across each seam count, and the
 * bars come back with their written index and printed number; a bar given twice (a loop) is listed once in `hardest`.
 * A note tied into a range from a bar outside it counts as pressed: the passage starts there, so the player presses it.
 * Pure, like `difficultyOf`.
 */
export function difficultyOfPassage(chart: Chart, ranges: readonly BarRange[]): Difficulty {
  const joined = passageChart(chart, ranges);
  const written = passageBars(ranges);
  const leads = leadIns(chart);
  const d = scoreOf(joined, written.map((bar) => leads[bar]!));
  const printedOffset = pickupTicks(chart.bars, chart.meterMap) > 0 ? 0 : 1;
  return { ...d, bars: d.bars.map((b, i) => ({ ...b, index: written[i]!, printed: written[i]! + printedOffset })), hardest: [...new Set(d.hardest.map((i) => written[i]!))] };
}

/** Each named part of the piece (its `phrases`, core_06) with its own difficulty, in the chart's order. */
export function partDifficulties(chart: Chart): { name: string; difficulty: Difficulty }[] {
  return chart.phrases.map((p) => ({ name: p.name, difficulty: difficultyOfPassage(chart, [{ first: p.startBar, last: p.endBar }]) }));
}
