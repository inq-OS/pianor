// Covers ft_0_16.AC13, ft_0_16.AC14.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { drawnLines, followScroll, lineAtTop, lineInSight, lineTop, linesNeedDrawing, pageScroll, scrollRange, type ScrollFollow } from './sheetScroll';
import { layoutStaff, type StaffLayout } from './staff';

/** One quarter-note melody of `bars` bars in 4/4 on the right hand. */
function melody(bars: number): Chart {
  const scale = [60, 62, 64, 65, 67, 65, 64, 62];
  return chartWith(Array.from({ length: bars * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: scale[i % scale.length]! })));
}

const VIEW = { width: 1366, height: 560 };
const paged = (bars: number, lines = 2) => layoutStaff(melody(bars), { viewport: VIEW, barsPerLine: 2, linesPerPage: lines });
const strip = (bars: number, lines = 2) => layoutStaff(melody(bars), { viewport: VIEW, barsPerLine: 2, linesPerPage: lines, scroll: true });
const slotTop = (layout: StaffLayout, line: number) => layout.scroll!.firstTop + line * layout.scroll!.pitch;
const slotBottom = (layout: StaffLayout, line: number) => slotTop(layout, line) + layout.scroll!.slot;

describe('ft_0_16.AC13 the sheet as one strip of lines', () => {
  it('stacks every line under the one before on one page, at the size of the paged staff', () => {
    const page = paged(16);
    const sheet = strip(16);
    expect(page.pageCount).toBeGreaterThan(1);
    expect(sheet.pageCount).toBe(1);
    expect(sheet.systems.every((s) => s.page === 0)).toBe(true);
    expect(sheet.staffSpace).toBe(page.staffSpace);
    // the first page's lines stay where they were; the later ones go on downwards, a pitch apart
    expect(sheet.systems[0]!.topLineY).toBeCloseTo(page.systems[0]!.topLineY);
    expect(sheet.systems[1]!.topLineY).toBeCloseTo(page.systems[1]!.topLineY);
    const pitch = sheet.systems[1]!.topLineY - sheet.systems[0]!.topLineY;
    expect(sheet.scroll!.pitch).toBeCloseTo(pitch);
    sheet.systems.forEach((s, i) => expect(s.topLineY).toBeCloseTo(sheet.systems[0]!.topLineY + i * pitch));
    // every line's notes sit in its own slot
    sheet.systems.forEach((s, i) => {
      expect(s.topLineY).toBeGreaterThan(slotTop(sheet, i));
      expect(s.bottomLineY).toBeLessThan(slotBottom(sheet, i));
    });
  });

  it('is as tall as all its lines, and never shorter than the window', () => {
    const sheet = strip(16);
    expect(sheet.scroll!.view).toBe(VIEW.height);
    expect(sheet.height).toBeGreaterThanOrEqual(slotBottom(sheet, sheet.systems.length - 1));
    expect(strip(2).height).toBe(VIEW.height);
  });

  it('scrolls from 0 to the bottom of the last line', () => {
    const sheet = strip(16);
    expect(scrollRange(sheet)).toEqual({ min: 0, max: sheet.height - VIEW.height });
    expect(scrollRange(strip(2))).toEqual({ min: 0, max: 0 });
  });

  it('lays out a paged staff as before when the strip is not asked for', () => {
    expect(paged(16).scroll).toBeUndefined();
  });
});

