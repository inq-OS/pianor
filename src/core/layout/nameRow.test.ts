// Covers ft_1_39.AC22: the names of the notes in one row of big letters, clear of the staff lines.
import { describe, expect, it } from 'vitest';
import handsTogether from '../../../tests/golden/hands-together.chart.json';
import { chartSchema, type Chart } from '../chart';
import { lessonChart } from '../lessons/chart';
import { staffItem } from '../lessons/run';
import { NAME_SIZE } from './nameRow';
import { layoutStaff } from './staff';
import type { StaffLayout } from './staffTypes';

const VIEW = { width: 1920, height: 540 };
const lay = (chart: Chart, options: Partial<Parameters<typeof layoutStaff>[1]> = {}): StaffLayout => layoutStaff(chart, { viewport: VIEW, nameRow: true, ...options });
const named = (layout: StaffLayout, staff = 0) => layout.notes.filter((n) => n.staff === staff && n.label !== '');
/** Half a letter in the row, in pixels. */
const half = (layout: StaffLayout) => 0.37 * layout.nameSize! * layout.staffSpace;

describe('the names of the notes in a row (ft_1_39.AC22)', () => {
  // from under the staff to over it, stems both ways
  const tune = lessonChart({ ...staffItem({ notes: [60, 64, 71, 77, 65, 81], marks: [] }), played: 0 }, false);

  it('ft_1_39.AC22 stands under the staff and its lowest note, one row for all, no staff line through a letter', () => {
    const layout = lay(tune), { bottomLineY, cursorTipY } = layout.systems[0]!;
    const rows = new Set(named(layout).map((n) => n.labelY));
    expect(rows.size).toBe(1);
    const [y] = rows;
    expect(y! - half(layout)).toBeGreaterThan(bottomLineY);
    for (const n of layout.notes) expect(y! - half(layout)).toBeGreaterThan(Math.max(n.y + n.headRy, n.stem?.y2 ?? 0));
    // the cursor's arrow points at the row from under it
    expect(cursorTipY).toBeGreaterThan(y! + half(layout));
    expect(layout.nameSize).toBe(NAME_SIZE.row);
  });

  it('ft_1_39.AC22 on a grand staff the upper hand\'s names stand over it and the lower hand\'s under it, in the short gap too', () => {
    for (const staffGap of ['short', 'wide'] as const) {
      const layout = lay(chartSchema.parse(handsTogether), { staffGap, linesPerPage: 1 });
      for (const system of layout.systems) {
        const upper = named(layout).filter((n) => n.system === system.index), lower = named(layout, 1).filter((n) => n.system === system.index);
        expect(new Set(upper.map((n) => n.labelY)).size).toBeLessThanOrEqual(1);
        expect(new Set(lower.map((n) => n.labelY)).size).toBeLessThanOrEqual(1);
        for (const n of upper) {
          expect(n.labelY + half(layout)).toBeLessThan(system.topLineY);
          expect(n.labelY - half(layout)).toBeGreaterThan(system.staves[0]!.arrow.tipY);
        }
        for (const n of lower) expect(n.labelY - half(layout)).toBeGreaterThan(system.bottomLineY);
      }
    }
  });

  it('ft_1_39.AC22 names too close for big letters keep the size of a hint', () => {
    // the three names of a chord stand side by side
    const chords = lessonChart({ ...staffItem({ notes: [60, 64, 67, 62, 65, 69, 64, 67, 71, 60, 64, 67], chords: [3, 3, 3, 3], marks: [] }), played: 0 }, false);
    expect(lay(chords, { viewport: { width: 700, height: 540 } }).nameSize).toBe(NAME_SIZE.hint);
  });

  it('a staff with no row asked is laid out as before', () => {
    const plain = lay(tune, { nameRow: false });
    expect(plain.nameSize).toBeUndefined();
    expect(new Set(named(plain).map((n) => n.labelY)).size).toBeGreaterThan(1);
  });
});
