// Covers ft_1_78.AC6's drawing: the one-line staff, and the lanes and numbers that stand under its notes.
import { describe, expect, it } from 'vitest';
import { askOf, RHYTHM_BARS } from '../../../tests/helpers/rhythm';
import { rhythmItems, rhythmQuestion } from '../lessons/rhythm';
import { roundBars, type RhythmQuestion } from '../rhythm';
import { askedBoxes, beatMarks, countSigns, lackOf, pressBoxes, rhythmStaff, rhythmX } from './rhythmLane';
import { layoutStaff } from './staff';

const viewport = { width: 1600, height: 500 };
const questions: RhythmQuestion[] = [2, 4, 8, 12, 17].flatMap((level) => [1, 2, 3].flatMap((seed) => roundBars(RHYTHM_BARS, askOf(level, { seed: `${seed}` }))));
const lay = (q: RhythmQuestion) => layoutStaff(q.chart, { viewport, ...rhythmStaff(q) });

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
      layout.notes.forEach((n) => expect(n.x, q.bar.id).toBeCloseTo(rhythmX(layout, q.chart, q.chart.notes[n.index]!.tick)));
      layout.rests.forEach((r) => expect(r.x, q.bar.id).toBeCloseTo(rhythmX(layout, q.chart, q.chart.rests[r.index]!.tick)));
    }
  });
});

describe('a bar of several measures (ft_1_39.AC13)', () => {
  const texts = ['4 4 4 4~ + 4 4 2', '3/4: 4 4 4 + 2 4', '2/4: 4 4 + 2', '4 4 4 4 + (4 4 4 4) + (4 4 4 4)'];
  const drawn = texts.map((text) => { const q = rhythmQuestion(rhythmItems(text)[0]!, 60); return { text, chart: q.chart, layout: lay(q) }; });

  it('stands on one system, every note over its beat, the count from 1 in each measure', () => {
    for (const { text, chart, layout } of drawn) {
      expect([layout.fits, layout.systems.length], text).toEqual([true, 1]);
      layout.notes.forEach((n) => expect(n.x, text).toBeCloseTo(rhythmX(layout, chart, chart.notes[n.index]!.tick)));
      // every beat, and each measure's end
      expect(beatMarks(layout, chart)).toHaveLength(chart.bars.at(-1)!.endTick / 480 + chart.bars.length);
    }
    expect(drawn.map(({ chart, layout }) => countSigns(layout, chart).map((s) => s.text).join(''))).toEqual(['12341234', '123123', '1212', '123412341234']);
  });

  it('ft_1_39.AC13 counts the beats of each meter: halves in 2/2, threes of eighths in 6/8, and in a pick-up the last of its measure', () => {
    const counted = ['2/2: 2 4 4', '2/2: 2. 4', '6/8: 4. 4.', '6/8: 8 8 8 4 8', '9/8: 4. 4. 4.', '3/4: 4 ^ 2 4 + 2', '4 4 ^ 4 8 8 2 + 2', '8 ^ 4 4 4 4 + 4 4 4 8', '6/8: 8 ^ 4 8 4 8 + 4. 4'].map((text) => {
      const q = rhythmQuestion(rhythmItems(text)[0]!, 60), { chart } = q, layout = lay(q);
      expect([layout.fits, layout.systems.length], text).toEqual([true, 1]);
      layout.notes.forEach((n) => expect(n.x, text).toBeCloseTo(rhythmX(layout, chart, chart.notes[n.index]!.tick)));
      const signs = countSigns(layout, chart), xs = signs.map((s) => s.x);
      expect(xs, text).toEqual([...xs].sort((a, b) => a - b));
      return signs.map((s) => s.text).join('');
    });
    expect(counted).toEqual(['12+', '12+', '1··2··', '1··2··', '1··2··3··', '312312', '34' + '12+34' + '12', '+12341234', '·1··2··1··2·']);
  });

  it('a press on time a hair before the bar line starts with its note, an early one where it came', () => {
    const { chart, layout } = drawn[1]!, line = rhythmX(layout, chart, 1440);
    const from = (tick: number, mark: 'right' | 'early') => pressBoxes(layout, chart, [{ from: tick, to: 1900, mark }], 1900)[0]!.x;
    expect(from(1430, 'right')).toBeCloseTo(line);
    expect(from(1430, 'early')).toBeLessThan(line);
    expect(from(1300, 'right')).toBeLessThan(line);
  });

  it('a box ends at the bar line before it, and a tie over the line is one box', () => {
    const { chart, layout } = drawn[0]!, line = layout.barlines.find((b) => b.kind === 'single')!.x;
    const [last, over] = askedBoxes(layout, chart, [{ from: 960, to: 1920 }, { from: 1440, to: 2400 }]);
    expect(last!.x + last!.w).toBeLessThan(line);
    expect(over!.x).toBeLessThan(line);
    expect(over!.x + over!.w).toBeGreaterThan(line);
  });
});

