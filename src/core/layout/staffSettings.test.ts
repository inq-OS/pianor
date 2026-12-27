// Covers ft_0_16.AC2, ft_0_16.AC9, ft_0_16.AC10.
import { describe, expect, it } from 'vitest';
import handsTogether from '../../../tests/golden/hands-together.chart.json';
import littleSteps from '../../../tests/golden/little-steps.chart.json';
import { chartWith } from '../../../tests/helpers/charts';
import { chartSchema, sliceChart } from '../chart';
import { layoutStaff } from './staff';
import { DEFAULT_STAFF_SETTINGS, READABLE_STAFF_SPACE, followOf, layoutForSettings, layoutOnPaper, layoutOverFoot, layoutWholeOnPaper, layoutSection, staffSettingsSchema, type StaffSettings } from './staffSettings';

/** The practice screen's staff area at 1366x768 (the window minus 52 art pixels of bars at 4x). */
const LAPTOP = { width: 1366, height: 768 - 52 * 4 };
const together = chartSchema.parse(handsTogether);
const steps = chartSchema.parse(littleSteps);

describe('staff settings', () => {
  it('default: two lines on the screen, bars per line chosen automatically', () => {
    expect(DEFAULT_STAFF_SETTINGS).toEqual({ lines: 2, barsPerLine: 'auto' });
  });

  it('auto gives a one-hand piece 2 bars on a line and a two-hand piece 4: the biggest notes, and more bars on a tie', () => {
    const one = layoutForSettings(steps, { viewport: LAPTOP }, { lines: 1, barsPerLine: 'auto' });
    expect(one.systems[0]!.barCount).toBe(2);
    expect(one.linesPerPage).toBe(1);
    const two = layoutForSettings(together, { viewport: LAPTOP }, { lines: 1, barsPerLine: 'auto' });
    expect(two.systems[0]!.barCount).toBe(4);
    for (const bars of [2, 4]) {
      const other = layoutStaff(together, { viewport: LAPTOP, barsPerLine: bars, linesPerPage: 1 });
      expect(two.staffSpace).toBeGreaterThanOrEqual(other.staffSpace);
    }
  });

  it('auto never draws smaller notes than either choice would', () => {
    const eighths = chartWith(Array.from({ length: 32 }, (_, i) => ({ tick: i * 240, dur: 240, midi: [60, 62, 64, 65][i % 4]! })));
    for (const piece of [steps, together, eighths]) {
      for (const lines of [1, 2] as const) {
        const auto = layoutForSettings(piece, { viewport: LAPTOP }, { lines, barsPerLine: 'auto' });
        for (const bars of [2, 4] as const) {
          expect(auto.staffSpace).toBeGreaterThanOrEqual(layoutForSettings(piece, { viewport: LAPTOP }, { lines, barsPerLine: bars }).staffSpace);
        }
      }
    }
  });

  it('core_09.AC44 auto gives a piece of sixteenths one bar on a line when two bars would draw it smaller than 20 px between lines', () => {
    const sixteenths = chartWith(Array.from({ length: 64 }, (_, i) => ({ tick: i * 120, dur: 120, midi: [60, 62, 64, 65][i % 4]! })));
    const two = layoutForSettings(sixteenths, { viewport: LAPTOP }, { lines: 1, barsPerLine: 2 });
    expect(two.staffSpace).toBeLessThan(READABLE_STAFF_SPACE);
    const auto = layoutForSettings(sixteenths, { viewport: LAPTOP }, { lines: 1, barsPerLine: 'auto' });
    expect(auto.systems[0]!.barCount).toBe(1);
    expect(auto.fits).toBe(true);
    expect(auto.staffSpace).toBeGreaterThanOrEqual(READABLE_STAFF_SPACE);
    // a piece of eighths keeps its two bars, whatever the size
    const eighths = chartWith(Array.from({ length: 32 }, (_, i) => ({ tick: i * 240, dur: 240, midi: [60, 62, 64, 65][i % 4]! })));
    expect(layoutForSettings(eighths, { viewport: { width: 1024, height: 600 - 52 * 3 } }, { lines: 1, barsPerLine: 'auto' }).systems[0]!.barCount).toBeGreaterThanOrEqual(2);
  });

  it('a chosen number of lines and bars is used as it is', () => {
    const l = layoutForSettings(steps, { viewport: LAPTOP }, { lines: 2, barsPerLine: 2 });
    expect(l.linesPerPage).toBe(2);
    expect(l.systems.map((s) => s.barCount)).toEqual([2, 2]);
    expect(layoutForSettings(together, { viewport: LAPTOP }, { lines: 1, barsPerLine: 2 }).systems[0]!.barCount).toBe(2);
  });

  it('"all" lines with auto bars is the whole piece fitted as before', () => {
    const all = layoutForSettings(together, { viewport: LAPTOP }, { lines: 'all', barsPerLine: 'auto' });
    expect(all).toEqual(layoutStaff(together, { viewport: LAPTOP }));
    expect(all.pageCount).toBe(1);
  });

  it('"all" lines with a chosen number of bars keeps every line on one page', () => {
    const all = layoutForSettings(together, { viewport: LAPTOP }, { lines: 'all', barsPerLine: 2 });
    expect(all.pageCount).toBe(1);
    expect(all.systems.length).toBe(Math.ceil(together.bars.length / 2));
    expect(all.systems.every((s) => s.barCount === 2)).toBe(true);
  });

  it('the save format accepts only the offered choices', () => {
    expect(staffSettingsSchema.parse({ lines: 2, barsPerLine: 4 })).toEqual({ lines: 2, barsPerLine: 4 });
    expect(staffSettingsSchema.parse({ lines: 'all', barsPerLine: 'auto' })).toEqual({ lines: 'all', barsPerLine: 'auto' });
    for (const bad of [{ lines: 5, barsPerLine: 2 }, { lines: 1, barsPerLine: 3 }, { lines: 1 }, {}]) expect(staffSettingsSchema.safeParse(bad).success).toBe(false);
  });

  it('ft_0_16.AC9 three or four lines on the screen are offered, saved and read back; a save from before still loads', () => {
    for (const lines of [3, 4] as const) {
      const saved = JSON.parse(JSON.stringify({ lines, barsPerLine: 'auto' })) as unknown;
      expect(staffSettingsSchema.parse(saved)).toEqual({ lines, barsPerLine: 'auto' });
    }
    for (const old of [{ lines: 1, barsPerLine: 2 }, { lines: 2, barsPerLine: 'auto' }, { lines: 'all', barsPerLine: 4 }]) expect(staffSettingsSchema.parse(old)).toEqual(old);
    const four = layoutForSettings(steps, { viewport: LAPTOP }, { lines: 4, barsPerLine: 2 });
    expect(four.linesPerPage).toBe(Math.min(4, four.systems.length));
  });

  it('ft_0_16.AC10 a grand staff pair counts as one line: two lines on a two-hand piece show two pairs, four staves', () => {
    const two = layoutForSettings(together, { viewport: LAPTOP }, { lines: 2, barsPerLine: 2 });
    expect(two.systems.length).toBeGreaterThanOrEqual(2);
    expect(two.linesPerPage).toBe(2);
    expect(two.systems.filter((s) => s.page === 0).flatMap((s) => s.staves)).toHaveLength(4);
  });
});

