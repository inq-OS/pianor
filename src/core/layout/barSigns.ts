import { drawnRestRuns, repeatedBars, type RestRun } from '../chart/barSigns.ts';
import type { Chart } from '../chart/schema.ts';
import type { BarLayout, BarRepeatGlyph, NoteGlyph, RestRunGlyph, SystemLayout } from './staffTypes.ts';

/** A rest of many bars and how many it holds. */
type Run = RestRun & { count: number };

/** From a rest of many bars to the bar lines at its sides, and its number over the top line, in staff spaces. */
const RUN_INSET = 1.2;
const NUMBER = { over: 1.15, height: 1.4 };

/** The rest of many bars each bar is in (core_09.AC94). */
export function restRunOf(chart: Chart): ReadonlyMap<number, Run> {
  const out = new Map<number, Run>();
  for (const r of drawnRestRuns(chart)) for (let bar = r.startBar; bar <= r.endBar; bar++) out.set(bar, { ...r, count: r.endBar - r.startBar + 1 });
  return out;
}

/** The bar repeat signs (core_09.AC93), in the middle of their bars. */
export function layoutBarRepeats(chart: Chart, notes: readonly NoteGlyph[], bars: readonly BarLayout[], systems: readonly SystemLayout[]): BarRepeatGlyph[] {
  return repeatedBars(chart).flatMap(({ track, bar: index }) => {
    const bar = bars.find((b) => b.index === index), staff = systems[bar?.system ?? -1]?.staves.find((s) => s.trackId === track);
    if (!bar || !staff) return [];
    return [{ system: bar.system, staff: staff.index, bar: index, x: bar.x + bar.width / 2, y: (staff.topLineY + staff.bottomLineY) / 2, notes: notes.filter((n) => n.bar === index && n.staff === staff.index).map((n) => n.index) }];
  });
}

/** The first bars of what a line counts as one bar: each bar, and a rest of many bars whole. */
export const lineCells = (barCount: number, runOf: ReadonlyMap<number, Run>): number[] =>
  Array.from({ length: barCount }, (_, i) => i).filter((i) => (runOf.get(i)?.startBar ?? i) === i);

/** The room each cell of a line gives its signs: a bar's own, and for a rest of many bars that of all its bars. */
export const cellRooms = (barCount: number, runOf: ReadonlyMap<number, Run>, roomOf: (bar: number) => number): number[] =>
  lineCells(barCount, runOf).map((first) => Array.from({ length: runOf.get(first)?.count ?? 1 }, (_, k) => roomOf(first + k)).reduce((sum, room) => sum + room, 0));

/** The bars of each rest of many bars at even widths, once the signs before and after it have their room, so the time runs on evenly over it. */
export function shareRestRuns(bars: readonly BarLayout[], runOf: ReadonlyMap<number, Run>, S: number): BarLayout[] {
  let x = 0;
  return bars.map((bar) => {
    const run = runOf.get(bar.index);
    if (!run) return bar;
    const own = bars.filter((b) => b.index >= run.startBar && b.index <= run.endBar);
    const free = own.reduce((sum, b) => sum + b.width - b.roomTotal * S, 0);
    if (bar.index === run.startBar) x = bar.x;
    const placed = { ...bar, x, width: free / run.count + bar.roomTotal * S, restOf: run.count };
    x += placed.width;
    return placed;
  });
}

/** The rests of many bars: one thick bar on each staff, with the number of bars over the top one. */
export function layoutRestRuns(runOf: ReadonlyMap<number, Run>, bars: readonly BarLayout[], systems: readonly SystemLayout[], S: number): RestRunGlyph[] {
  return bars.flatMap((first) => {
    const run = runOf.get(first.index);
    if (run?.startBar !== first.index) return [];
    const last = bars.find((b) => b.index === run.endBar)!;
    // past the signs of a key or a meter that starts here, and before a clef that changes after it
    const x1 = first.x + (first.roomTotal + RUN_INSET) * S, x2 = last.x + last.width - (last.roomTotal + RUN_INSET) * S;
    return systems[first.system]!.staves.map((staff): RestRunGlyph => ({
      system: first.system, staff: staff.index, firstBar: first.index, count: run.count, x1, x2, y: (staff.topLineY + staff.bottomLineY) / 2,
      ...(staff.index === 0 ? { number: { x: (x1 + x2) / 2, y: staff.topLineY - NUMBER.over * S, height: NUMBER.height * S } } : {}),
    }));
  });
}
