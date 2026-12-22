// Covers ft_1_68.AC7.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { gapSlots, scrapBoxes, scrapStaffSpace } from './gapSlots';
import { layoutStaff } from './staff';

const chart = chartWith([
  { tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 79 }, { tick: 960, dur: 960, midi: 66 },
  { tick: 1920, dur: 480, midi: 62 }, { tick: 2400, dur: 240, midi: 64 }, { tick: 2640, dur: 240, midi: 65 }, { tick: 2880, dur: 960, midi: 67 },
]);
const layout = layoutStaff(chart, { viewport: { width: 700, height: 500 }, barsPerLine: 4 });
const column = (index: number) => layout.notes.find((n) => n.index === index)!.column;

describe('the empty places of missing notes', () => {
  it('ft_1_68.AC7: a slot stands over its note\'s column and says nothing of its height', () => {
    const slots = gapSlots(layout, [0, 1, 2]);
    expect(slots.map((s) => s.note)).toEqual([0, 1, 2]);
    for (const s of slots) expect(s.x + s.w / 2).toBeCloseTo(column(s.note));
    // a low, a high and a sharp note: the same box
    expect(new Set(slots.map((s) => `${s.y} ${s.h}`)).size).toBe(1);
  });

  it('ft_1_68.AC7: slots of neighbour notes never touch each other, another note\'s column or a bar line', () => {
    const slots = gapSlots(layout, chart.notes.map((_, i) => i));
    slots.slice(1).forEach((s, i) => expect(slots[i]!.x + slots[i]!.w).toBeLessThan(s.x));
    for (const s of slots) for (const b of layout.barlines) expect(b.x > s.x && b.x < s.x + s.w, `note ${s.note}, line at ${b.x}`).toBe(false);
  });

  it('ft_1_68.AC7: a note that is not laid out has no slot', () => {
    expect(gapSlots(layout, [99])).toEqual([]);
  });

  it('ft_1_68.AC7: the scraps stand side by side in the middle of their room, and shrink to fit it', () => {
    const wide = scrapBoxes(3, { x: 0, y: 10, w: 1000, h: 60 }, 1.5, 20);
    expect(wide.map((b) => [b.x, b.w])).toEqual([[345, 90], [455, 90], [565, 90]]);
    const narrow = scrapBoxes(3, { x: 0, y: 10, w: 200, h: 60 }, 1.5, 20);
    expect(narrow[0]!.x).toBeCloseTo(0);
    expect(narrow[2]!.x + narrow[2]!.w).toBeCloseTo(200);
  });

  it('ft_1_68.AC7: a fallen note stays whole on its scrap, however far off the staff', () => {
    const box = { width: 330, height: 320 }, staffSpace = scrapStaffSpace(box.width, box.height);
    for (const midi of [55, 57, 65, 84, 88]) {
      const scrap = layoutStaff(chartWith([{ tick: 0, dur: 480, midi }]), { viewport: box, staffSpace });
      const note = scrap.notes[0]!, head = 1.5 * staffSpace;
      expect([note.y - head > 0, note.y + head < box.height, note.column + head < box.width], `key ${midi}`).toEqual([true, true, true]);
    }
  });
});
