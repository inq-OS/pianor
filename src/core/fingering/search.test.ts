// Covers ft_1_30.AC1 to AC6, AC16 and AC17 (the minimum-cost fingering search).
import { describe, expect, it } from 'vitest';
import { bestFingering, fingeringCost, freedSearch, type FingerSlice } from './search';
import { handPlaces, OCTAVE_JUMP, pairCost, placeCost, reachCost, SHARED_FINGER, sliceCost, transitionCost, type Finger } from './costs';
import { handSlices } from './slices';

const QUARTER = 480;
/** One single-note slice a quarter long per pitch, played legato. */
const line = (pitches: number[], over: Partial<FingerSlice> = {}): FingerSlice[] =>
  pitches.map((p, i) => ({ pitches: [p], start: i * QUARTER, end: (i + 1) * QUARTER, ...over }));
const firsts = (result: ReturnType<typeof bestFingering>) => result.fingers.map((f) => f?.[0]);

describe('the cost of one move (ft_1_30.AC1)', () => {
  it('is free for neighbouring fingers on neighbouring keys, in the hand’s own order', () => {
    expect(pairCost('RH', 1, 60, 2, 62)).toBe(0);
    expect(pairCost('LH', 1, 60, 2, 58)).toBe(0);
  });

  it('grows with every semitone a stretch goes past the comfortable span', () => {
    const third = pairCost('RH', 2, 62, 3, 65);
    const fourth = pairCost('RH', 2, 62, 3, 67);
    expect(fourth).toBeGreaterThan(third);
    expect(pairCost('RH', 1, 60, 5, 79)).toBeGreaterThan(pairCost('RH', 1, 60, 5, 72));
  });

  it('mirrors the left hand: what is natural up for the right hand is natural down for the left', () => {
    expect(pairCost('LH', 1, 64, 3, 60)).toBe(pairCost('RH', 1, 60, 3, 64));
    expect(pairCost('LH', 3, 64, 4, 62)).toBe(pairCost('RH', 3, 60, 4, 62));
  });

  it('charges a crossing of two long fingers far more than a thumb going under', () => {
    const thumbUnder = transitionCost('RH', { pitches: [64], fingers: [3] }, { pitches: [65], fingers: [1] }, 0);
    const fourOverThree = transitionCost('RH', { pitches: [64], fingers: [4] }, { pitches: [65], fingers: [3] }, 0);
    expect(thumbUnder).toBeLessThan(fourOverThree);
  });

  it('charges the same finger on two different keys, and nothing for a repeated key', () => {
    expect(transitionCost('RH', { pitches: [60], fingers: [2] }, { pitches: [62], fingers: [2] }, 0)).toBeGreaterThanOrEqual(10);
    expect(transitionCost('RH', { pitches: [60], fingers: [2] }, { pitches: [60], fingers: [2] }, 0)).toBe(0);
  });

  it('charges the thumb and the little finger on a black key between white keys', () => {
    const thumbBlack = transitionCost('RH', { pitches: [62], fingers: [2] }, { pitches: [61], fingers: [1] }, 0) + sliceCost('RH', { pitches: [61], fingers: [1] });
    const twoBlack = transitionCost('RH', { pitches: [60], fingers: [1] }, { pitches: [61], fingers: [2] }, 0) + sliceCost('RH', { pitches: [61], fingers: [2] });
    expect(thumbBlack).toBeGreaterThan(twoBlack);
    expect(transitionCost('RH', { pitches: [67], fingers: [4] }, { pitches: [68], fingers: [5] }, 0)).toBeGreaterThan(transitionCost('RH', { pitches: [67], fingers: [4] }, { pitches: [69], fingers: [5] }, 0));
  });

  it('eases every move after a rest, when the hand has time to move', () => {
    const legato = transitionCost('RH', { pitches: [60], fingers: [1] }, { pitches: [72], fingers: [2] }, 0);
    const afterRest = transitionCost('RH', { pitches: [60], fingers: [1] }, { pitches: [72], fingers: [2] }, QUARTER);
    expect(afterRest).toBeLessThan(legato);
  });
});

