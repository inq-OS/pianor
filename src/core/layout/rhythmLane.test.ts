// Covers ft_1_78.AC6's drawing: the one-line staff, and the lanes and numbers that stand under its notes.
import { describe, expect, it } from 'vitest';
import { askOf, RHYTHM_BARS } from '../../../tests/helpers/rhythm';
import { rhythmItems, rhythmQuestion } from '../lessons/rhythm';
import { roundBars, type RhythmQuestion } from '../rhythm';
import { askedBoxes, beatMarks, beatNumber, countSigns, lackOf, pressBoxes, rhythmX } from './rhythmLane';
import { layoutStaff } from './staff';

const viewport = { width: 1600, height: 500 };
const questions: RhythmQuestion[] = [2, 4, 8, 12, 17].flatMap((level) => [1, 2, 3].flatMap((seed) => roundBars(RHYTHM_BARS, askOf(level, { seed: `${seed}` }))));
const line = (q: RhythmQuestion) => ({ layout: lay(q), chart: q.chart });
const lay = (q: RhythmQuestion) => layoutStaff(q.chart, { viewport, barsPerLine: q.chart.bars.length, ...(q.step === 'play' ? { fullNotesAtStart: true } : { oneLine: true }) });

describe('a rhythm on one line (ft_1_78 rule 6)', () => {
  it('one line with a percussion clef, every head on it, every stem and beam up; a played bar keeps its five lines', () => {
    for (const q of questions) {
      const layout = lay(q);
      expect(layout.fits).toBe(true);
      if (q.step === 'play') {
        expect([layout.staffLines.length, layout.percussion]).toEqual([5, undefined]);
        continue;
      }
      const y = layout.staffLines[0]!.y;
      expect([layout.staffLines.length, layout.clefs.length, layout.percussion?.length]).toEqual([1, 0, 1]);
      for (const n of layout.notes) expect([n.y, n.stem?.up ?? true], q.bar.id).toEqual([y, true]);
      expect(layout.beams.every((b) => b.up)).toBe(true);
      for (const r of layout.rests) expect(r.y).toBe(y);
      for (const b of layout.barlines) expect((b.y1 + b.y2) / 2).toBeCloseTo(y);
    }
  });

  it('every note and rest stands at its beat, a whole note too, so the lane under it is the bar in time', () => {
    for (const q of questions) {
      const layout = lay(q);
      layout.notes.forEach((n) => expect(n.x, q.bar.id).toBeCloseTo(rhythmX({ layout, chart: q.chart }, q.chart.notes[n.index]!.tick)));
      layout.rests.forEach((r) => expect(r.x, q.bar.id).toBeCloseTo(rhythmX({ layout, chart: q.chart }, q.chart.rests[r.index]!.tick)));
    }
  });
});

describe('a bar of several measures (ft_1_39.AC13)', () => {
  const texts = ['4 4 4 4~ + 4 4 2', '3/4: 4 4 4 + 2 4', '2/4: 4 4 + 2', '4 4 4 4 + (4 4 4 4) + (4 4 4 4)'];
  const drawn = texts.map((text) => { const { chart } = rhythmQuestion(rhythmItems(text)[0]!, 60); return { text, staff: { chart, layout: layoutStaff(chart, { viewport, oneLine: true }) } }; });

  it('stands on one system, every note over its beat, the count from 1 in each measure', () => {
    for (const { text, staff } of drawn) {
      const { chart, layout } = staff;
      expect([layout.fits, layout.systems.length], text).toEqual([true, 1]);
      layout.notes.forEach((n) => expect(n.x, text).toBeCloseTo(rhythmX(staff, chart.notes[n.index]!.tick)));
      // every beat, and each measure's end
      expect(beatMarks(staff)).toHaveLength(chart.bars.at(-1)!.endTick / 480 + chart.bars.length);
    }
    expect(drawn.map(({ staff }) => countSigns(staff).map((s) => s.text).join(''))).toEqual(['12341234', '123123', '1212', '123412341234']);
  });

  it('a box ends at the bar line before it, and a tie over the line is one box', () => {
    const { staff } = drawn[0]!, line = staff.layout.barlines.find((b) => b.kind === 'single')!.x;
    const [last, over] = askedBoxes(staff, [{ from: 960, to: 1920 }, { from: 1440, to: 2400 }]);
    expect(last!.x + last!.w).toBeLessThan(line);
    expect(over!.x).toBeLessThan(line);
    expect(over!.x + over!.w).toBeGreaterThan(line);
  });
});