describe('a swung bar (ft_1_39.AC13)', () => {
  it('the swing mark stands whole over the clef and the time signature, in a short sheet too', () => {
    for (const notes of [undefined, [60, 62, 64, 67, 69, 67]]) {
      const question = rhythmQuestion(rhythmItems('swing: 8 8 8 8 4 4', notes)[0]!, 72), layout = layoutStaff(question.chart, { viewport: { width: 1280, height: 260 }, ...rhythmStaff(question) });
      expect(layout.swingMark!.y).toBeCloseTo(layout.systems[0]!.topLineY - 3 * layout.staffSpace);
      expect(layout.swingMark!.y - 2.7 * layout.staffSpace).toBeGreaterThanOrEqual(0);
    }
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
  const { chart } = questions[0]!, layout = lay(questions[0]!), beat = rhythmX(layout, chart, 480) - rhythmX(layout, chart, 0);

  it('an empty box for each sound, a gap between two', () => {
    const [a, b] = askedBoxes(layout, chart, [{ from: 0, to: 480 }, { from: 480, to: 1920 }]);
    expect(a!.x + a!.w).toBeLessThan(b!.x);
    expect(b!.w).toBeGreaterThan(2.8 * beat);
  });

  it('a press is as long as the key was down, grows while it is, and points back when early and on when late', () => {
    const at = (from: number, to: number | null, mark: 'right' | 'early' | 'late', now = 1000) => pressBoxes(layout, chart, [{ from, to, mark }], now)[0]!;
    expect(at(0, 480, 'right').w).toBeCloseTo(beat);
    expect(at(0, null, 'right', 240).w).toBeCloseTo(beat / 2);
    expect(at(0, null, 'right', 9999).x + at(0, null, 'right', 9999).w).toBeCloseTo(beatMarks(layout, chart)[4]!);
    expect([at(0, 1, 'early').arrow, at(0, 1, 'late').arrow, at(0, 1, 'right').arrow]).toEqual([-1, 1, 0]);
    expect(at(0, 1, 'right').w).toBeGreaterThan(5);
  });

  it('every beat has its number; a half beat a plus, a finer place a dot, only where something starts', () => {
    const count = (id: string) => {
      const bar = RHYTHM_BARS.find((b) => b.id === id)!, q = questions[0]!;
      const { chart } = roundBars([bar], askOf(bar.level))[0]!;
      return countSigns(lay({ ...q, chart }), chart).map((s) => s.text).join(' ');
    };
    expect(count('4-4-q-q-h')).toBe('1 2 3 4');
    expect(count('4-4-q-e-e-h')).toBe('1 2 + 3 4');
  });

  it('ft_1_78.AC10 the numbers begin anew with each bar, and 6/8 counts its two beats', () => {
    const say = (level: number, meter: '3/4' | '6/8') => {
      const q = roundBars(RHYTHM_BARS, askOf(level, { meter, bars: 2 }))[2]!;
      return countSigns(lay(q), q.chart).map((s) => s.text).filter((x) => /[0-9]/u.test(x)).join(' ');
    };
    expect([say(4, '3/4'), say(10, '6/8')]).toEqual(['1 2 3 1 2 3', '1 2 1 2']);
  });

  it('ft_1_78.AC10 on a line of several bars a box ends before the bar line, and one of four bars keeps its notes big', () => {
    for (const q of roundBars(RHYTHM_BARS, askOf(8, { meter: '4/4', bars: 4 }))) {
      const layout = lay(q), { chart } = q, size = 1920;
      expect([layout.systems.length, layout.fits, layout.bars.length]).toEqual([1, true, 4]);
      expect(layoutStaff(chart, { viewport: { width: 1920, height: 470 }, ...rhythmStaff(q) }).staffSpace, q.bar.id).toBeGreaterThanOrEqual(16);
      const marks = beatMarks(layout, chart);
      expect([marks.length, marks]).toEqual([20, [...marks].sort((a, b) => a - b)]);
      for (const [i, box] of askedBoxes(layout, chart, [{ from: 0, to: size }, { from: size, to: 2 * size }]).entries()) expect(box.x + box.w).toBeLessThan(rhythmX(layout, chart, (i + 1) * size));
    }
  });

  it('a key let go too soon leaves the rest of its box, any other press nothing', () => {
    const [box] = askedBoxes(layout, chart, [{ from: 0, to: 960 }]);
    const [short, right] = pressBoxes(layout, chart, [{ from: 0, to: 480, mark: 'short' }, { from: 0, to: 480, mark: 'right' }], 960);
    const lack = lackOf(box!, short!)!;
    expect(lack.x).toBeCloseTo(rhythmX(layout, chart, 480));
    expect(lack.x + lack.w).toBeCloseTo(box!.x + box!.w);
    expect(lackOf(box!, right!)).toBeNull();
  });
});