describe('the best fingering of a line (ft_1_30.AC2)', () => {
  it('plays the five-finger position with one finger per key', () => {
    expect(firsts(bestFingering('RH', line([60, 62, 64, 65, 67, 65, 64, 62, 60])))).toEqual([1, 2, 3, 4, 5, 4, 3, 2, 1]);
    expect(firsts(bestFingering('LH', line([48, 50, 52, 53, 55])))).toEqual([5, 4, 3, 2, 1]);
    expect(firsts(bestFingering('RH', line([60, 62, 64, 65, 67, 65, 64, 62])))).toEqual([1, 2, 3, 4, 5, 4, 3, 2]);
  });

  it('passes the thumb under in the C major scale, the way it is taught', () => {
    expect(firsts(bestFingering('RH', line([60, 62, 64, 65, 67, 69, 71, 72])))).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
    expect(firsts(bestFingering('LH', line([60, 59, 57, 55, 53, 52, 50, 48])))).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
  });

  it('passes the thumb only where a teacher does, in scales over two octaves and in other keys', () => {
    const c2 = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
    expect(firsts(bestFingering('RH', line(c2)))).toEqual([1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5]);
    // the left hand going up: the teacher's 5 4 3 2 1 3 2 1 4 3 2 1 3 2 1 and 5 4 3 2 1 4 3 2 1 3 2 1 3 2 1 cost the same;
    // either way the hand starts on 5, ends on the thumb and crosses over it three times, the fewest two octaves take
    const left = firsts(bestFingering('LH', line(c2.map((p) => p - 24))));
    expect([left[0], left.at(-1)]).toEqual([5, 1]);
    expect(left.filter((f, i) => i > 0 && left[i - 1] === 1 && f !== 1)).toHaveLength(3);
    expect(firsts(bestFingering('RH', line([65, 67, 69, 70, 72, 74, 76, 77])))).toEqual([1, 2, 3, 4, 1, 2, 3, 4]);
    expect(firsts(bestFingering('RH', line([69, 71, 72, 74, 76, 77, 80, 81])))).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
  });

  it('starts B flat major off the thumb: 2 1 2 3 1 2 3 4', () => {
    expect(firsts(bestFingering('RH', line([70, 72, 74, 75, 77, 79, 81, 82])))).toEqual([2, 1, 2, 3, 1, 2, 3, 4]);
  });

  it('plays a broken chord from its chord position: the C arpeggio, a broken chord and an Alberti bass', () => {
    const eighths = (pitches: number[]) => pitches.map((p, i) => ({ pitches: [p], start: i * 240, end: (i + 1) * 240 }));
    expect(firsts(bestFingering('RH', eighths([60, 64, 67, 72, 76, 79, 84])))).toEqual([1, 2, 3, 1, 2, 3, 5]);
    expect(firsts(bestFingering('LH', eighths([48, 52, 55, 52])))).toEqual([5, 3, 1, 3]);
    expect(firsts(bestFingering('LH', eighths([48, 55, 52, 55, 48, 55, 52, 55])))).toEqual([5, 1, 3, 1, 5, 1, 3, 1]);
  });

  it('gives each search its own fingers: changing one result leaves the next search as it was', () => {
    const first = bestFingering('RH', line([60, 62, 64]));
    first.fingers[0]![0] = 5;
    first.fingers[1]!.length = 0;
    expect(firsts(bestFingering('RH', line([60, 62, 64])))).toEqual([1, 2, 3]);
  });

  it('never puts one finger on two keys in a row of a stepwise line', () => {
    const fingers = firsts(bestFingering('RH', line([60, 62, 64, 62, 64, 65, 67, 69, 67, 65, 64, 62, 60])));
    for (let i = 1; i < fingers.length; i++) expect(fingers[i]).not.toBe(fingers[i - 1]);
  });

  it('never does so either where the level\'s hand position ends: C D E F G are 1 to 5 and the line steps up to A and back', () => {
    const position: Record<number, 1 | 2 | 3 | 4 | 5> = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 };
    for (const pitches of [[60, 64, 67, 69, 67, 65, 64, 62, 60], [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60], [67, 69, 67, 67, 65, 64], [64, 65, 67, 69, 71, 69, 67, 65, 64]]) {
      const fingers = firsts(bestFingering('RH', line(pitches).map((s, i) => ({ ...s, preferred: [position[pitches[i]!]] }))));
      pitches.forEach((p, i) => {
        if (i > 0 && p !== pitches[i - 1]) expect(fingers[i], `${pitches.join(' ')}, note ${i + 1}: ${fingers.join(' ')}`).not.toBe(fingers[i - 1]);
      });
    }
  });

  it('keeps one finger on a key struck again, so a beginner does not change fingers on a repeated note', () => {
    const fingers = firsts(bestFingering('RH', line([65, 65, 64, 64, 62, 62, 60])));
    for (let i = 1; i < fingers.length; i += 2) expect(fingers[i]).toBe(fingers[i - 1]);
  });

  it('keeps the thumb off a black key where another finger can take it', () => {
    const fingers = firsts(bestFingering('RH', line([62, 64, 66, 67, 69])));
    expect(fingers[2]).not.toBe(1);
  });

  it('gives an empty piece an empty answer at no cost', () => {
    expect(bestFingering('RH', [])).toEqual({ fingers: [], cost: 0, steps: [] });
  });
});

