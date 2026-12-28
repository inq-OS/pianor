// Covers ft_0_16.AC7 (bar numbers setting), ft_1_20.AC19 (the bubble on a bar's number).
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { BAR_NUMBER, BAR_NUMBER_MODES, DEFAULT_BAR_NUMBER_SETTINGS, barNumberBox, barNumberPlaces, barNumberSettingsSchema, barNumbersToShow, barOfNumberAt } from './barNumbers';
import { layoutStaff } from './staff';
import { toChart } from '../editor/chart';
import { emptyPiece } from '../editor/model';
import { editorStaff } from '../editor/staff';

const numbers = (mode: Parameters<typeof barNumbersToShow>[0], barCount: number, firstBar = 0, firstPrinted: 0 | 1 = 1) => barNumbersToShow(mode, barCount, firstBar, firstPrinted).map((b) => b.number);

describe('bar numbers', () => {
  it('default is off and the modes are the set ones, every bar added after first', () => {
    expect(DEFAULT_BAR_NUMBER_SETTINGS).toEqual({ mode: 'off' });
    expect(BAR_NUMBER_MODES).toEqual(['off', 'first', 'every', 'every2', 'every4']);
    expect(barNumberSettingsSchema.safeParse({ mode: 'every3' }).success).toBe(false);
  });

  it('every bar numbers each bar, in a section too, and a save from before it still reads', () => {
    expect(numbers('every', 5)).toEqual([1, 2, 3, 4, 5]);
    expect(numbers('every', 3, 5)).toEqual([6, 7, 8]);
    for (const mode of ['off', 'first', 'every2', 'every4']) expect(barNumberSettingsSchema.parse({ mode })).toEqual({ mode });
  });

  it('off shows nothing', () => {
    expect(barNumbersToShow('off', 8)).toEqual([]);
  });

  it('first shows only bar 1', () => {
    expect(barNumbersToShow('first', 8)).toEqual([{ index: 0, number: 1 }]);
  });

  it('every 2nd shows bars 1, 3, 5 ... and every 4th bars 1, 5, 9 ...', () => {
    expect(numbers('every2', 8)).toEqual([1, 3, 5, 7]);
    expect(numbers('every4', 10)).toEqual([1, 5, 9]);
  });

  it('a one-bar piece and an empty chart are fine', () => {
    expect(numbers('every4', 1)).toEqual([1]);
    expect(numbers('every2', 0)).toEqual([]);
  });

  it('a practised section keeps the numbers of the whole piece, and always labels its first bar', () => {
    // bars 6 to 12 of the piece (0-based 5 to 11) as a chart of 7 bars
    expect(barNumbersToShow('first', 7, 5)).toEqual([{ index: 0, number: 6 }]);
    expect(numbers('every2', 7, 5)).toEqual([6, 7, 9, 11]);
    expect(numbers('every4', 7, 5)).toEqual([6, 9]);
  });

  it('core_09.AC25 with a pick-up the first bar drawn is 0 and the first full bar 1, as printed; every 2nd is then 1, 3, 5', () => {
    expect(barNumbersToShow('first', 5, 0, 0)).toEqual([{ index: 0, number: 0 }]);
    expect(numbers('every', 5, 0, 0)).toEqual([0, 1, 2, 3, 4]);
    expect(numbers('every2', 6, 0, 0)).toEqual([0, 1, 3, 5]);
    // a section from the piece's bar index 3 is printed bar 3
    expect(barNumbersToShow('first', 2, 3, 0)).toEqual([{ index: 0, number: 3 }]);
  });
});

