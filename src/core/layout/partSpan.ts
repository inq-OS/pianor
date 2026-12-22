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
    const columns = [...layout.notes, ...layout.rests.map((r) => ({ index: -1, rest: r.index, column: r.x }))].flatMap((g) => {
      const at = 'rest' in g ? chart.rests[g.rest]! : chart.notes[g.index]!;
      return at.bar === within.index ? [{ tick: at.tick, x: g.column }] : [];
    });
    const before = Math.max(...columns.filter((c) => c.tick < tick).map((c) => c.x)), after = Math.min(...columns.filter((c) => c.tick >= tick).map((c) => c.x));
    return (before + after) / 2;
  };
  return { left: edge(from, 'left'), right: edge(to, 'right') };
}
