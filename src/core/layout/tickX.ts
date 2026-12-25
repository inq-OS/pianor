import type { Chart } from '../chart/schema.ts';
import { accidentalRoomAt, barInner } from './staff.ts';
import type { BarLayout, StaffLayout } from './staffTypes.ts';

/** The x of `tick` in `bar` (the drawn chart's ticks), as the notes are placed (`xAt` in staff.ts). */
export function tickX(layout: StaffLayout, chart: Chart, bar: BarLayout, tick: number): number {
  const S = layout.staffSpace;
  const span = chart.bars[bar.index]!;
  const offset = tick - span.startTick;
  const inner = barInner(bar, S);
  const room = accidentalRoomAt(bar, tick) * S;
  const columns = bar.columns;
  if (columns && columns.length > 0) {
    // bars as wide as their columns: between two columns in proportion, past the last towards the bar's end
    const points = [...columns.map((c) => ({ tick: c.tick, x: c.x })), { tick: span.endTick - span.startTick, x: inner.left + inner.width }];
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i]!;
      if (offset < p.tick) continue;
      const next = points[i + 1];
      if (!next || next.tick === p.tick) return p.x;
      return p.x + ((offset - p.tick) / (next.tick - p.tick)) * (next.x - p.x);
    }
    return inner.left;
  }
  const length = span.endTick - span.startTick;
  return inner.left + (offset / length) * (inner.width - bar.roomTotal * S) + room;
}
