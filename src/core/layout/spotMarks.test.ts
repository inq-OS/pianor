import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { SPOT_MARK, spotMarks, spotTagHeight } from './spotMarks';
import { layoutStaff } from './staff';

const piece = chartFromAbc('C D E F | G A B c | c B A G | F E D C |');
const layout = layoutStaff(piece, { viewport: { width: 1200, height: 600 }, barsPerLine: 2 });

describe('the counted mistakes on the staff (ft_1_67 rule 11)', () => {
  it('ft_1_67.AC7 a column stands over each step of a chip and one tag over the first', () => {
    const [place] = spotMarks(layout, [{ steps: [[5], [7]], tagWidth: 60 }]);
    expect(place!.columns).toHaveLength(2);
    const note = layout.notes.find((n) => n.index === 5)!;
    const [first] = place!.columns;
    expect(note.x).toBeGreaterThan(first!.x);
    expect(note.x).toBeLessThan(first!.x + first!.w);
    expect(note.y).toBeGreaterThan(first!.y);
    expect(note.y).toBeLessThan(first!.y + first!.h);
    expect(place!.tag!.x + 30).toBeCloseTo(first!.x + first!.w / 2);
  });

  it('two stages with mistakes at one step have their tags side by side', () => {
    const [a, b, c] = spotMarks(layout, [{ steps: [[5]], tagWidth: 60 }, { steps: [[5]], tagWidth: 60 }, { steps: [[6]], tagWidth: 60 }]);
    expect(b!.tag!.x).toBeGreaterThan(a!.tag!.x + 60);
    expect(c!.tag!.x >= b!.tag!.x + 60 || c!.tag!.x + 60 <= a!.tag!.x).toBe(true);
  });

  it('a tag on the first line stays under the sheet\'s torn edge', () => {
    const free = spotMarks(layout, [{ steps: [[1]], tagWidth: 60 }])[0]!.tag!.y;
    expect(spotMarks(layout, [{ steps: [[1]], tagWidth: 60 }], { top: free + 5 })[0]!.tag!.y).toBe(free + 5);
  });

  it('a tag on a small staff stays big enough to read', () => {
    expect(spotTagHeight(30, 1080)).toBe(SPOT_MARK.tagHeight * 30);
    expect(spotTagHeight(8, 1080)).toBeGreaterThan(SPOT_MARK.tagHeight * 8 * 2);
  });

  it('a step that is not in the staff laid out has no mark', () => {
    expect(spotMarks(layout, [{ steps: [[999]], tagWidth: 60 }])).toEqual([{ columns: [], tag: null }]);
  });
});
