import { describe, expect, it } from 'vitest';
import { dayMark, MARK_SIZE, paintDays, practiceBox, type DayBox } from './calendar';

const day = (more: Partial<DayBox>): DayBox => ({ box: { x: 0, y: 0, w: 40, h: 36 }, tint: 0, marks: [], today: false, chosen: false, ...more });

describe("the calendar's days in ink (ft_1_26.AC4)", () => {
  it('ft_1_26.AC4 all four marks fit in a day, each a shape of its own', () => {
    const marks = ['due', 'test', 'lesson', 'note'] as const;
    const plain = paintDays(41, 37, [day({})]), full = paintDays(41, 37, [day({ marks })]);
    const inked = marks.map((m) => dayMark(m).pixels.filter(Boolean).length).reduce((a, b) => a + b, 0);
    expect(full.pixels.filter((p, i) => p !== plain.pixels[i])).toHaveLength(inked);
    expect(new Set(marks.map((m) => [...dayMark(m).pixels].map((p) => (p ? 1 : 0)).join(''))).size).toBe(4);
  });

  it('tints a day of practice, and frames today and the chosen day apart', () => {
    const at = (box: DayBox, x: number, y: number) => paintDays(41, 37, [box]).pixels[y * 41 + x];
    expect(at(day({ tint: 3 }), 20, 10)).toBe(4);
    expect(at(day({}), 20, 10)).toBe(0);
    expect(at(day({ today: true }), 1, 10)).not.toBe(at(day({ chosen: true }), 1, 10));
    expect(practiceBox().width).toBe(3 * (MARK_SIZE + 3) + 1);
  });
});
