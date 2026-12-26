// Covers ft_1_29.AC1.
import { TRAINER_LIVES } from './lives';
import { describe, expect, it } from 'vitest';
import type { ExerciseAnswer } from '../progression/exercisePay.ts';
import { SHAPE_REWARD } from '../progression/trainerReward.ts';
import { payScore } from '../progression/payRuler.ts';
import { chartSchema } from '../chart/schema.ts';
import { noteName } from '../chart/pitch.ts';
import { buildSteps } from '../judge/steps.ts';
import type { NoteEvent } from '../judge/types.ts';
import { ShapeRound, nextShapeKey, shapeChart, type ShapeChoice } from './shapeTrainer.ts';

const C_MAJOR: ShapeChoice = { fifths: 0, mode: 'major', shape: 'scale', hand: 'RH' };
let clock = 0;
const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 90, timeMs: (clock += 300), source: 'test' });
const off = (midi: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs: (clock += 10), source: 'test' });
/** The keys of each step, in order. */
const stepKeys = (choice: ShapeChoice) => {
  const chart = shapeChart(choice);
  return buildSteps(chart).map((s) => s.noteIndices.map((i) => chart.notes[i]!.midi).sort((a, b) => a - b));
};

describe('shapeChart (ft_1_29.AC1)', () => {
  it('a scale goes one octave up and down again in the key, fifteen notes in four bars, the last one long', () => {
    const chart = chartSchema.parse(shapeChart(C_MAJOR));
    expect(chart.notes.map((n) => noteName(n.spelling))).toEqual(['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'B4', 'A4', 'G4', 'F4', 'E4', 'D4', 'C4']);
    expect(chart.bars).toHaveLength(4);
    expect(chart.notes.at(-1)!.dur).toBe(2 * chart.ppq);
    expect(chart.keyMap[0]).toMatchObject({ fifths: 0, mode: 'major' });
    expect(chart.tracks).toEqual([expect.objectContaining({ role: 'play', hand: 'RH', clef: 'treble' })]);
  });

  it('spells a scale with its signature, and a minor key as its natural minor', () => {
    const d = shapeChart({ ...C_MAJOR, fifths: 2 });
    expect(d.notes.slice(0, 8).map((n) => noteName(n.spelling))).toEqual(['D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5']);
    const a = shapeChart({ ...C_MAJOR, mode: 'minor' });
    expect(a.notes.slice(0, 8).map((n) => noteName(n.spelling))).toEqual(['A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5']);
  });

  it('the left hand plays it on the bass staff, low enough that it needs few ledger lines', () => {
    const c = shapeChart({ ...C_MAJOR, hand: 'LH' });
    expect(c.tracks[0]).toMatchObject({ hand: 'LH', clef: 'bass' });
    expect(noteName(c.notes[0]!.spelling)).toBe('C3');
    const g = shapeChart({ ...C_MAJOR, fifths: 1, hand: 'LH' });
    expect(noteName(g.notes[0]!.spelling)).toBe('G2');
  });

  it('a triad is its three notes one by one, then the three together', () => {
    const steps = stepKeys({ ...C_MAJOR, shape: 'triad' });
    expect(steps).toEqual([[60], [64], [67], [60, 64, 67]]);
    const chart = chartSchema.parse(shapeChart({ ...C_MAJOR, fifths: -3, mode: 'minor', shape: 'triad' }));
    expect(chart.notes.slice(0, 3).map((n) => noteName(n.spelling))).toEqual(['C4', 'Eb4', 'G4']);
    expect(chart.bars).toHaveLength(2);
  });

  it('every key of the circle, both shapes and both hands make a valid chart inside the keyboard', () => {
    for (let fifths = -7; fifths <= 7; fifths++) {
      for (const mode of ['major', 'minor'] as const) {
        for (const shape of ['scale', 'triad'] as const) {
          for (const hand of ['RH', 'LH'] as const) {
            const chart = chartSchema.parse(shapeChart({ fifths, mode, shape, hand }));
            expect(chart.range.low).toBeGreaterThanOrEqual(36);
            expect(chart.range.high).toBeLessThanOrEqual(96);
          }
        }
      }
    }
  });
});

describe('nextShapeKey', () => {
  it('goes round the circle of fifths a fifth at a time, from seven flats to seven sharps and back', () => {
    expect(nextShapeKey(0, 1)).toBe(1);
    expect(nextShapeKey(7, 1)).toBe(-7);
    expect(nextShapeKey(-7, -1)).toBe(7);
  });
});

/** The keys of C major's scale up and down, each pressed and let go `gapMs` after the last. */
const playScale = (round: ShapeRound, keys: readonly number[], gapMs = 500) => {
  for (const key of keys) {
    clock += gapMs;
    round.press({ kind: 'on', midi: key, velocity: 90, timeMs: clock, source: 'test' });
    round.press(off(key));
  }
};
const C_SCALE = [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60];

describe('ShapeRound (ft_1_29.AC1)', () => {
  it('waits for each note and is won at the last note; its XP comes when it is settled', () => {
    const round = new ShapeRound(shapeChart(C_MAJOR));
    playScale(round, C_SCALE.slice(0, -1));
    expect(round.state().outcome).toBe('playing');
    const last = round.press(on(60));
    expect(last).toEqual({ verdict: 'correct', firstTry: true });
    expect(round.state()).toMatchObject({ outcome: 'won', lives: TRAINER_LIVES.shape, xp: 0, right: 15 });
    expect(round.settle()).toBe(round.state().xp);
    expect(round.state().xp).toBeGreaterThan(0);
  });

  it('ft_1_29.AC9: a C major scale holds about 10 XP, the hardest key about twice that, and an even round reads 100', () => {
    const c = new ShapeRound(shapeChart(C_MAJOR));
    playScale(c, C_SCALE);
    expect(c.state().even).toBe(100);
    const holds = (round: ShapeRound) => Object.values(round.worth)[0]!;
    expect(Math.round(holds(c))).toBe(9);
    const hard = holds(new ShapeRound(shapeChart({ ...C_MAJOR, fifths: 7 })));
    expect(hard).toBeGreaterThan(1.6 * holds(c));
    expect(hard).toBeLessThanOrEqual(3 * holds(c));
  });

  it('ft_1_29.AC9: more sharps or flats pay more, one step at a time', () => {
    const paid = [0, 1, 2, 3, 4, 5, 6, 7].map((fifths) => {
      const chart = shapeChart({ ...C_MAJOR, fifths });
      const round = new ShapeRound(chart);
      playScale(round, chart.notes.map((n) => n.midi));
      return round.settle();
    });
    for (let i = 1; i < paid.length; i++) expect(paid[i]!).toBeGreaterThanOrEqual(paid[i - 1]!);
    expect(paid[7]!).toBeGreaterThan(paid[0]!);
  });

  it('ft_1_29.AC9: an uneven tempo pays less, never nothing: stopping and starting pays the floor share', () => {
    const even = new ShapeRound(shapeChart(C_MAJOR));
    playScale(even, C_SCALE);
    const uneven = new ShapeRound(shapeChart(C_MAJOR));
    C_SCALE.forEach((key, i) => playScale(uneven, [key], i % 2 === 0 ? 200 : 1400));
    expect(uneven.state().even).toBeLessThan(60);
    expect(uneven.settle()).toBeLessThan(even.settle());
    expect(uneven.state().xp).toBeGreaterThanOrEqual(Math.round(even.state().xp * SHAPE_REWARD.evenFloor) - 1);
    expect(uneven.state().xp).toBeGreaterThan(0);
  });

  it('ft_1_29.AC9: one stop in an even scale takes a tenth off the evenness shown, however long, as it does off the pay', () => {
    const shown = (gapsMs: (i: number) => number) => {
      const round = new ShapeRound(shapeChart(C_MAJOR));
      C_SCALE.forEach((key, i) => playScale(round, [key], gapsMs(i)));
      return round.state().even!;
    };
    expect([1500, 3000, 20_000].map((stop) => shown((i) => (i === 6 ? stop : 600)))).toEqual([90, 90, 90]);
    // a longer hesitation never shows more
    const hesitations = [600, 700, 800, 900, 950, 1000, 1200].map((ms) => shown((i) => (i === 6 ? ms : 600)));
    expect(hesitations).toEqual([...hesitations].sort((a, b) => b - a));
    // uneven all through is less even than one stop
    expect(shown((i) => (i % 2 === 0 ? 300 : 900))).toBeLessThan(75);
  });

  it('ft_1_29.AC9: the round is one answer of its item, paid once by the pay of the round, against what a clean, even round is worth', () => {
    const asked: [string, ExerciseAnswer][] = [];
    const round = new ShapeRound(shapeChart(C_MAJOR), 'shape:C', (key, answer) => { asked.push([key, answer]); return 7; });
    playScale(round, [60, 62]);
    expect(asked).toEqual([]);
    expect(round.settle()).toBe(7);
    expect(round.settle()).toBe(0);
    expect(asked).toHaveLength(1);
    expect(asked[0]![0]).toBe('shape:C');
    const { how, share, full } = asked[0]![1];
    expect(how).toBe('left');
    expect(share).toBeCloseTo(2 / 15);
    expect(round.worth).toEqual({ 'shape:C': full });
    expect(full).toBe(Math.round(SHAPE_REWARD.perScore * payScore(shapeChart(C_MAJOR))));
    expect(round.state().xp).toBe(7);
  });

  it('ft_1_29.AC9: a clean round counts for three right answers, a wrong key for one fewer, and a lost one for one', () => {
    const play = (wrong: number) => {
      const told: ExerciseAnswer[] = [];
      const round = new ShapeRound(shapeChart(C_MAJOR), 'shape:C', (_key, answer) => { told.push(answer); return 0; });
      const [first, ...rest] = stepKeys(C_MAJOR).flat();
      playScale(round, [first!]);
      for (let i = 0; i < wrong; i++) { round.press(on(63)); round.press(off(63)); }
      playScale(round, rest);
      round.settle();
      return told[0]!;
    };
    expect([0, 1, 2].map(play)).toMatchObject([{ how: 'right', counts: 3, share: 1 }, { how: 'missed', counts: 2 }, { how: 'missed', counts: 1 }]);
    expect(play(3)).toMatchObject({ how: 'missed', counts: 1 });
  });

  it('a round with no right note pays nothing and asks no pay', () => {
    const asked: string[] = [];
    const round = new ShapeRound(shapeChart(C_MAJOR), 'shape:C', (key) => { asked.push(key); return 7; });
    round.press(on(63));
    expect(round.settle()).toBe(0);
    expect(asked).toEqual([]);
  });

  it('a wrong key costs a life, says why, and the cursor stays; the third ends the round, and the notes played right keep their XP', () => {
    const round = new ShapeRound(shapeChart(C_MAJOR), 'shape:C', (_key, { how, share }) => { expect(how).toBe('missed'); expect(share).toBeCloseTo(1 / 15); return 1; });
    round.press(on(60));
    const wrong = round.press(on(63));
    expect(wrong).toMatchObject({ verdict: 'wrong', reason: expect.any(String) });
    expect(round.state()).toMatchObject({ lives: TRAINER_LIVES.shape - 1, outcome: 'playing', right: 1 });
    expect(round.play().awaiting).toHaveLength(1);
    round.press(on(48)); // C3 for D4: a wrong letter one octave off
    round.press(on(61));
    expect(round.state()).toMatchObject({ lives: 0, outcome: 'lost', right: 1 });
    expect(round.settle()).toBeGreaterThan(0);
    // after the round nothing is judged
    expect(round.press(on(62)).verdict).toBe('over');
  });

  it('a wrong octave of the awaited note says so', () => {
    const round = new ShapeRound(shapeChart(C_MAJOR));
    expect(round.press(on(72))).toMatchObject({ verdict: 'wrong', reason: 'wrong-octave' });
  });

  it('ft_1_29.AC1 d312 every wrong key gives its reason, the way it was off and the key played, for its mark on the staff', () => {
    const round = new ShapeRound(shapeChart(C_MAJOR));
    const press = (key: number) => {
      const result = round.press(on(key));
      round.press(off(key));
      return result;
    };
    // C4 is awaited
    expect(press(72)).toEqual({ verdict: 'wrong', reason: 'wrong-octave', direction: 'higher', midi: 72 });
    expect(press(61)).toEqual({ verdict: 'wrong', reason: 'neighbour-key', direction: 'higher', midi: 61 });
    expect(press(66)).toEqual({ verdict: 'wrong', reason: 'wrong-letter', direction: 'higher', midi: 66 });
  });

  it('the chord of a triad counts once all three keys are down, in any order, and a key held again costs nothing', () => {
    const round = new ShapeRound(shapeChart({ ...C_MAJOR, shape: 'triad' }));
    for (const key of [60, 64, 67]) {
      round.press(on(key));
      round.press(off(key));
    }
    round.press(on(67));
    round.press(on(60));
    expect(round.press(on(60)).verdict).toBe('ignored');
    expect(round.state().outcome).toBe('playing');
    round.press(on(64));
    expect(round.state()).toMatchObject({ outcome: 'won', lives: TRAINER_LIVES.shape, right: 6 });
  });

  it('a key let go judges nothing', () => {
    const round = new ShapeRound(shapeChart(C_MAJOR));
    expect(round.press(off(60)).verdict).toBe('ignored');
  });
});

describe('a scale with lit keys (ft_1_61 rule 20)', () => {
  it('ft_1_61.AC25 goes on with no life lost, but a lit note is not one played right, and the round is not clean', () => {
    const answers: ExerciseAnswer[] = [];
    const round = new ShapeRound(shapeChart(C_MAJOR), 'shape', (_, answer) => { answers.push(answer); return 1; });
    stepKeys(C_MAJOR).forEach(([key], i) => {
      expect(round.press(on(key!), i === 3)).toEqual({ verdict: 'correct', firstTry: i !== 3 });
      round.press(off(key!));
    });
    expect(round.state()).toMatchObject({ outcome: 'won', lives: TRAINER_LIVES.shape, right: 14 });
    expect(round.clean).toBe(false);
    round.settle();
    expect(answers[0]).toMatchObject({ how: 'missed', counts: 2 });
  });
});