describe('ft_0_16.AC14 the sheet follows the play', () => {
  const sheet = strip(24, 2);
  const hidden: ScrollFollow = { mode: 'hidden' };
  const ahead = (lines: number): ScrollFollow => ({ mode: 'ahead', lines });
  const visible = (scrollY: number, line: number) => slotTop(sheet, line) >= scrollY - 0.5 && slotBottom(sheet, line) <= scrollY + VIEW.height + 0.5;

  it('stays while the line played is in the window, waiting for a hidden line', () => {
    expect(followScroll(sheet, 0, 0, hidden)).toBe(0);
    expect(followScroll(sheet, 0, 1, hidden)).toBe(0);
  });

  it('brings a hidden line to the top of the window', () => {
    const y = followScroll(sheet, 0, 2, hidden);
    expect(y).toBeCloseTo(slotTop(sheet, 2) - slotTop(sheet, 0));
    expect(visible(y, 2)).toBe(true);
  });

  it('keeps the chosen number of lines below the line played in sight', () => {
    // two lines in the window: one ahead moves as soon as the second line is played
    expect(followScroll(sheet, 0, 0, ahead(1))).toBe(0);
    const y = followScroll(sheet, 0, 1, ahead(1));
    expect(visible(y, 1)).toBe(true);
    expect(visible(y, 2)).toBe(true);
  });

  it('keeps the line played in sight first when the lines ahead do not fit', () => {
    const y = followScroll(sheet, 0, 3, ahead(3));
    expect(visible(y, 3)).toBe(true);
  });

  it('goes back up to a line above the window (the play started over)', () => {
    const far = scrollRange(sheet).max;
    expect(visible(followScroll(sheet, far, 0, hidden), 0)).toBe(true);
    expect(followScroll(sheet, far, 0, ahead(1))).toBe(0);
  });

  it('never scrolls past the ends of the sheet', () => {
    const last = sheet.systems.length - 1;
    expect(followScroll(sheet, 0, last, ahead(2))).toBe(scrollRange(sheet).max);
  });
});

describe('ft_0_16.AC14 the page buttons and keys on the strip', () => {
  const sheet = strip(24, 2);

  it('moves a window of lines down or up, a line at the top, and stops at the ends', () => {
    const down = pageScroll(sheet, 0, 1);
    expect(lineAtTop(sheet, down)).toBe(2);
    expect(pageScroll(sheet, down, -1)).toBe(0);
    expect(pageScroll(sheet, 0, -1)).toBe(0);
    const max = scrollRange(sheet).max;
    expect(pageScroll(sheet, max, 1)).toBe(max);
  });

  it('puts the line half in sight at the top after a scroll by hand', () => {
    const half = (slotTop(sheet, 1) - slotTop(sheet, 0)) / 2;
    expect(lineAtTop(sheet, half)).toBe(0);
    expect(lineAtTop(sheet, pageScroll(sheet, half, 1))).toBe(2);
    expect(pageScroll(sheet, half, -1)).toBe(0);
  });
});

describe('ft_0_16.AC13 a long strip draws only the lines near its window', () => {
  // a whole concert piece on one strip drew all its 50 lines every frame and ran at 15 frames a second
  it('draws a window and a window\'s worth of lines on each side, and every line of a short strip', () => {
    const long = strip(200);
    const near = drawnLines(long, 0);
    expect(near.first).toBe(0);
    expect(near.last).toBeLessThan(long.systems.length - 1);
    const middle = lineTop(long, 50);
    const there = drawnLines(long, middle);
    expect(there.first).toBeLessThan(50);
    expect(there.last).toBeGreaterThan(50);
    for (let line = 0; line < long.systems.length; line++) {
      if (lineInSight(long, middle, line)) expect(line >= there.first && line <= there.last).toBe(true);
    }
    const short = strip(8);
    expect(drawnLines(short, 0)).toEqual({ first: 0, last: short.systems.length - 1 });
  });

  it('asks for new lines only once the window comes near the edge of those drawn', () => {
    const long = strip(200);
    const drawn = drawnLines(long, lineTop(long, 50));
    expect(linesNeedDrawing(long, lineTop(long, 50), drawn)).toBe(false);
    expect(linesNeedDrawing(long, lineTop(long, 51), drawn)).toBe(false);
    expect(linesNeedDrawing(long, lineTop(long, drawn.last), drawn)).toBe(true);
    expect(linesNeedDrawing(long, lineTop(long, Math.max(0, drawn.first - 1)), drawn)).toBe(true);
  });
});
