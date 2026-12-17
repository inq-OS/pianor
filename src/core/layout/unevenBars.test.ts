// Covers ft_1_64 rule 12: the uneven bar's mark after a Pulse run.
import { describe, expect, it } from 'vitest';
import { unevenBarMarks } from './unevenBars';

describe('unevenBarMarks', () => {
  const layout = {
    staffSpace: 10,
    systems: [{ bottomLineY: 100 }, { bottomLineY: 300 }],
    bars: [{ index: 0, system: 0, x: 50, width: 200 }, { index: 1, system: 0, x: 250, width: 200 }, { index: 2, system: 1, x: 50, width: 12 }],
    notes: [
      { bar: 1, system: 0, y: 95, headRy: 4, stem: { x: 0, y1: 95, y2: 60, up: true } },
      { bar: 0, system: 0, y: 110, headRy: 4, stem: { x: 0, y1: 110, y2: 75, up: true } },
      { bar: 2, system: 1, y: 280, headRy: 4, stem: { x: 0, y1: 280, y2: 315, up: false } },
    ],
  } as unknown as Parameters<typeof unevenBarMarks>[0];

  it('puts a bracket under each uneven bar, from bar line to bar line, under its own line of staves', () => {
    expect(unevenBarMarks(layout, [1])).toEqual([{ system: 0, x: 251.5, y: 111, width: 197, height: 3.5, rise: 7 }]);
    expect(unevenBarMarks(layout, [2])[0]).toMatchObject({ system: 1, width: 10 });
    expect(unevenBarMarks(layout, [])).toEqual([]);
  });

  it('goes under a note head or a stem that reaches below the staff, so it never crosses a note', () => {
    expect(unevenBarMarks(layout, [0])[0]!.y).toBe(120);
    expect(unevenBarMarks(layout, [2])[0]!.y).toBe(321);
  });
});