describe('fingers the author wrote (ft_1_30.AC3)', () => {
  it('are kept, and the rest of the line is fitted around them', () => {
    const slices = line([60, 62, 64, 65, 67]);
    slices[0] = { ...slices[0]!, fixed: [2] };
    const fingers = firsts(bestFingering('RH', slices));
    expect(fingers[0]).toBe(2);
    for (let i = 1; i < fingers.length; i++) expect(fingers[i]).not.toBe(fingers[i - 1]);
  });

  it('cost at least as much as the free best, never less', () => {
    const free = bestFingering('RH', line([60, 62, 64, 65, 67]));
    const slices = line([60, 62, 64, 65, 67]);
    slices[2] = { ...slices[2]!, fixed: [1] };
    expect(bestFingering('RH', slices).cost).toBeGreaterThan(free.cost);
  });

  it('a slice whose written fingers cannot be played together is left as written and the line goes on', () => {
    const slices: FingerSlice[] = [
      { pitches: [60, 64], start: 0, end: QUARTER, fixed: [3, 3] },
      { pitches: [62], start: QUARTER, end: 2 * QUARTER },
    ];
    const result = bestFingering('RH', slices);
    expect(result.fingers[0]).toBeNull();
    expect(result.fingers[1]).toHaveLength(1);
  });
});

describe('a position the level teaches (ft_1_30.AC4)', () => {
  it('is preferred where it costs little, so a beginner piece keeps the level’s hand position', () => {
    // D E F: free, the search takes 1 2 3; in the level's C position (C4 1 to G4 5) it is 2 3 4
    expect(firsts(bestFingering('RH', line([62, 64, 65])))).toEqual([1, 2, 3]);
    const slices = line([62, 64, 65]).map((s, i) => ({ ...s, preferred: [([2, 3, 4] as const)[i]!] }));
    expect(firsts(bestFingering('RH', slices))).toEqual([2, 3, 4]);
  });
});

