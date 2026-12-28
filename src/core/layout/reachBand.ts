import { midiToSpelling, staffPosition, type Chart, type Spelling } from '../chart';
import { keyAt } from '../chart/key';
import type { StaffLayout, SystemLayout } from './staffTypes';

/**
 * The band of the keys the tune may use (ft_1_72 rule 2), on every line of the staff: from the lowest key's place to the
 * highest's, so a note inside it can be used and one outside it cannot. Pure, in layout pixels.
 */
export interface ReachBand {
  readonly system: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** In staff spaces: the band starts so far left of its line's first note, and its edges lie half way from its outer keys' places to the next ones. */
const LEFT = 1.4;
const EDGE = 0.25;

/** `reach` on each line of `layout`, the staff of `chart`: on the first staff of a line, where the melody stands. */
export function reachBands(layout: StaffLayout, chart: Chart, reach: { readonly low: number; readonly high: number }): ReachBand[] {
  const S = layout.staffSpace;
  // as a note of that line writes the key, else one of the tune, so the band's edge is the note's own place
  const written = (midi: number, { firstBar, barCount }: SystemLayout): Spelling => {
    const same = chart.notes.filter((n) => n.midi === midi), onLine = same.filter((n) => n.bar >= firstBar && n.bar < firstBar + barCount);
    return (onLine.at(-1) ?? same.at(-1))?.spelling ?? midiToSpelling(midi, keyAt(chart.keyMap, chart.notes.at(-1)!.tick).fifths < 0);
  };
  return layout.systems.flatMap((system, s) => {
    const staff = system.staves[0]!;
    const notes = layout.notes.filter((n) => n.system === s);
    if (notes.length === 0) return [];
    const x = Math.min(...notes.map((n) => n.column)) - LEFT * S;
    const right = Math.max(...layout.staffLines.filter((l) => l.system === s).map((l) => l.x2));
    // one band for each clef the line is read in (core_09.AC90)
    return [{ x, clef: staff.clef }, ...(staff.clefChanges ?? [])].map((part, i, all) => {
      const at = (spelling: Spelling) => staff.bottomLineY - (staffPosition(spelling, part.clef) * S) / 2;
      const y = at(written(reach.high, system)) - EDGE * S;
      return { system: s, x: part.x, y, w: (all[i + 1]?.x ?? right) - part.x, h: at(written(reach.low, system)) + EDGE * S - y };
    });
  });
}
