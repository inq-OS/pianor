import type { Chart } from '../chart';
import type { StaffLayout } from './staffTypes';

/**
 * Where a stretch of ticks of `chart` stands across the staff (ft_1_68 rule 6, the bars mixed up): to the bar line where it ends at
 * one, else midway between the notes on both sides. Pure, in layout pixels.
 */
export function partSpan(layout: StaffLayout, chart: Chart, from: number, to: number): { readonly left: number; readonly right: number } {
  const edge = (tick: number, side: 'left' | 'right') => {
    const bar = chart.bars.find((b) => (side === 'left' ? b.startTick : b.endTick) === tick);
    const box = bar && layout.bars.find((b) => b.index === bar.index);
    if (box) return side === 'left' ? box.x : box.x + box.width;
    const within = chart.bars.find((b) => tick > b.startTick && tick < b.endTick)!;
    const columns = [...layout.notes.map((n) => ({ bar: n.bar, tick: chart.notes[n.index]!.tick, x: n.column })), ...layout.rests].filter((g) => g.bar === within.index);
    const before = Math.max(...columns.filter((c) => c.tick < tick).map((c) => c.x)), after = Math.min(...columns.filter((c) => c.tick >= tick).map((c) => c.x));
    return (before + after) / 2;
  };
  return { left: edge(from, 'left'), right: edge(to, 'right') };
}
