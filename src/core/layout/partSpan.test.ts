// Covers ft_1_68.AC10.
import { expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { partSpan } from './partSpan';
import { layoutStaff } from './staff';

it('ft_1_68.AC10 a part reaches to its bar lines, and to midway between two notes where it ends inside a bar', () => {
  const chart = chartFromAbc('C2 G2 | A2 z2 | F2 D2 | G4 |]');
  const layout = layoutStaff(chart, { viewport: { width: 1200, height: 400 }, barsPerLine: 4 });
  const [first, second] = layout.bars;
  expect(partSpan(layout, chart, 0, 1920)).toEqual({ left: first!.x, right: first!.x + first!.width });
  const { column: c } = layout.notes[0]!, { column: g } = layout.notes[1]!;
  expect(partSpan(layout, chart, 0, 960)).toEqual({ left: first!.x, right: (c + g) / 2 });
  expect(partSpan(layout, chart, 960, 1920)).toEqual({ left: (c + g) / 2, right: first!.x + first!.width });
  // a rest is a sign to stand clear of as well
  const { left, right } = partSpan(layout, chart, 2880, 3840);
  expect(left).toBeGreaterThan(layout.notes[2]!.column);
  expect(left).toBeLessThan(layout.rests[0]!.x);
  expect(right).toBe(second!.x + second!.width);
});
