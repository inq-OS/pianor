import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { laneDots } from './beatLane';
import { highestInk, markHeight } from './markHeight';
import { layoutStaff } from './staff';

/** Heights in staff spaces down the sheet: the mark's usual place `base`, the lane's dots and the mistake rings by it. */
describe('markHeight', () => {
  it('stays at its usual place with nothing by it', () => {
    expect(markHeight({ base: 5, dots: [], rings: [] })).toBe(5);
    // a dot or a ring well below it is not by it
    expect(markHeight({ base: 5, dots: [7], rings: [7] })).toBe(5);
  });

  it('stands over the dots, and further over a mistake ring', () => {
    expect(markHeight({ base: 5, dots: [5], rings: [] })).toBeCloseTo(3.9);
    expect(markHeight({ base: 5, dots: [], rings: [5.4] })).toBeCloseTo(3);
    expect(markHeight({ base: 5, dots: [5], rings: [5.4] })).toBeCloseTo(3);
  });

  it('stands over a ring it would meet only once the dots have lifted it', () => {
    expect(markHeight({ base: 5, dots: [4.95], rings: [3.55] })).toBeCloseTo(1.3);
  });

  it('on a first line with little room goes up to the top of the sheet, and never falls back onto the ring', () => {
    // the ring's centre at 2.7: 2.4 over it is off the sheet, the top is still 2.1 clear of it
    expect(markHeight({ base: 2.25, dots: [], rings: [2.7] })).toBeCloseTo(1.3);
    expect(markHeight({ base: 2.25, dots: [2.25], rings: [2.7] })).toBeCloseTo(1.3);
  });

  it('with no room over the ring at all still stands over the dots', () => {
    expect(markHeight({ base: 2.6, dots: [2.6], rings: [1.9] })).toBeCloseTo(1.5);
  });

  it('stands close over the dots rather than half off the top of the sheet', () => {
    expect(markHeight({ base: 2.1, dots: [2.05], rings: [] })).toBeCloseTo(1.3);
  });

  it('with no room over the dots either stays where it was', () => {
    expect(markHeight({ base: 1.2, dots: [1.2], rings: [] })).toBe(1.2);
    expect(markHeight({ base: 1.2, dots: [], rings: [1.6] })).toBe(1.2);
  });

  it('ft_1_36.AC9 stands over a high note or beam under it where the sheet has the room, and over dots it meets there', () => {
    expect(markHeight({ base: 5, dots: [], rings: [], ink: 6 })).toBe(5);
    expect(markHeight({ base: 5, dots: [], rings: [], ink: 4 })).toBeCloseTo(3.2);
    expect(markHeight({ base: 5, dots: [3], rings: [], ink: 4 })).toBeCloseTo(1.9);
    // no room on the sheet: it stays, never cut off at the top
    expect(markHeight({ base: 2, dots: [], rings: [], ink: 1 })).toBe(2);
    expect(markHeight({ base: 5, dots: [], rings: [], ink: 4, ceiling: 3 })).toBe(5);
  });

  it('ft_1_36.AC9 finds the highest ink under the mark alone: heads, stems and beams of the top staff', () => {
    const note = (x: number, y: number, over: object = {}) => ({ system: 0, staff: 0, x, y, headRx: 5, headRy: 4, stem: null, accidental: null, ...over });
    const layout = {
      staffSpace: 10,
      notes: [note(10, 60, { stem: { x: 15, y1: 60, y2: 25, up: true } }), note(100, 5), note(12, 1, { system: 1 }), note(12, 2, { staff: 1 })],
      beams: [{ system: 0, staff: 0, x1: 15, x2: 40, y: 20 }],
    } as unknown as Parameters<typeof highestInk>[0];
    expect(highestInk(layout, 0, 0, 12)).toBe(25);
    expect(highestInk(layout, 0, 0, 30)).toBe(20);
    expect(highestInk(layout, 0, 50, 80)).toBe(Infinity);
    expect(highestInk(layout, 0, 90, 120)).toBe(1);
  });

  it('ft_1_36.AC9 a song keeps room on its first line for a part name over the lane\'s dots, inside the torn edge of the paper', () => {
    const chart = chartFromAbc('c c g g | a a g2 |]');
    const nameTop = (nameRoom: boolean) => {
      const layout = layoutStaff(chart, { viewport: { width: 1280, height: 200 }, nameRoom });
      const S = layout.staffSpace, dots = laneDots(layout, chart, 'above').filter((d) => d.system === 0).map((d) => d.y / S);
      expect(dots.length).toBeGreaterThan(0);
      return markHeight({ base: layout.systems[0]!.topLineY / S - 1.95, dots, rings: [] }) - 0.55;
    };
    expect(nameTop(true)).toBeGreaterThan(0.5);
  });

  it('has room for a section\'s marks over the first line at the same note size, with nothing more to scroll', () => {
    const chart = chartFromAbc('C C G G | A A G2 | F F E E | D D C2 |]');
    const sheet = (markRoom: boolean) => layoutStaff(chart, { viewport: { width: 1280, height: 540 }, scroll: true, barsPerLine: 2, linesPerPage: 2, markRoom });
    const plain = sheet(false), marked = sheet(true), S = plain.staffSpace;
    expect(marked.staffSpace).toBe(S);
    expect(marked.height).toBe(plain.height);
    const mark = (layout: typeof plain) => {
      const base = layout.systems[0]!.topLineY / S - 1.95;
      return markHeight({ base, dots: laneDots(layout, chart, 'above').filter((d) => d.system === 0).map((d) => d.y / S), rings: [] });
    };
    // over the dots and clear of the paper's torn edge
    expect(mark(marked)).toBeGreaterThanOrEqual(1.3);
    expect(mark(marked)).toBeLessThan(Math.min(...laneDots(marked, chart, 'above').map((d) => d.y / S)) - 0.7);
  });
});