describe('chords (ft_1_30.AC5)', () => {
  it('gives every head of a chord its own finger, in the order the hand lies', () => {
    const result = bestFingering('RH', [{ pitches: [60, 64, 67], start: 0, end: QUARTER }]);
    expect(result.fingers[0]).toEqual([1, 3, 5]);
    const left = bestFingering('LH', [{ pitches: [48, 52, 55], start: 0, end: QUARTER }]);
    expect(left.fingers[0]).toEqual([5, 3, 1]);
  });

  it('fingers a chord progression with the hand kept in shape', () => {
    const slices: FingerSlice[] = [[60, 64, 67], [60, 65, 69], [59, 62, 67], [60, 64, 67]].map((pitches, i) => ({ pitches, start: i * QUARTER, end: (i + 1) * QUARTER }));
    const result = bestFingering('RH', slices);
    for (const f of result.fingers) {
      expect(f).not.toBeNull();
      expect([...f!].sort()).toEqual(f);
      expect(new Set(f).size).toBe(3);
    }
    expect(result.fingers[0]).toEqual([1, 3, 5]);
  });

  it('takes a chord in its own shape after a leap, not reaching toward the note before', () => {
    const slices: FingerSlice[] = [
      { pitches: [79], start: 0, end: QUARTER },
      { pitches: [60, 64, 67], start: QUARTER, end: 2 * QUARTER },
      { pitches: [60, 65, 69], start: 2 * QUARTER, end: 3 * QUARTER },
    ];
    expect(bestFingering('RH', slices).fingers.slice(1)).toEqual([[1, 3, 5], [1, 3, 5]]);
    expect(bestFingering('RH', [{ ...slices[0]!, pitches: [84], end: QUARTER / 2 }, ...slices.slice(1)]).fingers[1]).toEqual([1, 3, 5]);
  });

  it('gives two keys alone their textbook fingers, in both hands', () => {
    const alone = (hand: 'RH' | 'LH', pitches: number[]) => bestFingering(hand, [{ pitches, start: 0, end: QUARTER }]).fingers[0];
    expect([alone('RH', [60, 64]), alone('RH', [60, 67]), alone('RH', [60, 72])]).toEqual([[1, 3], [1, 5], [1, 5]]);
    expect([alone('LH', [48, 52]), alone('LH', [48, 55]), alone('LH', [48, 60])]).toEqual([[3, 1], [5, 1], [5, 1]]);
  });

  it('walks thirds over the five fingers, not with one pair sliding', () => {
    const thirds = (pairs: number[][]) => pairs.map((pitches, i) => ({ pitches, start: i * QUARTER, end: (i + 1) * QUARTER }));
    expect(bestFingering('RH', thirds([[60, 64], [62, 65], [64, 67]])).fingers).toEqual([[1, 3], [2, 4], [3, 5]]);
    expect(bestFingering('RH', thirds([[60, 64], [60, 64], [59, 62], [60, 64]])).fingers).toEqual([[2, 4], [2, 4], [1, 3], [2, 4]]);
  });

  it('keeps the textbook waltz bass and the minor arpeggio of the left hand', () => {
    const played = (bars: number[][]) => bestFingering('LH', bars.map((pitches, i) => ({ pitches, start: i * QUARTER, end: (i + 1) * QUARTER }))).fingers.map((f) => f!.join(''));
    const tonic = [[48], [52, 55], [52, 55]];
    expect(played([...tonic, [43], [53, 55], [53, 55], ...tonic])).toEqual(['5', '31', '31', '5', '21', '21', '5', '31', '31']);
    expect(played([36, 39, 43, 48, 51, 55, 60].map((p) => [p]))).toEqual(['5', '4', '2', '1', '3', '2', '1']);
  });

  it('takes no finger of a chord for the bass note before it or the note after it where the hand covers them all (ft_1_30.AC17)', () => {
    const line = [[60, 65], [64], [55], [67], [57], [67]].map((pitches, i) => ({ pitches, start: i * QUARTER, end: (i + 1) * QUARTER }));
    expect(bestFingering('LH', line).fingers.slice(0, 2)).toEqual([[5, 2], [1]]);
    const shares = (hand: 'RH' | 'LH', note: number, one: Finger, chord: number[], fingers: Finger[]) => transitionCost(hand, { pitches: [note], fingers: [one] }, { pitches: chord, fingers }, 0);
    expect(shares('LH', 48, 4, [52, 55], [4, 1]) - shares('LH', 48, 5, [52, 55], [4, 1])).toBeGreaterThanOrEqual(SHARED_FINGER);
    // a waltz bass far below: the hand jumps anyway, and the 5th finger comes back as taught
    const waltz = [[36], [48, 52, 55], [48, 52, 55]].map((pitches, i) => ({ pitches, start: i * QUARTER, end: (i + 1) * QUARTER }));
    expect(bestFingering('LH', waltz).fingers).toEqual([[5], [5, 3, 1], [5, 3, 1]]);
  });

  it('takes an octave from note to note with the thumb and the 5th finger, in both hands and directions', () => {
    for (const [hand, low, high] of [['RH', 1, 5], ['LH', 5, 1]] as const) {
      expect(firsts(bestFingering(hand, line([55, 67, 55])))).toEqual([low, high, low]);
      const cost = (a: Finger, b: Finger) => transitionCost(hand, { pitches: [55], fingers: [a] }, { pitches: [67], fingers: [b] }, 0);
      expect(cost(hand === 'RH' ? 2 : 5, hand === 'RH' ? 5 : 2) - cost(low, high)).toBeGreaterThanOrEqual(OCTAVE_JUMP);
    }
  });

  it('leaves a chord of more than five keys unfingered', () => {
    const result = bestFingering('RH', [{ pitches: [60, 62, 64, 65, 67, 69], start: 0, end: QUARTER }]);
    expect(result.fingers[0]).toBeNull();
  });
});