describe('a section keeps the size of the whole piece', () => {
  // sixteen bars of quarter notes, so the whole piece needs several lines and a section needs few
  const long = chartWith(Array.from({ length: 64 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65, 67][i % 5]! })));
  const all: StaffSettings[] = [DEFAULT_STAFF_SETTINGS, { lines: 2, barsPerLine: 2 }, { lines: 1, barsPerLine: 4 }, { lines: 'all', barsPerLine: 'auto' }, { lines: 'all', barsPerLine: 2 }];

  it('draws a section with the staff space and bars per line of the whole piece, so the clef and notes do not change size', () => {
    for (const settings of all) {
      const whole = layoutForSettings(long, { viewport: LAPTOP }, settings);
      for (const [first, last] of [[0, 0], [2, 5], [10, 15]] as const) {
        const section = layoutSection(sliceChart(long, first, last), whole, { viewport: LAPTOP }, settings);
        expect(section.staffSpace).toBe(whole.staffSpace);
        expect(section.systems[0]!.barCount).toBe(Math.min(whole.systems[0]!.barCount, last - first + 1));
        // a section shorter than a line keeps the bar width: its line ends early, like the last line of a piece
        expect(section.bars).toHaveLength(last - first + 1);
        expect(section.bars[0]!.width).toBeCloseTo(whole.bars[0]!.width, 6);
        expect(section.fits).toBe(true);
      }
    }
  });

  it('is needed: laid out alone, a short section of a piece shown in full would grow', () => {
    const settings: StaffSettings = { lines: 'all', barsPerLine: 'auto' };
    const whole = layoutForSettings(long, { viewport: LAPTOP }, settings);
    expect(layoutForSettings(sliceChart(long, 2, 3), { viewport: LAPTOP }, settings).staffSpace).toBeGreaterThan(whole.staffSpace);
  });
});

