// Covers ft_1_78.AC6's drawing: the one-line staff, and the lanes and numbers that stand under its notes.
import { describe, expect, it } from 'vitest';
import { askOf, RHYTHM_BARS } from '../../../tests/helpers/rhythm';
import { rhythmItems, rhythmQuestion } from '../lessons/rhythm';
import { roundBars, type RhythmQuestion } from '../rhythm';
import { askedBoxes, beatMarks, countSigns, lackOf, pressBoxes, rhythmX } from './rhythmLane';
import { layoutStaff } from './staff';

const viewport = { width: 1600, height: 500 };
const questions: RhythmQuestion[] = [2, 4, 8, 12, 17].flatMap((level) => [1, 2, 3].flatMap((seed) => roundBars(RHYTHM_BARS, askOf(level, { seed: `${seed}` }))));
const lay = (q: RhythmQuestion) => layoutStaff(q.chart, { viewport, ...(q.step === 'play' ? { fullNotesAtStart: true } : { oneLine: true }) });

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
      layout.notes.forEach((n) => expect(n.x, q.bar.id).toBeCloseTo(rhythmX(layout, q.chart.notes[n.index]!.tick)));
      layout.rests.forEach((r) => expect(r.x, q.bar.id).toBeCloseTo(rhythmX(layout, q.chart.rests[r.index]!.tick)));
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
  const layout = lay(questions[0]!), beat = rhythmX(layout, 480) - rhythmX(layout, 0);

  it('an empty box for each sound, a gap between two', () => {
    const [a, b] = askedBoxes(layout, [{ from: 0, to: 480 }, { from: 480, to: 1920 }]);
    expect(a!.x + a!.w).toBeLessThan(b!.x);
    expect(b!.w).toBeGreaterThan(2.8 * beat);
  });

  it('a press is as long as the key was down, grows while it is, and points back when early and on when late', () => {
    const at = (from: number, to: number | null, mark: 'right' | 'early' | 'late', now = 1000) => pressBoxes(layout, [{ from, to, mark }], now)[0]!;
    expect(at(0, 480, 'right').w).toBeCloseTo(beat);
    expect(at(0, null, 'right', 240).w).toBeCloseTo(beat / 2);
    expect(at(0, null, 'right', 9999).x + at(0, null, 'right', 9999).w).toBeCloseTo(beatMarks(layout)[4]!);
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

  it('a key let go too soon leaves the rest of its box, any other press nothing', () => {
    const [box] = askedBoxes(layout, [{ from: 0, to: 960 }]);
    const [short, right] = pressBoxes(layout, [{ from: 0, to: 480, mark: 'short' }, { from: 0, to: 480, mark: 'right' }], 960);
    const lack = lackOf(box!, short!)!;
    expect(lack.x).toBeCloseTo(rhythmX(layout, 480));
    expect(lack.x + lack.w).toBeCloseTo(box!.x + box!.w);
    expect(lackOf(box!, right!)).toBeNull();
  });
});
