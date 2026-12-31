/**
 * The cover of First sight (ft_1_49 rule 5): a card in the sheet's colour over the notes at the playhead and behind it, so
 * the student must have read them before. `beat` covers to the end of the beat being played, `bar` to the end of its bar;
 * the notes ahead are never covered. Pure: spans in layout pixels, one per line, for the view to lay a card over.
 */
import type { Chart } from '../chart';
import { barIndexAtTick, helpBeatTicks } from '../chart';
import type { StaffLayout } from './staffTypes';

export type CoverMode = 'none' | 'beat' | 'bar';

export interface CoverSpan {
  system: number;
  left: number;
  right: number;
}

/** The ticks of one beat of the bar's meter: a quarter, or an eighth in x/8 (`helpBeatTicks`). */
function beatTicks(chart: Chart, tick: number): number {
  const meter = [...chart.meterMap].reverse().find((m) => m.tick <= tick) ?? chart.meterMap[0]!;
  return helpBeatTicks(meter, chart.ppq);
}

/** Where the cover ends at `tick`: the end of the beat or the bar being played; null with no cover or before the first bar. */
function coverEnd(chart: Chart, tick: number, mode: CoverMode): number | null {
  const first = chart.bars[0]!;
  const last = chart.bars.at(-1)!;
  if (mode === 'none' || tick < first.startTick) return null;
  if (tick >= last.endTick) return last.endTick;
  const bar = chart.bars[barIndexAtTick(chart.bars, tick)]!;
  if (mode === 'bar') return bar.endTick;
  const beat = beatTicks(chart, tick);
  return Math.min(bar.endTick, bar.startTick + (Math.floor((tick - bar.startTick) / beat) + 1) * beat);
}

/** Room left clear before the first head ahead, for its accidental: in staff spaces. */
const CLEAR = 1.4;

/** The left edge of what stands at or after `end` in bar `bar` (heads and rests), or null when nothing does. */
function firstAhead(layout: StaffLayout, chart: Chart, bar: number, end: number): number | null {
  const xs = [
    ...layout.notes.filter((n) => n.bar === bar && chart.notes[n.index]!.tick >= end).map((n) => n.x),
    ...layout.rests.filter((r) => r.bar === bar && r.tick >= end).map((r) => r.x),
  ];
  return xs.length === 0 ? null : Math.min(...xs) - CLEAR * layout.staffSpace;
}

/** The spans the cover lays over at `tick` (song ticks of the chart drawn), one per line it reaches. */
export function coverSpans(layout: StaffLayout, chart: Chart, tick: number, mode: CoverMode): CoverSpan[] {
  const end = coverEnd(chart, tick, mode);
  if (end === null) return [];
  const spans = new Map<number, CoverSpan>();
  const reach = (system: number, left: number, right: number) => {
    const span = spans.get(system);
    spans.set(system, span ? { system, left: Math.min(span.left, left), right: Math.max(span.right, right) } : { system, left, right });
  };
  chart.bars.forEach((span, i) => {
    const bar = layout.bars[i];
    if (!bar || span.startTick >= end) return;
    // a whole bar, or the part of it before the cover's end: up to just before the first note or rest left uncovered
    const right = span.endTick <= end ? bar.x + bar.width : firstAhead(layout, chart, i, end) ?? bar.x + bar.width;
    reach(bar.system, bar.x, right);
  });
  return [...spans.values()];
}
