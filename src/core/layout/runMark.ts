import type { StaffLayout } from './staffTypes';

/**
 * Where a Tempo run's mark stands (ft_1_35 rule 15, the ergonomics review): a fix lap's `↻2`, a walk lap's `♩77▲ ↻3`, dark on a
 * light pill at the right end of the looped bars on their first line, never on the beat lane's dots or the notes: at the
 * biggest size that fits above the staff (over the dots, or between them and the ink), else under the staff before the
 * cursor's arrow (with the lane shown there is seldom room above for a mark bigger than the section's own).
 * Pure: the view only draws it. Sizes in staff spaces. `AX-3 provisional:` the sizes and the gaps.
 */
export const RUN_MARK = {
  /** The mark's sizes tried, biggest first (the section marks' own is 1.25). */
  sizes: [1.6, 1.45, 1.3, 1.15, 1] as const,
  /** The pill's room round the mark, sideways and up and down. */
  padX: 0.35,
  padY: 0.14,
  /** The gap kept to the dots, the ink and the sheet's top. */
  clear: 0.2,
  /** A lane dot's reach about its centre (the bar's first dot is the biggest). */
  dotReach: 0.22,
  /** The pill's right edge this far in from the end of the looped bars. */
  inset: 0.3,
} as const;

/** The pill's box (layout pixels, its left and top) and the mark's size in it. */
export interface RunMarkPlace {
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
}

/**
 * The pill of the mark over written bars `first` to `last` of `layout`, whose mark measures `markBox(size)` (layout pixels) at
 * each size, with the lane's `dots` as drawn; null when the first bar is not laid out. `beside`: the frame
 * of a loop inside its bars (`loopSpans`): the pill stands past its end (before its start where the line ends, at its end where neither has room), over faint notes
 * and never where the cursor's arrow comes.
 */
export function runMarkPlace(layout: StaffLayout, dots: readonly { system: number; y: number }[], first: number, last: number, markBox: (size: number) => { w: number; h: number }, beside?: { left: number; right: number }): RunMarkPlace | null {
  const S = layout.staffSpace;
  const R = RUN_MARK;
  const bar = layout.bars.find((b) => b.index === first);
  if (!bar) return null;
  const line = layout.systems[bar.system]!;
  const looped = layout.bars.filter((b) => b.system === bar.system && b.index >= first && b.index <= last);
  const barsEnd = Math.max(...looped.map((b) => b.x + b.width)) - R.inset * S;
  /** Where a pill `w` wide ends. */
  const endOf = (w: number) => {
    if (!beside) return barsEnd;
    const past = beside.right + R.inset * S + w;
    if (past <= line.right) return past;
    // a frame that fills its line leaves room on neither side, and the clef is never covered: the pill hangs at its end
    const before = beside.left - R.inset * S;
    const lineStart = Math.min(...layout.bars.filter((b) => b.system === bar.system).map((b) => b.x));
    return before - w >= lineStart ? before : beside.right - R.inset * S;
  };
  const before = layout.systems[bar.system - 1];
  const sheetTop = (before && before.page === line.page ? (before.bottomLineY + line.topLineY) / 2 : 0) + R.clear * S;
  // the highest ink of the line's top staff: its top line, and every head, stem and ledger line over it
  let ink = line.topLineY;
  for (const n of layout.notes) {
    if (n.system !== bar.system || n.staff !== 0) continue;
    ink = Math.min(ink, n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : []), ...n.ledgerLines.map((l) => l.y));
  }
  const inkTop = ink - R.clear * S;
  const lane = dots.filter((d) => d.system === bar.system).map((d) => d.y);
  const above = lane.length === 0
    ? [{ top: sheetTop, bottom: inkTop }]
    : [{ top: sheetTop, bottom: Math.min(...lane) - (R.dotReach + R.clear) * S }, { top: Math.max(...lane) + (R.dotReach + R.clear) * S, bottom: inkTop }];
  // under the staff: from the lowest ink of the notes under the pill to the cursor's arrow
  const under = (left: number) => {
    let low = line.bottomLineY;
    for (const n of layout.notes) {
      if (n.system !== bar.system || n.x + n.headRx < left) continue;
      low = Math.max(low, n.y + n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : []), ...n.ledgerLines.map((l) => l.y));
    }
    return { top: low + R.clear * S, bottom: line.cursorTipY - R.clear * S };
  };
  const pill = (size: number) => {
    const box = markBox(size);
    return { w: box.w + 2 * R.padX * S, h: box.h + 2 * R.padY * S };
  };
  // the biggest size that fits: above the staff clear of the dots, else under it, before the cursor's arrow
  for (const size of R.sizes) {
    const { w, h } = pill(size);
    const right = endOf(w);
    const band = [...above, under(right - w)].find((b) => b.bottom - b.top >= h);
    if (band) return { x: right - w, y: (band.top + band.bottom - h) / 2, w, h, size };
  }
  // no room for the smallest: it stands at the top of the widest room, never off the sheet
  const size = R.sizes[R.sizes.length - 1]!;
  const { w, h } = pill(size);
  const right = endOf(w);
  const widest = [...above, under(right - w)].reduce((a, b) => (b.bottom - b.top > a.bottom - a.top ? b : a));
  return { x: right - w, y: widest.top, w, h, size };
}
