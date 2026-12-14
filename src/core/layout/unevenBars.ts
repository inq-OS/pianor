import type { StaffLayout } from './staffTypes';

/**
 * The red bracket under each uneven bar after a Pulse run (ft_1_64 rule 12): a thick line from bar line to bar line under the
 * bar's lowest staff line, or under its lowest note head or stem when one reaches lower, its ends turned up by `rise`, in
 * layout units. Pure: the staff view only draws it. `AX-3 provisional:` its place and size.
 */
export function unevenBarMarks(layout: Pick<StaffLayout, 'bars' | 'systems' | 'staffSpace' | 'notes'>, bars: readonly number[]): { system: number; x: number; y: number; width: number; height: number; rise: number }[] {
  const S = layout.staffSpace;
  const wanted = new Set(bars);
  return layout.bars.filter((b) => wanted.has(b.index)).map((b) => {
    const inset = Math.min(0.15 * S, b.width / 4);
    const lowest = layout.notes
      .filter((n) => n.bar === b.index && n.system === b.system)
      .reduce((low, n) => Math.max(low, n.y + n.headRy, n.stem && !n.stem.up ? n.stem.y2 : -Infinity), -Infinity);
    const y = Math.max(layout.systems[b.system]!.bottomLineY + 1.1 * S, lowest + 0.6 * S);
    return { system: b.system, x: b.x + inset, y, width: Math.max(S, b.width - 2 * inset), height: 0.35 * S, rise: 0.7 * S };
  });
}