describe('barNumberPlaces', () => {
  const layoutOf = (midi: number) => layoutStaff(chartWith([{ tick: 0, dur: 1920, midi: 67 }, { tick: 1920, dur: 480, midi }, { tick: 2400, dur: 480, midi: 67 }, { tick: 2880, dur: 960, midi: 67 }]), { viewport: { width: 1366, height: 768 }, staffSpace: 20 });

  it('ft_0_16.AC7 bar 100 stands clear of a high first note, its ledger lines and its name', () => {
    for (const midi of [79, 81, 84, 88]) {
      const layout = layoutOf(midi);
      const S = layout.staffSpace;
      const [place] = barNumberPlaces(layout, [{ index: 1, number: 100 }]);
      const box = { x1: place!.x, x2: place!.x + place!.width, y1: place!.y - (BAR_NUMBER.height * S) / 2, y2: place!.y + (BAR_NUMBER.height * S) / 2 };
      const n = layout.notes.find((g) => g.bar === 1)!;
      const inks = [
        { x1: n.x - n.headRx, x2: n.x + n.headRx, y1: n.y - n.headRy, y2: n.y + n.headRy },
        { x1: n.column - 0.33 * S, x2: n.column + 0.33 * S, y1: n.labelY - 0.55 * S, y2: n.labelY + 0.55 * S },
        ...n.ledgerLines.map((l) => ({ x1: l.x1, x2: l.x2, y1: l.y, y2: l.y })),
      ];
      for (const ink of inks) expect(box.x1 < ink.x2 && box.x2 > ink.x1 && box.y1 < ink.y2 && box.y2 > ink.y1, `midi ${midi}`).toBe(false);
      expect(box.y1).toBeGreaterThanOrEqual(0);
    }
  });

  it('ft_0_16.AC7 over a note inside the staff the number stands right of its bar line, in the row of the others', () => {
    const layout = layoutOf(67);
    const S = layout.staffSpace;
    const bar = layout.bars[1]!;
    expect(barNumberPlaces(layout, [{ index: 1, number: 100 }])).toEqual([{ index: 1, number: 100, system: bar.system, x: bar.x + 0.25 * S, y: layout.systems[bar.system]!.topLineY - 1.95 * S, width: expect.closeTo(1.76 * S) }]);
  });

  it('core_09.AC110 a number under an octave line stands over it, one beside it stays in its row', () => {
    const chart = chartWith([0, 1920, 3840].map((tick) => ({ tick, dur: 1920, midi: 79 })));
    const layout = layoutStaff({ ...chart, directions: [{ track: chart.tracks[0]!.id, kind: '8va', startTick: 0, endTick: 3840 }] }, { viewport: { width: 1366, height: 768 }, staffSpace: 20 });
    const S = layout.staffSpace, line = layout.octaves![0]!;
    const [, second, third] = barNumberPlaces(layout, [0, 1, 2].map((index) => ({ index, number: index + 1 })));
    expect(second!.y + (BAR_NUMBER.height * S) / 2).toBeLessThan(line.y - 0.6 * S);
    expect(third!.y).toBe(layout.systems[0]!.topLineY - 1.95 * S);
  });

  it('core_09.AC117 a number under the bracket of an ending stands over it, the bars before and after keep theirs in the row', () => {
    const chart = chartWith([0, 1920, 3840, 5760].map((tick) => ({ tick, dur: 1920, midi: 67 })));
    const layout = layoutStaff({ ...chart, repeats: [{ startBar: 0, endBar: 1, endings: { first: { startBar: 1, endBar: 1 }, second: { startBar: 2, endBar: 2 } } }] }, { viewport: { width: 1366, height: 768 }, staffSpace: 20 });
    const S = layout.staffSpace, row = layout.systems[0]!.topLineY - 1.95 * S;
    const places = barNumberPlaces(layout, [0, 1, 2, 3].map((index) => ({ index, number: index + 1 })));
    expect(places.map((p) => (p.y + (BAR_NUMBER.height * S) / 2 < layout.endings![0]!.y ? 'over' : p.y === row ? 'row' : 'met'))).toEqual(['row', 'over', 'over', 'row']);
  });
});

describe('the bar whose number is under the pointer (ft_1_20.AC19)', () => {
  const piece = emptyPiece({ title: 'T', hands: 'both', beats: 4, bars: 12 });
  const chart = toChart(piece, { id: 'draft' });
  const layout = editorStaff(piece, chart, { width: 1536, height: 620 });
  const all = barNumbersToShow('every', 12);

  it('ft_1_20.AC19 ft_1_02d.AC62 finds every number on its page and nothing on the staff under it', () => {
    for (const n of all) {
      const box = barNumberBox(layout, n)!;
      const system = layout.systems[layout.bars[n.index]!.system]!;
      expect(barOfNumberAt(layout, all, { x: box.x + box.w / 2, y: box.y + box.h / 2 }, system.page)).toBe(n.index);
      expect(barOfNumberAt(layout, all, { x: box.x + box.w / 2, y: box.y + box.h / 2 }, 99)).toBeNull();
      expect(barOfNumberAt(layout, all, { x: box.x, y: system.topLineY }, system.page)).toBeNull();
      // ft_1_02d.AC62: a wide press area, away from the staff
      const S = layout.staffSpace;
      expect(barOfNumberAt(layout, all, { x: box.x + box.w + 0.9 * S, y: box.y - 1.9 * S }, system.page)).toBe(n.index);
      expect(barOfNumberAt(layout, all, { x: box.x, y: box.y - 2.1 * S }, system.page)).toBeNull();
    }
    expect(barNumberBox(layout, { index: 99, number: 100 })).toBeNull();
  });
});