describe('a child\'s hand that remembers its place (ft_1_30.AC16)', () => {
  const chord = (hand: 'RH' | 'LH', pitches: number[], fingers: Finger[]) => sliceCost(hand, { pitches, fingers });

  it('takes a seventh and an octave with the thumb and the 5th finger, also between other chords', () => {
    const slices = [[59, 67], [60, 72], [57, 67]].map((pitches, i) => ({ pitches, start: i * QUARTER, end: (i + 1) * QUARTER }));
    expect(bestFingering('RH', slices).fingers).toEqual([[1, 5], [1, 5], [1, 5]]);
  });

  it('makes a stretch past an octave dearer with every semitone, for keys held together', () => {
    const [octave, ninth, tenth] = [72, 74, 76].map((top) => chord('RH', [60, top], [1, 5]));
    expect(ninth! - octave!).toBeGreaterThan(5);
    expect(tenth! - ninth!).toBeGreaterThan(5);
  });

  it('never slides thirds on one pair of fingers', () => {
    const fingers = bestFingering('RH', [[60, 64], [62, 65], [64, 67], [62, 65], [60, 64]].map((pitches, i) => ({ pitches, start: i * QUARTER, end: (i + 1) * QUARTER }))).fingers;
    expect(fingers).toEqual([[1, 3], [2, 4], [3, 5], [2, 4], [1, 3]]);
  });

  it('comes down where the whole line lies under the hand, with no thumb tucked under on the way', () => {
    // F A C and down to E: the thumb would have to pass twice if A took it
    expect(firsts(bestFingering('RH', line([74, 72, 71, 67, 65, 69, 72, 69, 67, 65, 64]))).slice(-4)).toEqual([4, 3, 2, 1]);
  });

  it('counts how far the hand is carried and how far a finger reaches from its place', () => {
    expect(placeCost(35, 35, 0)).toBe(0);
    expect(placeCost(35, 38, 0)).toBeGreaterThan(placeCost(35, 36, 0));
    expect(placeCost(35, 38, QUARTER)).toBeLessThan(placeCost(35, 38, 0));
    // the thumb over C4 (white key 35): E4 lies under the 3rd finger, and under the 2nd only with a reach
    expect(reachCost('RH', { pitches: [64], fingers: [3] }, 35)).toBe(0);
    expect(reachCost('RH', { pitches: [64], fingers: [2] }, 35)).toBeGreaterThan(0);
    expect(handPlaces('RH', { pitches: [64], fingers: [3] })).toEqual([34, 35, 36]);
  });
});

describe('the cost as a measure (ft_1_30.AC6)', () => {
  it('fingeringCost of the best fingering is the best cost, step by step', () => {
    const slices = line([60, 62, 64, 65, 67, 69, 71, 72]);
    const best = bestFingering('RH', slices);
    const again = fingeringCost('RH', slices, best.fingers.map((f) => f!));
    expect(again.cost).toBeCloseTo(best.cost);
    expect(again.steps).toEqual(best.steps);
    expect(best.steps.reduce((a, b) => a + b, 0)).toBeCloseTo(best.cost);
  });

  it('a wide-leaping line costs more than a stepwise one', () => {
    const steps = bestFingering('RH', line([60, 62, 64, 62, 60, 62, 64, 62]));
    const leaps = bestFingering('RH', line([60, 72, 62, 74, 60, 76, 64, 79]));
    expect(leaps.cost).toBeGreaterThan(steps.cost);
  });
});

