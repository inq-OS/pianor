/**
 * What another clef would change on the staff, for its preview before it is written (core_09.AC114, d286): the clef, and each
 * note head on the line or space it moves to. All of it is placed on the staff as it stands now. Pure.
 */
import { clefsOf } from '../chart/clefs';
import { staffPosition, type Clef } from '../chart/pitch';
import type { Chart } from '../chart/schema';
import type { StaffLayout } from './staffTypes';

export interface ClefPreview {
  /** The clefs the edit writes and the ones it takes away; `scale` as in `StaffLayout.clefChanges`, 1 at a line's start. */
  added: { system: number; clef: Clef; x: number; y: number; scale: number }[];
  gone: { system: number; clef: Clef; x: number; y: number; scale: number }[];
  heads: { system: number; x: number; y: number; rx: number; ry: number }[];
}

/** As in `staff.ts`: a clef inside the music against the one at a line's start. */
const SMALL = 0.72, GAP = 0.35;
/** The two clefs' widths, and the line of the staff each stands on, from the top one, in staff spaces. */
const WIDTH = { treble: 2.6, bass: 3 } as const;
const top = (clef: Clef, scale: number): number => (clef === 'treble' ? 3 - 4.5 * scale : 1 - scale);

export function clefPreview(layout: StaffLayout, now: Chart, after: Chart): ClefPreview {
  const S = layout.staffSpace, was = clefsOf(now), is = clefsOf(after);
  const missing = (from: Chart, other: Chart) => (from.clefChanges ?? []).filter((c) => !(other.clefChanges ?? []).some((o) => o.track === c.track && o.tick === c.tick && o.clef === c.clef));
  const added = missing(after, now).flatMap(({ track, tick, clef }) => {
    const at = now.bars.find((b) => tick >= b.startTick && tick < b.endTick), own = at && layout.bars[at.index];
    if (!at || !own) return [];
    // at a bar line it stands before the line, so at the end of the bar before
    const atLine = tick === at.startTick, bar = atLine ? layout.bars[at.index - 1] : own;
    const staff = bar && layout.systems[bar.system]?.staves.find((s) => s.trackId === track);
    if (!bar || !staff) return [];
    const x = atLine ? bar.x + bar.width : bar.columns?.find((c) => c.tick === tick - at.startTick)?.x;
    if (x === undefined) return [];
    const right = x - (atLine ? GAP : 1) * S;
    return [{ system: bar.system, clef, x: right - WIDTH[clef] * SMALL * S, y: staff.topLineY + top(clef, SMALL) * S, scale: SMALL }];
  });
  const goneTicks = missing(now, after);
  const gone = (layout.clefChanges ?? []).filter((c) => goneTicks.some((g) => g.tick === c.tick && g.track === layout.systems[c.system]!.staves[c.staff]!.trackId));
  // the clef a line starts in
  const starts = layout.systems.flatMap((system) => {
    const first = layout.bars.find((b) => b.system === system.index), tick = first ? now.bars[first.index]!.startTick : 0;
    return system.staves.flatMap((staff) => {
      const clef = is(staff.trackId, tick), at = layout.clefs.find((c) => c.system === system.index && c.staff === staff.index);
      return at && clef !== was(staff.trackId, tick) ? [{ system: system.index, clef, x: at.x, y: staff.topLineY + top(clef, 1) * S, scale: 1 }] : [];
    });
  });
  const heads = layout.notes.flatMap((n) => {
    const { track, tick, spelling } = now.notes[n.index]!;
    const by = staffPosition(spelling, is(track, tick)) - staffPosition(spelling, was(track, tick));
    return by === 0 ? [] : [{ system: n.system, x: n.x, y: n.y - (by * S) / 2, rx: n.headRx, ry: n.headRy }];
  });
  return { added: [...added, ...starts], gone: gone.map(({ system, clef, x, y, scale }) => ({ system, clef, x, y, scale })), heads };
}
