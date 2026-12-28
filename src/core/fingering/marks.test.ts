// Covers ft_1_30.AC11 (a part's own five keys), ft_1_30.AC12 (which numbers are written) and ft_1_30.AC15 (returning bars).
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { diatonicIndex } from '../chart';
import { costlyFingers } from './chart';
import { planFingers } from './marks';
import { FingerReader } from './place';
import { handShifts } from './shifts';

const level = { fingerings: { RH: { C4: 1, D4: 2, E4: 3, F4: 4, G4: 5 }, LH: { C3: 5, D3: 4, E3: 3, F3: 2, G3: 1 } } };
const fingersOf = (chart: Chart) => chart.notes.map((_, i) => planFingers(chart, level).fingers.get(i));
const marksOf = (chart: Chart) => {
  const plan = planFingers(chart, level);
  return chart.notes.map((_, i) => (plan.marks.has(i) ? plan.fingers.get(i) : null));
};

describe('a part that lies in five keys of its own (ft_1_30.AC11)', () => {
  it('the right hand from D to A takes one finger to a key, not the C position with a jump', () => {
    expect(fingersOf(chartFromAbc('D E F G | A G F E | F G A G | F E D2 |]', { key: 'G' }))).toEqual([1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 4, 3, 2, 1]);
  });

  it('the long third finger takes F sharp in a tune of four keys', () => {
    expect(fingersOf(chartFromAbc('G F E D | F2 E2 | D E F G | F4 |]', { key: 'G' }))).toEqual([4, 3, 2, 1, 3, 2, 1, 2, 3, 4, 3]);
  });

  it('the left hand mirrors, and G sharp keeps the finger of G', () => {
    expect(fingersOf(chartFromAbc('V:LH\nF, C F, G, | F, A, C F, |]', { key: 'F', hands: ['LH'] }))).toEqual([5, 1, 5, 4, 5, 3, 1, 5]);
    expect(fingersOf(chartFromAbc('V:LH\nA,4 | F,4 | G,4 | A,4 | ^G,4 | A,4 |]', { key: 'Am', hands: ['LH'] }))).toEqual([1, 3, 2, 1, 2, 1]);
  });

  it('of two places that cost the hand the same, the one nearer the level\u2019s position wins (ft_1_30.AC4)', () => {
    expect(fingersOf(chartFromAbc('E ^D E D |]'))).toEqual([3, 2, 3, 2]);
  });

  it('a tune the level\u2019s position names whole keeps that position', () => {
    expect(fingersOf(chartFromAbc('D E F G | F E D2 |]'))).toEqual([2, 3, 4, 5, 4, 3, 2]);
  });
});

describe('which finger numbers are written (ft_1_30.AC12)', () => {
  it('one number tells a tune that stays in one place', () => {
    expect(marksOf(chartFromAbc('C D E F | G F E D | C4 |]'))).toEqual([1, null, null, null, null, null, null, null, null]);
  });

  it('a number stands where the hand moves, and on a key struck again with another finger', () => {
    const marks = marksOf(chartFromAbc('!1!C D E !1!F | G A B c |]'));
    expect(marks).toEqual([1, null, null, 1, null, null, null, null]);
    expect(marksOf(chartFromAbc('!3!E !2!E F G |]')).slice(0, 2)).toEqual([3, 2]);
  });

  it('each phrase starts with a number', () => {
    const chart = chartFromAbc('C D E F | E D C2 |]');
    const phrases = [{ name: 'a', startBar: 0, endBar: 0 }, { name: 'b', startBar: 1, endBar: 1 }];
    expect(marksOf({ ...chart, phrases })).toEqual([1, null, null, null, 3, null, null]);
  });

  it('read as a student reads them, the written numbers give the whole fingering back', () => {
    for (const abc of ['C D E F | G A B c | d c B A | G F E D | C E G c | B G D2 |]', 'C E G c | C E G c | B, D G B | B, D G B | C D E F | G4 |]']) {
      const chart = chartFromAbc(abc);
      const plan = planFingers(chart, level);
      const reader = new FingerReader('RH');
      chart.notes.forEach((n, i) => {
        const key = { midi: n.midi, whiteKey: diatonicIndex(n.spelling), bar: n.bar };
        const finger = plan.marks.has(i) ? plan.fingers.get(i)! : reader.read(key);
        expect(finger).toBe(plan.fingers.get(i));
        reader.play(key, finger!);
      });
    }
  });

  it('a broken chord wider than five keys is numbered once, not at every turn', () => {
    const marks = marksOf(chartFromAbc('!1!G !3!c !5!e G | c e G c |]'));
    expect(marks).toEqual([1, 3, null, null, null, null, null, null]);
  });
});