describe('ft_0_16.AC15 when the sheet follows the play', () => {
  it('reads a save from before the setting, keeping one line ahead in sight', () => {
    const old = staffSettingsSchema.parse({ lines: 2, barsPerLine: 'auto' });
    expect(old.follow).toBeUndefined();
    expect(followOf(old)).toEqual({ mode: 'ahead', lines: 1 });
  });

  it('turns each choice into a follow, and refuses one it does not know', () => {
    expect(followOf({ ...DEFAULT_STAFF_SETTINGS, follow: 'hidden' })).toEqual({ mode: 'hidden' });
    for (const lines of [1, 2, 3] as const) expect(followOf({ ...DEFAULT_STAFF_SETTINGS, follow: lines })).toEqual({ mode: 'ahead', lines });
    expect(staffSettingsSchema.safeParse({ lines: 2, barsPerLine: 'auto', follow: 4 }).success).toBe(false);
  });
});

describe('ft_1_39.AC12 a lesson\'s staff stays on its paper', () => {
  const settings: StaffSettings = { lines: 'all', barsPerLine: 'auto' }, options = { viewport: { width: 1280, height: 330 }, minStaffSpace: 12 };
  const long = chartWith(Array.from({ length: 64 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65, 67][i % 5]! })));

  it('turns pages only when all the lines do not fit', () => {
    expect(layoutForSettings(long, options, settings).fits).toBe(false);
    // whatever number of lines the player has set
    for (const lines of [2, 3, 4, 'all'] as const) {
      const paged = layoutOnPaper(long, options, { ...settings, lines });
      expect([paged.fits, paged.pageCount > 1], String(lines)).toEqual([true, true]);
    }
    const room = { viewport: LAPTOP };
    expect(layoutOnPaper(steps, room, settings)).toEqual(layoutForSettings(steps, room, settings));
  });

  it('ft_1_39.AC15 a tune to find a place in is all on its paper, whatever lines the player likes', () => {
    const tune = (count: number) => chartWith(Array.from({ length: count * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 + (i % 3) * 2 })));
    for (const viewport of [{ width: 1900, height: 700 }, { width: 1260, height: 520 }]) for (const lines of [1, 2, 'all'] as const) for (const count of [3, 5, 6, 7]) {
      const whole = layoutWholeOnPaper(tune(count), { viewport, maxStaffSpace: 40, minStaffSpace: 6 }, { lines, barsPerLine: 'auto' });
      expect([whole.fits, whole.pageCount, whole.systems.reduce((sum, line) => sum + line.barCount, 0)], `${count} bars, ${lines} lines, ${viewport.width}`).toEqual([true, 1, count]);
    }
  });

  it('a phrase of five bars on a low paper goes on one line, where its notes are bigger; one of four stays as it was', () => {
    const settings: StaffSettings = { lines: 2, barsPerLine: 'auto' }, options = { viewport: { width: 1900, height: 420 }, maxStaffSpace: 40, minStaffSpace: 6 };
    const bars = (count: number) => chartWith(Array.from({ length: count * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 + (i % 3) * 2 })));
    const five = layoutOnPaper(bars(5), options, settings);
    expect(five.systems).toHaveLength(1);
    expect(five.staffSpace).toBeGreaterThan(layoutForSettings(bars(5), options, settings).staffSpace);
    expect(layoutOnPaper(bars(4), options, settings)).toEqual(layoutForSettings(bars(4), options, settings));
  });
});

describe('a staff over what stands at the foot of its paper', () => {
  const paper = { width: 1920, height: 540 }, foot = 190;
  const lay = (height: number) => layoutOnPaper(steps, { viewport: { ...paper, height } }, DEFAULT_STAFF_SETTINGS);
  const past = (layout: ReturnType<typeof lay>) => layout.systems.at(-1)!.cursorTipY + foot - paper.height;

  it('ft_1_39.AC23 leaves the foot free and keeps the notes as big as the rest of the paper holds', () => {
    const layout = layoutOverFoot(lay, paper.height, past, 8);
    expect(past(lay(paper.height))).toBeGreaterThan(0);
    expect(past(layout)).toBeLessThanOrEqual(0);
    expect(layout.height).toBe(paper.height);
    // no more is given up than the foot itself takes
    expect(layout.staffSpace).toBeGreaterThanOrEqual(lay(paper.height - foot).staffSpace);
  });

  it('is left as it is where the foot is free already', () => {
    expect(layoutOverFoot(lay, paper.height, () => 0, 8)).toEqual(lay(paper.height));
  });
});