describe('a tie on the one line', () => {
  it('every tie bows under the notes, away from their stems', () => {
    for (const text of ['4 4~ 4 4', '2~ 4 4', '4~ 8 8 2']) {
      const layout = layoutStaff(rhythmQuestion(rhythmItems(text)[0]!, 60).chart, { viewport, oneLine: true });
      expect(layout.ties.map((tie) => tie.up), text).toEqual([false]);
    }
  });
});

describe('the lanes and the count (ft_1_78 rules 6 and 7)', () => {
  const staff = line(questions[0]!), beat = rhythmX(staff, 480) - rhythmX(staff, 0);

  it('an empty box for each sound, a gap between two', () => {
    const [a, b] = askedBoxes(staff, [{ from: 0, to: 480 }, { from: 480, to: 1920 }]);
    expect(a!.x + a!.w).toBeLessThan(b!.x);
    expect(b!.w).toBeGreaterThan(2.8 * beat);
  });

  it('a press is as long as the key was down, grows while it is, and points back when early and on when late', () => {
    const at = (from: number, to: number | null, mark: 'right' | 'early' | 'late', now = 1000) => pressBoxes(staff, [{ from, to, mark }], now)[0]!;
    expect(at(0, 480, 'right').w).toBeCloseTo(beat);
    expect(at(0, null, 'right', 240).w).toBeCloseTo(beat / 2);
    expect(at(0, null, 'right', 9999).x + at(0, null, 'right', 9999).w).toBeCloseTo(beatMarks(staff)[4]!);
    expect([at(0, 1, 'early').arrow, at(0, 1, 'late').arrow, at(0, 1, 'right').arrow]).toEqual([-1, 1, 0]);
    expect(at(0, 1, 'right').w).toBeGreaterThan(5);
  });

  it('every beat has its number; a half beat a plus, a finer place a dot, only where something starts', () => {
    const count = (id: string) => {
      const bar = RHYTHM_BARS.find((b) => b.id === id)!, q = questions[0]!;
      const { chart } = roundBars([bar], askOf(bar.level))[0]!;
      return countSigns(line({ ...q, chart })).map((s) => s.text).join(' ');
    };
    expect(count('4-4-q-q-h')).toBe('1 2 3 4');
    expect(count('4-4-q-e-e-h')).toBe('1 2 + 3 4');
  });

  it('ft_1_78.AC10 the numbers begin anew with each bar, 6/8 counts its eighths, and the count-in says 1 and 4 there', () => {
    const say = (level: number, meter: '3/4' | '6/8') => countSigns(line(roundBars(RHYTHM_BARS, askOf(level, { meter, bars: 2 }))[2]!)).map((s) => s.text).filter((x) => /[0-9]/u.test(x)).join(' ');
    expect([say(4, '3/4'), say(10, '6/8')]).toEqual(['1 2 3 1 2 3', '1 2 3 4 5 6 1 2 3 4 5 6']);
    expect([beatNumber({ num: 6, den: 8 }, 0), beatNumber({ num: 6, den: 8 }, 1), beatNumber({ num: 3, den: 4 }, 2)]).toEqual([1, 4, 3]);
  });

  it('ft_1_78.AC10 on a line of several bars a box ends before the bar line, and one of four bars keeps its notes big', () => {
    for (const q of roundBars(RHYTHM_BARS, askOf(8, { meter: '4/4', bars: 4 }))) {
      const staff = line(q), { layout } = staff, size = 1920;
      expect([layout.systems.length, layout.fits, layout.bars.length]).toEqual([1, true, 4]);
      expect(layoutStaff(q.chart, { viewport: { width: 1920, height: 470 }, barsPerLine: 4, ...(q.step === 'play' ? { fullNotesAtStart: true } : { oneLine: true }) }).staffSpace, q.bar.id).toBeGreaterThanOrEqual(16);
      const marks = beatMarks(staff);
      expect([marks.length, marks]).toEqual([20, [...marks].sort((a, b) => a - b)]);
      for (const [i, box] of askedBoxes(staff, [{ from: 0, to: size }, { from: size, to: 2 * size }]).entries()) expect(box.x + box.w).toBeLessThan(rhythmX(staff, (i + 1) * size));
    }
  });

  it('a key let go too soon leaves the rest of its box, any other press nothing', () => {
    const [box] = askedBoxes(staff, [{ from: 0, to: 960 }]);
    const [short, right] = pressBoxes(staff, [{ from: 0, to: 480, mark: 'short' }, { from: 0, to: 480, mark: 'right' }], 960);
    const lack = lackOf(box!, short!)!;
    expect(lack.x).toBeCloseTo(rhythmX(staff, 480));
    expect(lack.x + lack.w).toBeCloseTo(box!.x + box!.w);
    expect(lackOf(box!, right!)).toBeNull();
  });
});
