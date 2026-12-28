import type { StaffLayout } from './staffTypes';

/**
 * The counted mistakes marked on the staff (ft_1_67 rule 11): a column over each step with one, and over the first of a
 * chip's steps on each line its tag (the stage's symbol and the count), the tags of one line side by side. Pure, in layout
 * pixels; sizes in staff spaces. `AX-3 provisional:` the sizes.
 */
export const SPOT_MARK = { pad: 0.55, reach: 0.9, tagHeight: 1.7, tagLeast: 1 / 28, stopLeast: 1 / 22, tagGap: 0.25, tagClear: 0.3, dotReach: 0.3 } as const;

/** One chip's steps on the staff, each step the chart's note indexes in it, and how wide its tag is. */
export interface SpotSteps {
  steps: readonly (readonly number[])[];
  tagWidth: number;
}

export interface SpotColumn { system: number; x: number; y: number; w: number; h: number }

export interface SpotPlace {
  columns: SpotColumn[];
  /** The tag's box; null when none of its steps is laid out. */
  tag: SpotColumn | null;
}

/** How tall a tag is on a staff of `staffSpace`: never so small on a small staff that its count cannot be read on a screen `screen` pixels high (`least` of it; a stop's tag, alone on a small staff, a little larger). */
export function spotTagHeight(staffSpace: number, screen: number, least: number = SPOT_MARK.tagLeast): number {
  return Math.max(SPOT_MARK.tagHeight * staffSpace, least * screen);
}

/** What else the tags' places read: the beat lane's `dots` as drawn, which a tag keeps off where there is room; `top` where the sheet begins under its torn edge; the tags' height. */
export interface SpotRoom {
  dots?: readonly { system: number; y: number }[];
  top?: number;
  tagHeight?: number;
}

/** Where each of `spots` stands on `layout`. */
export function spotMarks(layout: StaffLayout, spots: readonly SpotSteps[], { dots = [], top = 0, tagHeight }: SpotRoom = {}): SpotPlace[] {
  const S = layout.staffSpace, M = SPOT_MARK;
  const taken = new Map<number, { x: number; w: number }[]>();
  return spots.map(({ steps, tagWidth }) => {
    const columns = steps.flatMap((indexes): SpotColumn[] => {
      const notes = layout.notes.filter((n) => indexes.includes(n.index));
      const first = notes[0];
      if (!first) return [];
      const line = layout.systems[first.system]!;
      const x1 = Math.min(...notes.map((n) => n.x - n.headRx)) - M.pad * S, x2 = Math.max(...notes.map((n) => n.x + n.headRx)) + M.pad * S;
      const y1 = Math.min(line.topLineY, ...notes.map((n) => n.y - n.headRy)) - M.reach * S;
      const y2 = Math.max(line.bottomLineY, ...notes.map((n) => n.y + n.headRy)) + M.reach * S;
      return [{ system: first.system, x: x1, y: y1, w: x2 - x1, h: y2 - y1 }];
    });
    const at = columns[0];
    if (!at) return { columns, tag: null };
    const h = tagHeight ?? M.tagHeight * S;
    const line = layout.systems[at.system]!, before = layout.systems[at.system - 1];
    const ceiling = before && before.page === line.page ? before.bottomLineY + M.reach * S : top;
    let y = at.y - M.tagClear * S - h;
    // over the lane's dots, not on them, where the room over them allows
    const over = dots.filter((d) => d.system === at.system && d.y < line.topLineY).map((d) => d.y);
    const clear = over.length > 0 ? Math.min(...over) - M.dotReach * S - h : y;
    if (over.some((d) => d > y - M.dotReach * S && d < y + h + M.dotReach * S) && clear >= ceiling) y = clear;
    y = Math.max(top, y);
    // beside the tags already on the line, never over one
    const row = taken.get(at.system) ?? [];
    let x = at.x + at.w / 2 - tagWidth / 2;
    for (const t of [...row].sort((a, b) => a.x - b.x)) if (x < t.x + t.w + M.tagGap * S && x + tagWidth + M.tagGap * S > t.x) x = t.x + t.w + M.tagGap * S;
    taken.set(at.system, [...row, { x, w: tagWidth }]);
    return { columns, tag: { system: at.system, x, y, w: tagWidth, h } };
  });
}