describe('notes to slices (ft_1_30.AC5)', () => {
  it('groups notes struck together into one slice, lowest first, and remembers where each went', () => {
    const { slices, places } = handSlices('RH', [
      { midi: 67, start: 0, end: 480 }, { midi: 60, start: 0, end: 960 }, { midi: 62, start: 960, end: 1440, finger: 2 },
    ]);
    expect(slices.map((s) => s.pitches)).toEqual([[60, 67], [62]]);
    expect(slices[0]!.end).toBe(960);
    expect(places).toEqual([{ slice: 0, key: 1 }, { slice: 0, key: 0 }, { slice: 1, key: 0 }]);
    expect(slices[1]!.fixed).toEqual([2]);
  });

  it('a tied key keeps the finger it was struck with', () => {
    const { slices } = handSlices('RH', [
      { midi: 60, start: 0, end: 480, finger: 1 }, { midi: 64, start: 480, end: 960, tieNext: true, finger: 3 }, { midi: 64, start: 960, end: 1440 }, { midi: 62, start: 1440, end: 1920 },
    ]);
    expect(slices[2]!.tied).toEqual([true]);
    expect(bestFingering('RH', slices).fingers[2]).toEqual([3]);
    const kept = fingeringCost('RH', slices, [[1], [3], [3], [2]]).steps[2]!;
    const changed = fingeringCost('RH', slices, [[1], [3], [4], [2]]).steps[2]!;
    expect(changed - kept).toBeGreaterThanOrEqual(50);
  });
});

describe('a search does not remember the one before (ft_1_30.AC5)', () => {
  it('keeps a tied key on its finger and gives a leap its own, whichever was searched first', () => {
    // the tie's flag must not read as a digit of the leap: C sharp to B (1 to 11), D to A (2 to 21)
    for (const [low, high] of [[61, 71], [62, 81]] as const) {
      const tie = line([low, low, 62]).map((s, i) => (i === 1 ? { ...s, tied: [true] } : s));
      const leap = line([low, high, low, high]);
      const [leapFirst, tieAfter] = [firsts(bestFingering('RH', leap)), firsts(bestFingering('RH', tie))];
      expect(tieAfter[1]).toBe(tieAfter[0]);
      expect(firsts(bestFingering('RH', leap))).toEqual(leapFirst);
      expect(leapFirst).toEqual([1, 5, 1, 5]);
    }
  });
});

describe('one slice searched anew without walking the part again (ft_1_30.AC1)', () => {
  /** A made part, the same every run: single notes and chords, rests, written fingers, and one slice no hand can play. */
  const part = (seed: number): FingerSlice[] => {
    let x = seed;
    const roll = (n: number) => (x = (x * 48271) % 2147483647) % n;
    return Array.from({ length: 30 }, (_, i) => {
      const low = 55 + roll(20);
      const keys = i === 14 ? 6 : [1, 1, 1, 2, 3][roll(5)]!;
      const pitches = Array.from({ length: keys }, (_, k) => low + k * (2 + roll(2)));
      const written = keys < 6 && roll(3) === 0 ? { fixed: pitches.map((_, k) => (k === 0 ? ([1, 2, 3] as const)[roll(3)] : undefined)) } : {};
      return { pitches: [...new Set(pitches)].sort((a, b) => a - b), start: i * QUARTER, end: i * QUARTER + (roll(4) === 0 ? 120 : QUARTER), ...written, ...(roll(6) === 0 ? { setDown: true } : {}) };
    });
  };

  it.each(['RH', 'LH'] as const)('gives the %s the same saving as a search of the whole part for every slice, freed or lifted', (hand) => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const slices = part(seed);
      const search = freedSearch(hand, slices);
      const whole = (i: number, change: Partial<FingerSlice>) => bestFingering(hand, slices.map((s, k) => (k === i ? { ...s, ...change } : s)));
      slices.forEach((slice, i) => {
        const asIs = search(i, {});
        if (whole(i, {}).fingers[i] === null) return expect(asIs).toBeNull();
        for (const change of [{ fixed: [] }, { setDown: true }, { fixed: [], setDown: true }]) {
          const freed = search(i, change)!;
          expect(freed.cost - asIs!.cost, `seed ${seed}, slice ${i}`).toBeCloseTo(whole(i, change).cost - whole(i, {}).cost, 6);
          // The fingers it names cost no more than the best: equal ones may be named either way.
          expect(whole(i, { ...change, fixed: freed.fingers }).cost).toBeCloseTo(whole(i, change).cost, 6);
        }
      });
    }
  });
});