describe('how a student reads a note without a number (ft_1_30.AC12)', () => {
  const key = (whiteKey: number, bar = 0) => ({ midi: 60 + 2 * whiteKey, whiteKey, bar });

  it('a step takes the next finger, also where the key had another one before', () => {
    const reader = new FingerReader('RH');
    reader.play(key(0), 1);
    reader.play(key(3), 1);
    reader.play(key(2), 3);
    expect(reader.read(key(3))).toBe(4);
  });

  it('a leap goes back to the finger the key had, in this bar or the next, and no later', () => {
    const reader = new FingerReader('RH');
    reader.play(key(0), 1);
    reader.play(key(3), 3);
    reader.play(key(5), 5);
    expect([reader.read(key(0)), reader.read(key(0, 1)), reader.read(key(0, 2))]).toEqual([1, 1, undefined]);
  });

  it('another finger on the same key moves the hand, and the old shape is forgotten', () => {
    const reader = new FingerReader('RH');
    reader.play(key(0), 1);
    reader.play(key(3), 3);
    reader.play(key(0), 2);
    expect(reader.read(key(3))).toBe(5);
  });
});

describe('a hand set down anew (ft_1_30.AC14)', () => {
  const twinkle = '!1!C C !4!G G | !5!A A !4!G2 | !4!F F E E | D D C2 |]';

  it('the same written finger on the next key after a long note is no fault', () => {
    expect(costlyFingers(chartFromAbc(twinkle))).toEqual([]);
    // with no time between the notes it still is one
    expect(costlyFingers(chartFromAbc('!1!C C !4!G !4!F | E D C2 |]')).length).toBeGreaterThan(0);
  });

  it('tells a run of five keys after a chord, dear only for the move there, from a wrong finger', () => {
    const run = costlyFingers(chartFromAbc('V:LH\n[!5!A,!2!D!1!F] !1!E, D, C, | B,, A,,3 |]', { hands: ['LH'] }));
    expect(run.find((c) => c.note === 3)).toMatchObject({ written: 1, afterChord: true });
    const wrong = costlyFingers(chartFromAbc('!1!C !2!D !5!E !4!F | !5!G4 |]'));
    expect(wrong.some((c) => c.written === 5 && !c.afterChord)).toBe(true);
  });

  it('the notes without a number follow the last one, so the arrows stand where the author moves the hand', () => {
    const chart = chartFromAbc(twinkle);
    expect(fingersOf(chart)).toEqual([1, 1, 4, 4, 5, 5, 4, 4, 4, 3, 3, 2, 2, 1]);
    // up at the first A (thumb over D), down at the first F
    expect(handShifts(chart, level).map((s) => [s.note, s.direction])).toEqual([[4, 'up'], [7, 'down']]);
  });

  it('a number on one key of a chord places the hand for the chord\u2019s other keys', () => {
    expect(fingersOf(chartFromAbc('!1!D4 | [CE!5!G]4 |]'))).toEqual([1, 1, 3, 5]);
    expect(fingersOf(chartFromAbc('V:LH\n!1!E,4 | [!5!C,E,G,]4 |]', { hands: ['LH'] }))).toEqual([1, 5, 3, 1]);
  });

  it('a phrase that starts on a tied note gets its number on the first note struck', () => {
    const chart = chartFromAbc('C D E F- | F E D C |]');
    const phrases = [{ name: 'a', startBar: 0, endBar: 0 }, { name: 'b', startBar: 1, endBar: 1 }];
    expect(marksOf({ ...chart, phrases })).toEqual([1, null, null, null, null, 3, null, null]);
  });

  it('a shape moved down one step keeps its fingers on the notes without a number', () => {
    const chart = chartFromAbc('!5!G G G G | G C _E G | !5!F F F F | F !1!_B, D F |]');
    const phrases = [{ name: 'a', startBar: 0, endBar: 1 }, { name: 'b', startBar: 2, endBar: 3 }];
    expect(fingersOf({ ...chart, phrases })).toEqual([5, 5, 5, 5, 5, 1, 3, 5, 5, 5, 5, 5, 5, 1, 3, 5]);
  });
});

describe('a bar that comes back in a piece (ft_1_30.AC15)', () => {
  it('is planned with the fingers it had, though the bars around it pull the hand elsewhere', () => {
    const read = fingersOf(chartFromAbc('G A c d | F D D C | G A c d | C C C C |]', { hands: ['RH'] }));
    expect(read.slice(8, 12)).toEqual(read.slice(0, 4));
  });
});
