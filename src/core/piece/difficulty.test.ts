// Covers core_08.AC18, core_08.AC1, core_08.AC2, core_08.AC3, core_08.AC6, core_08.AC7, core_08.AC9.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith, graceAt } from '../../../tests/helpers/charts';
import { PPQ } from '../chart/time';
import { complexityOf } from '../properties/complexity';
import { changesLoad, DIFFICULTY_WEIGHTS, DIMENSIONS, confirmedPoints, difficultyOf, featureLoad, shownPoints, difficultyOfPassage, difficultySummary, lengthKind, partDifficulties, pointsOf, scaleOf } from '../difficulty';

const Q = PPQ;
const BAR = 4 * Q;
type N = { tick: number; dur: number; midi: number; track?: string; tieNext?: boolean };
/** One bar of notes starting at `bar`, each `dur` long, on the given pitches. */
const run = (midis: number[], dur = Q, bar = 0, track = 'rh'): N[] => midis.map((midi, i) => ({ tick: bar * BAR + i * dur, dur, midi, track }));
const bar0 = (notes: N[], extra = {}) => difficultyOf(chartWith(notes, extra)).bars[0]!;

describe('lengthKind', () => {
  it('tells plain, dotted and tuplet lengths apart', () => {
    expect([4 * Q, 2 * Q, Q, Q / 2, Q / 4].map(lengthKind)).toEqual(['plain', 'plain', 'plain', 'plain', 'plain']);
    expect([3 * Q, 1.5 * Q, 0.75 * Q, 1.75 * Q].map(lengthKind)).toEqual(['dotted', 'dotted', 'dotted', 'dotted']);
    expect([Q / 3, (2 * Q) / 3, Q / 5].map(lengthKind)).toEqual(['tuplet', 'tuplet', 'tuplet']);
  });
});

describe('difficultyOf, per bar', () => {
  it('four quarter notes of one pitch are far easier than mixed triplets that jump (the worked example)', () => {
    const same = bar0(run([60, 60, 60, 60]));
    const triplets = bar0([...run([60, 64, 67], Q / 3), ...run([72, 65, 62], Q / 3).map((n) => ({ ...n, tick: n.tick + Q })), { tick: 2 * Q, dur: 2 * Q, midi: 60 }]);
    expect(same.features).toMatchObject({ presses: 4, rhythm: 0, leapPoints: 0, shifts: 0, accidentals: 0 });
    expect(triplets.features.rhythm).toBeGreaterThan(same.features.rhythm);
    expect(triplets.features.leapPoints).toBeGreaterThan(0);
    expect(triplets.features.shifts).toBeGreaterThan(0);
    expect(triplets.score).toBeGreaterThan(2 * same.score);
  });

  it('a bar with nothing to play scores 0 and does not pull the mean down', () => {
    const d = difficultyOf(chartWith([...run([60, 62, 64, 65]), ...run([67], Q, 2)]));
    expect(d.bars[1]).toMatchObject({ score: 0, features: { presses: 0 } });
    const two = difficultyOf(chartWith([...run([60, 62, 64, 65]), ...run([67], Q, 1)]));
    expect(d.score).toBe(two.score); // the empty bar adds neither to the mean nor to the length past 4 bars
  });

  it('counts onsets per second at the written tempo', () => {
    expect(bar0(run([60, 62, 64, 65])).features.onsetsPerSecond).toBe(2); // 4 quarters in 2 s at 120
    expect(bar0(run([60, 62, 64, 65]), { tempoMap: [{ tick: 0, bpm: 60 }] }).features.onsetsPerSecond).toBe(1);
  });

  it('counts the jump into a bar in that bar, and a chord is no jump', () => {
    const d = difficultyOf(chartWith([...run([60, 62, 64, 65]), ...run([72, 71], 2 * Q, 1)]));
    expect(d.bars[1]!.features.leapPoints).toBe(3); // F4 to C5 is a fifth (3 points), C5 to B4 a step
    const chord = bar0([{ tick: 0, dur: Q, midi: 60 }, { tick: 0, dur: Q, midi: 64 }, { tick: 0, dur: Q, midi: 67 }]);
    expect(chord.features).toMatchObject({ chordNotes: 2, leapPoints: 0 });
  });

  it('a hand that stays in five fingers never shifts; a run past them does', () => {
    expect(bar0([...run([64, 62, 60, 67])]).features.shifts).toBe(0); // E D C G: C position, whichever note comes first
    expect(bar0(run([60, 62, 64, 65, 67, 69, 71, 72], Q / 2)).features.shifts).toBe(1); // a C major scale
  });

  it('core_08.AC43 a wide chord struck again is no hand shift, a wide chord on other keys is one', () => {
    const octave = (tick: number, low: number): N[] => [low, low + 12].map((midi) => ({ tick, dur: Q, midi }));
    const again = [0, 1, 2, 3].flatMap((i) => octave(i * Q, 60));
    expect(bar0(again).features.shifts).toBe(0);
    expect(difficultyOf(chartWith([...again, ...again.map((n) => ({ ...n, tick: n.tick + BAR }))])).bars[1]!.features.shifts).toBe(0); // over the bar line too
    expect(bar0([...octave(0, 60), ...octave(Q, 62), ...octave(2 * Q, 62), ...octave(3 * Q, 60)]).features.shifts).toBe(2);
  });

  it("core_08.AC35 black keys count as a share of the bar's sounding time, whether the key signature gives them or not", () => {
    const white = bar0(run([60, 62, 64, 65]));
    const black = bar0(run([61, 63, 64, 65]));
    expect([white.features.blackKeys, black.features.blackKeys]).toEqual([0, 0.5]);
    const inD = { keyMap: [{ tick: 0, fifths: 2, mode: 'major' }] };
    const given = bar0(run([62, 64, 66, 67]), inD);
    expect(given.features).toMatchObject({ blackKeys: 0.25, accidentals: 0 });
    expect(given.parts.reading).toBeGreaterThan(white.parts.reading);
    expect(bar0([...run([61], 3 * Q), { tick: 3 * Q, dur: Q, midi: 60 }]).features.blackKeys).toBe(0.75);
    expect(bar0([...run([61, 61, 61], Q), { tick: 3 * Q, dur: Q, midi: 60 }]).features.blackKeys).toBe(0.75); // split, the same share
  });

  it('core_08.AC35 a key signature costs less than the black keys it brings: they are charged where they are played', () => {
    const inC = difficultyOf(chartFromAbc('C D F G|'));
    const signOnly = difficultyOf(chartFromAbc('C D F G|', { key: 'Eb' }));
    const played = difficultyOf(chartFromAbc('C E F A|', { key: 'Eb' })); // E flat and A flat, from the signature
    expect([signOnly, played].map((d) => [d.bars[0]!.features.accidentals, d.bars[0]!.features.blackKeys])).toEqual([[0, 0], [0, 0.5]]);
    const sign = signOnly.score - inC.score;
    expect(sign).toBeGreaterThan(0);
    expect(played.parts.reading - signOnly.parts.reading).toBeGreaterThan(3 * sign);
  });

  it('an accidental is a note the key signature does not give', () => {
    const inG = { keyMap: [{ tick: 0, fifths: 1, mode: 'major' }] };
    expect(bar0(run([66, 67]), inG).features.accidentals).toBe(0); // F sharp in G major
    expect(bar0(run([65, 67]), inG).features.accidentals).toBe(1); // F natural in G major
    expect(bar0(run([61, 60])).features.accidentals).toBe(1); // C sharp in C major
  });

  it('both hands sounding together, and two voices in one hand, make a bar harder', () => {
    const rh = run([60, 62, 64, 65]);
    const alone = bar0(rh);
    const together = bar0([...rh, { tick: 0, dur: BAR, midi: 48, track: 'lh' }]);
    expect(together.features.handsOverHeld).toBeGreaterThan(0);
    expect(together.score).toBeGreaterThan(alone.score);
    const chart = chartWith([...rh, { tick: 0, dur: BAR, midi: 55 }]);
    const twoVoices = difficultyOf({ ...chart, notes: chart.notes.map((n) => (n.midi === 55 ? { ...n, voice: 2 } : n)) }).bars[0]!;
    expect(twoVoices.features.extraVoices).toBe(1);
  });

  it('core_08.AC18 hands by turns cost nothing for how the hands move', () => {
    const f = bar0([...run([60, 62]), { tick: 2 * Q, dur: Q, midi: 48, track: 'lh' }, { tick: 3 * Q, dur: Q, midi: 47, track: 'lh' }]).features;
    expect([f.handsParallel, f.handsOverHeld, f.handsContrary, f.handsTwoRhythms]).toEqual([0, 0, 0, 0]);
  });

  it('core_08.AC18 hands in unison move in parallel', () => {
    const f = bar0([...run([60, 62, 64, 65]), ...run([48, 50, 52, 53], Q, 0, 'lh')]).features;
    expect([f.handsParallel, f.handsOverHeld, f.handsContrary, f.handsTwoRhythms]).toEqual([1, 0, 0, 0]);
  });

  it('core_08.AC18 hands that start together but move apart are in contrary motion, the first press of each in parallel', () => {
    const f = bar0([...run([60, 62, 64, 65]), ...run([48, 47, 45, 43], Q, 0, 'lh')]).features;
    expect([f.handsParallel, f.handsContrary]).toEqual([0.25, 0.75]);
  });

  it('core_08.AC18 a hand moving over a note the other holds moves over a held note', () => {
    const f = bar0([...run([60, 62, 64, 65]), { tick: 0, dur: BAR, midi: 48, track: 'lh' }]).features;
    expect([f.handsParallel, f.handsOverHeld, f.handsContrary, f.handsTwoRhythms]).toEqual([0.4, 0.6, 0, 0]);
  });

  it('core_08.AC18 each hand starting notes while the other holds one is two rhythms', () => {
    const rh = [{ tick: 0, dur: Q, midi: 64 }, { tick: Q, dur: Q, midi: 65 }, { tick: 2 * Q, dur: 2 * Q, midi: 67 }];
    const lh = [{ tick: 0, dur: 3 * Q, midi: 48, track: 'lh' }, { tick: 3 * Q, dur: Q, midi: 47, track: 'lh' }];
    const f = bar0([...rh, ...lh]).features;
    expect([f.handsParallel, f.handsOverHeld, f.handsContrary, f.handsTwoRhythms]).toEqual([0, 0, 0, 1]);
  });

  it('core_08.AC18 weighs the ways the hands move in their order: parallel, over a held note, contrary, two rhythms', () => {
    const w = DIFFICULTY_WEIGHTS.bar;
    expect(w.handsParallel).toBeLessThan(w.handsOverHeld);
    expect(w.handsOverHeld).toBeLessThan(w.handsContrary);
    expect(w.handsContrary).toBeLessThan(w.handsTwoRhythms);
  });

  it('core_08.AC36 each further one of a kind in a bar adds less than the one before it, and never less than nothing', () => {
    const adds = [1, 2, 3, 4, 5, 6].map((n) => featureLoad(n) - featureLoad(n - 1));
    expect(featureLoad(0)).toBe(0);
    for (const [i, add] of adds.entries()) {
      expect(add).toBeGreaterThan(0);
      if (i > 0) expect(add).toBeLessThan(adds[i - 1]!);
    }
    // four accidentals in a bar cost less than four times one
    const reading = (midis: number[]) => bar0(run(midis)).parts.reading - DIFFICULTY_WEIGHTS.bar.blackKeys * featureLoad(bar0(run(midis)).features.blackKeys);
    expect(reading([61, 63, 66, 68])).toBeLessThan(4 * reading([61, 62, 64, 65]));
  });

  it('core_08.AC36 a piece’s changes of tempo, key and meter add less and less: a hundred never outweigh the notes', () => {
    const load = (tempoChanges: number, keyChanges = 0, meterChanges = 0) => changesLoad({ tempoChanges, keyChanges, meterChanges });
    expect(load(0)).toBe(0);
    const doublings = [1, 2, 4, 8, 16, 32, 64].map((n) => load(2 * n) - load(n));
    for (const add of doublings) {
      expect(add).toBeGreaterThan(0);
      expect(add).toBeLessThanOrEqual(1);
    }
    expect(load(100)).toBeLessThan(load(1) * 10);
    expect(load(1, 1)).toBeGreaterThan(load(1));
    expect(load(1, 1, 1)).toBeGreaterThan(load(1, 1));
    // and the piece's score counts them so
    const d = difficultyOf(chartWith([...run([60, 62, 64, 62]), ...run([60, 62, 64, 62], Q, 1)], { tempoMap: Array.from({ length: 8 }, (_, i) => ({ tick: i * Q, bpm: i % 2 ? 90 : 80 })) }));
    expect(d.piece.tempoChanges).toBe(7);
    expect(d.parts.structure).toBeCloseTo(load(7), 1);
  });

  it('a tied-on note is not pressed again; a grace note is', () => {
    const tied = bar0([{ tick: 0, dur: 2 * Q, midi: 60, tieNext: true }, { tick: 2 * Q, dur: 2 * Q, midi: 60 }]);
    expect(tied.features.presses).toBe(1);
    const grace = bar0(run([60, 62, 64, 65]), { graces: [graceAt(Q, 64)] });
    expect(grace.features.presses).toBe(5);
    expect(grace.score).toBeGreaterThan(bar0(run([60, 62, 64, 65])).score);
  });

  it('a held note written as two tied ones in its bar is as hard as the one note', () => {
    const half = bar0([{ tick: 0, dur: 2 * Q, midi: 61 }, ...run([60, 62]).map((n) => ({ ...n, tick: n.tick + 2 * Q }))]);
    const tied = bar0([{ tick: 0, dur: Q, midi: 61, tieNext: true }, { tick: Q, dur: Q, midi: 61 }, ...run([60, 62]).map((n) => ({ ...n, tick: n.tick + 2 * Q }))]);
    expect(tied.features).toEqual(half.features);
  });

  it('a key two voices of a hand share is one key pressed, no chord', () => {
    const chart = chartWith([...run([60, 62, 64, 65]), { tick: 0, dur: BAR, midi: 60 }]);
    chart.notes[4]!.voice = 2;
    const shared = difficultyOf(chart).bars[0]!.features;
    expect(shared).toMatchObject({ presses: 4, chordNotes: 0, extraVoices: 1 });
    // the longer of the two is the one that is held on by its tie
    const tied = chartWith([{ tick: 0, dur: Q, midi: 61, tieNext: true }, { tick: Q, dur: Q, midi: 61 }, { tick: 0, dur: 1.5 * Q, midi: 61 }, { tick: 2 * Q, dur: 2 * Q, midi: 60 }]);
    tied.notes[2]!.voice = 2;
    expect(difficultyOf(tied).bars[0]!.features.blackKeys).toBe(0.5);
    expect(difficultyOf(chartFromAbc('[CE] D E F |]')).bars[0]!.features).toMatchObject({ presses: 5, chordNotes: 1 });
  });

  it('counts only the notes the student plays, not accompaniment', () => {
    const rh = run([60, 62, 64, 65]);
    expect(bar0([...rh, ...run([48, 50, 52, 53], Q / 2, 0, 'bk')])).toEqual(bar0(rh));
  });
});

describe('difficultyOf, per piece', () => {
  const easy = [0, 1, 2, 3].flatMap((b) => run([60, 62, 64, 62], Q, b));

  it('names the hardest bars, at most three, in bar order', () => {
    const hard = run([60, 67, 61, 72], Q / 3).concat(run([60, 72], (8 * Q) / 3).map((n) => ({ ...n, tick: n.tick + Q })));
    const d = difficultyOf(chartWith([...easy.filter((n) => n.tick >= BAR), ...hard]));
    expect(d.hardest).toEqual([0]);
    expect(difficultyOf(chartWith(easy)).hardest).toEqual([]);
  });

  it('a change of meter, key or tempo makes the piece harder', () => {
    const plain = difficultyOf(chartWith(easy)).score;
    expect(difficultyOf(chartWith(easy, { keyMap: [{ tick: 0, fifths: 0, mode: 'major' }, { tick: 2 * BAR, fifths: 1, mode: 'major' }] })).score).toBeGreaterThan(plain);
    expect(difficultyOf(chartWith(easy, { tempoMap: [{ tick: 0, bpm: 120 }, { tick: 2 * BAR, bpm: 100 }] })).piece.tempoChanges).toBe(1);
    expect(difficultyOf(chartWith(easy, { meterMap: [{ tick: 0, num: 4, den: 4 }, { tick: 2 * BAR, num: 4, den: 4 }] })).score).toBeGreaterThan(plain);
  });

  it('numbers bars as printed: a pick-up is bar 0', () => {
    const chart = chartWith(easy);
    const withPickup = { ...chart, bars: [{ index: 0, startTick: 0, endTick: Q }, ...chart.bars.slice(1).map((b, i) => ({ ...b, index: i + 1 }))] };
    expect(difficultyOf(withPickup).bars.map((b) => b.printed)).toEqual([0, 1, 2, 3]);
    expect(difficultyOf(chart).bars.map((b) => b.printed)).toEqual([1, 2, 3, 4]);
  });

  it('a faster tempo never makes a piece easier (property)', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 30, max: 300 }), fc.integer({ min: 0, max: 200 }), (bpm, more) => {
        const at = (b: number) => difficultyOf(chartWith(easy, { tempoMap: [{ tick: 0, bpm: b }] })).score;
        expect(at(bpm + more)).toBeGreaterThanOrEqual(at(bpm));
      }),
    );
  });
});

describe('scaleOf', () => {
  it('core_08.AC2 maps a score onto half stars 1 to 50, the Beginner grade on the ten steps of d138, never lower for a higher score (property)', async () => {
    expect(scaleOf(0)).toBe(1);
    expect(scaleOf(1000)).toBe(50);
    expect(DIFFICULTY_WEIGHTS.scaleStarts.map(scaleOf)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(scaleOf(DIFFICULTY_WEIGHTS.beginnerEnd - 0.01)).toBe(10);
    expect(scaleOf(DIFFICULTY_WEIGHTS.beginnerEnd)).toBe(11);
    await fc.assert(
      fc.property(fc.double({ min: 0, max: 300, noNaN: true }), fc.double({ min: 0, max: 300, noNaN: true }), (a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        expect(scaleOf(low)).toBeLessThanOrEqual(scaleOf(high));
        expect(Number.isInteger(scaleOf(a))).toBe(true);
      }),
    );
  });
});

describe('difficultySummary', () => {
  it('says the points, the grade and stars, the confirmed number and the hardest bars as printed', () => {
    const easy = [0, 1, 2, 3].flatMap((b) => run([60, 62, 64, 62], Q, b));
    const hard = run([60, 67, 61, 72], Q / 3);
    const d = difficultyOf(chartWith([...easy.filter((n) => n.tick < 3 * BAR), ...hard.map((n) => ({ ...n, tick: n.tick + 3 * BAR }))]));
    expect(difficultySummary(d, 2)).toMatch(new RegExp(`^difficulty ${d.points}/100, beginner [\\d.]+ stars, proposed \\(confirmed 2 half stars, score ${d.score}, hardest bars 4\\)$`));
    expect(difficultySummary(difficultyOf(chartWith(easy)))).toMatch(/^difficulty \d+\/100, beginner [\d.]+ stars, proposed \(not confirmed, score [\d.]+\)$/);
  });
});

describe('pointsOf (d157)', () => {
  it('core_08.AC12 the points above Beginner climb at a rate that keeps the points fitted to the graded set', () => {
    // 20 + 80 (1 - 1/e) at one `tail` of score past the end of Beginner
    expect(DIFFICULTY_WEIGHTS.tail).toBe(42);
    expect(pointsOf(DIFFICULTY_WEIGHTS.beginnerEnd + 42)).toBe(71);
  });

  it('core_08.AC2 gives 1 to 100, two points per step of d138 in the Beginner grade, never fewer for a higher score (property)', async () => {
    expect(pointsOf(0)).toBe(1);
    expect(pointsOf(10_000)).toBe(100);
    expect(pointsOf(DIFFICULTY_WEIGHTS.beginnerEnd - 0.01)).toBe(20);
    expect(pointsOf(DIFFICULTY_WEIGHTS.beginnerEnd)).toBe(21);
    await fc.assert(
      fc.property(fc.double({ min: 0, max: 400, noNaN: true }), fc.double({ min: 0, max: 400, noNaN: true }), (a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        expect(pointsOf(low)).toBeLessThanOrEqual(pointsOf(high));
        expect(Math.ceil(pointsOf(a) / 2)).toBe(scaleOf(a));
        expect(Number.isInteger(pointsOf(a))).toBe(true);
      }),
    );
  });

  it("a person's confirmed half stars are two points each", () => {
    expect([1, 10, 11, 50].map(confirmedPoints)).toEqual([2, 20, 22, 100]);
  });

  it('core_08.AC5 confirmed half stars are the stars a card shows: h half stars fill h / 2 stars of their grade', () => {
    for (let h = 1; h <= 10; h++) expect(complexityOf(confirmedPoints(h))).toEqual({ grade: 'beginner', stars: h / 2 });
    expect(complexityOf(confirmedPoints(11))).toEqual({ grade: 'intermediate', stars: 0.5 });
  });

  it('core_08.AC5 the game shows the confirmed half stars as points, else the proposal', () => {
    const proposed = difficultyOf(chartWith(run([60, 62, 64, 65])));
    expect(shownPoints(11, proposed)).toBe(22);
    expect(shownPoints(undefined, proposed)).toBe(proposed.points);
  });

  it('core_08.AC41 what others say of a piece moves its points by their weight, never a number a person confirmed', () => {
    const proposed = difficultyOf(chartWith(run([60, 62, 64, 65])));
    expect(shownPoints(undefined, proposed, { score: 40, weight: 0 })).toBe(proposed.points);
    expect(shownPoints(undefined, proposed, { score: 40, weight: 1 })).toBe(pointsOf(40));
    const half = shownPoints(undefined, proposed, { score: 40, weight: 0.5 });
    expect(half).toBeGreaterThan(proposed.points);
    expect(half).toBeLessThan(pointsOf(40));
    expect(shownPoints(11, proposed, { score: 40, weight: 1 })).toBe(22);
  });
});

describe('difficultyOfPassage', () => {
  it('a bar has the same rhythm after a pick-up of an eighth, in an x/8 meter and on its own', () => {
    const triplets = (tick: number): N[] => [60, 62, 64].map((midi, i) => ({ tick: tick + i * (Q / 3), dur: Q / 3, midi }));
    const full = [...triplets(0), ...run([65, 67, 65]).map((n) => ({ ...n, tick: n.tick + Q }))];
    const later = [{ tick: 0, dur: Q / 2, midi: 59 }, ...full.map((n) => ({ ...n, tick: n.tick + Q / 2 }))];
    const bars = [{ index: 0, startTick: 0, endTick: Q / 2 }, { index: 1, startTick: Q / 2, endTick: Q / 2 + BAR }];
    const plain = chartWith(full);
    const pickup = { ...plain, bars, notes: chartWith(later).notes.map((n) => ({ ...n, bar: n.tick < Q / 2 ? 0 : 1 })) };
    expect(difficultyOf(plain).bars[0]!.features.rhythm).toBe(1.5);
    expect(difficultyOf(pickup).bars[1]!.features.rhythm).toBe(1.5);
    expect(difficultyOfPassage(pickup, [{ first: 1, last: 1 }]).bars[0]!.features.rhythm).toBe(1.5);
    // an eighth before the bar line is off the beat, alone or not
    expect(difficultyOfPassage(pickup, [{ first: 0, last: 0 }]).bars[0]!.parts).toEqual(difficultyOf(pickup).bars[0]!.parts);
    const threeEight = chartFromAbc('C3/4 D/4 E/2 | C3/4 D/4 E/2 |]', { meter: '3/8', hands: ['RH'] });
    const [first, second] = difficultyOf(threeEight).bars;
    expect(second!.features.rhythm).toBe(first!.features.rhythm);
  });

  it('a bar cut in two by a repeat keeps its beat in the second part', () => {
    const at = BAR + 3 * Q;
    const notes: N[] = [...run([60, 62, 64, 62]), ...run([60, 62, 64], Q, 1), { tick: at, dur: Q / 2, midi: 65 }, { tick: at + Q / 2, dur: Q / 4, midi: 67 }, { tick: at + 0.75 * Q, dur: Q / 4, midi: 65 }, ...run([64, 62, 60, 60], Q, 2)];
    const whole = chartWith(notes);
    const lines = [0, BAR, at + Q / 2, 2 * BAR, 3 * BAR];
    const cut = {
      ...whole,
      bars: lines.slice(1).map((endTick, index) => ({ index, startTick: lines[index]!, endTick })),
      notes: whole.notes.map((n) => ({ ...n, bar: lines.findIndex((_, i) => n.tick < lines[i + 1]!) })),
    };
    // the second part: half a beat in, then a quarter of a beat later
    expect(difficultyOf(cut).bars.map((b) => b.features.rhythm)).toEqual([0, 0, 1, 0]);
  });

  it('a first bar cut in two is no pick-up, and a short bar in a new meter is no second part', () => {
    const cutAt = (chart: ReturnType<typeof chartWith>, lines: number[], extra = {}) => ({
      ...chart, ...extra,
      bars: lines.slice(1).map((endTick, index) => ({ index, startTick: lines[index]!, endTick })),
      notes: chart.notes.map((n) => ({ ...n, bar: lines.findIndex((_, i) => n.tick < lines[i + 1]!) })),
    });
    const at = (ticks: number[]) => chartWith(ticks.map((tick, i) => ({ tick, dur: (ticks[i + 1] ?? tick + Q) - tick, midi: 60 + (i % 3) * 2 })));
    // a dotted eighth and a sixteenth in the first beat
    const line = at([0, 360, 480, 960, 1440, 1680, 1920, 2400, 2880, 3360]);
    expect(difficultyOf(cutAt(line, [0, 3.5 * Q, BAR, 2 * BAR])).bars[0]!.features.rhythm).toBe(0);
    const meters = { meterMap: [{ tick: 0, num: 3, den: 8 }, { tick: 720, num: 6, den: 8 }] };
    expect(difficultyOf(cutAt(at([0, 720, 1080, 1200]), [0, 720, 1440, 1680], meters)).bars[1]!.features.rhythm).toBe(0);
  });

  // Bar 1 sits low (C position), bar 2 high (G5 position), bar 3 low again.
  const piece = chartWith([...run([60, 62, 64, 62], Q, 0), ...run([79, 81, 83, 81], Q, 1), ...run([60, 62, 64, 62], Q, 2)]);

  it('one contiguous range scores like the whole piece cut to those bars', () => {
    const whole = difficultyOf(piece);
    const first = difficultyOfPassage(piece, [{ first: 0, last: 0 }]);
    expect(first.bars).toEqual([whole.bars[0]]);
    expect(difficultyOfPassage(piece, [{ first: 0, last: 2 }]).score).toBe(whole.score);
  });

  it('A straight into C has no jump at the seam; A into B has one, and bars keep their written numbers', () => {
    const ac = difficultyOfPassage(piece, [{ first: 0, last: 0 }, { first: 2, last: 2 }]);
    const ab = difficultyOfPassage(piece, [{ first: 0, last: 1 }]);
    expect(ac.bars.map((b) => [b.index, b.printed])).toEqual([[0, 1], [2, 3]]);
    expect(ac.bars[1]!.features).toMatchObject({ leapPoints: 0, shifts: 0 });
    expect(ab.bars[1]!.features.leapPoints).toBeGreaterThan(0);
    expect(ab.bars[1]!.features.shifts).toBe(1);
    expect(ac.piece.keyChanges + ac.piece.tempoChanges + ac.piece.meterChanges).toBe(0); // the seam is no change
  });

  it('names the hardest bar by its written index, once, even when a range repeats', () => {
    const hardSecond = chartWith([...run([60, 62, 64, 62], Q, 0), ...run([60, 62, 64, 62], Q, 1), ...run([60, 67, 61, 72], Q / 3, 2)]);
    expect(difficultyOfPassage(hardSecond, [{ first: 0, last: 0 }, { first: 2, last: 2 }]).hardest).toEqual([2]);
    const loop = difficultyOfPassage(hardSecond, [{ first: 0, last: 0 }, { first: 2, last: 2 }, { first: 0, last: 0 }, { first: 2, last: 2 }]);
    expect(loop.hardest).toEqual([2]);
    expect(difficultySummary(loop)).toMatch(/hardest bars 3\)$/);
  });

  it('keeps a key change inside a range and drops a map entry the seam repeats', () => {
    const keyMap = [{ tick: 0, fifths: 0, mode: 'major' }, { tick: BAR + Q, fifths: 1, mode: 'major' }];
    const chart = chartWith([...run([60, 62, 64, 62], Q, 0), ...run([67, 66, 67, 69], Q, 1), ...run([67, 66, 67, 69], Q, 2)], { keyMap });
    expect(difficultyOfPassage(chart, [{ first: 0, last: 1 }]).piece.keyChanges).toBe(1); // the change inside bar 2 survives
    expect(difficultyOfPassage(chart, [{ first: 2, last: 2 }, { first: 2, last: 2 }]).piece.keyChanges).toBe(0); // G major at both seams
    expect(difficultyOfPassage(chart, [{ first: 2, last: 2 }, { first: 0, last: 0 }]).piece.keyChanges).toBe(1); // G back to C
  });

  it('refuses an empty passage and a range outside the bars', () => {
    expect(() => difficultyOfPassage(piece, [])).toThrow();
    expect(() => difficultyOfPassage(piece, [{ first: 2, last: 5 }])).toThrow();
  });
});

describe('partDifficulties', () => {
  it('scores each named part on its own bars', () => {
    const chart = chartWith([...run([60, 62, 64, 62], Q, 0), ...run([60, 67, 61, 72], Q / 3, 1)], { phrases: [{ name: 'Calm', startBar: 0, endBar: 0 }, { name: 'Storm', startBar: 1, endBar: 1 }] });
    const [calm, storm] = partDifficulties(chart);
    expect(calm!.name).toBe('Calm');
    expect(storm!.difficulty.points).toBeGreaterThan(calm!.difficulty.points);
    expect(storm!.difficulty.bars.map((b) => b.printed)).toEqual([2]);
  });
});

describe('parts: the score split by dimension', () => {
  const sum = (parts: Record<string, number>) => Object.values(parts).reduce((a, b) => a + b, 0);

  it('the parts of a bar and of a piece add up to its score (core_08.AC9)', () => {
    const d = difficultyOf(chartWith([...run([60, 64, 61, 72], Q / 2), ...run([60, 62], 2 * Q, 1)], { keyMap: [{ tick: 0, fifths: 2, mode: 'major' }] }));
    for (const b of d.bars) expect(sum(b.parts)).toBeCloseTo(b.score, 1);
    expect(sum(d.parts)).toBeCloseTo(d.score, 1);
    expect(Object.keys(d.parts)).toEqual([...DIMENSIONS]);
  });

  it('puts each kind of difficulty where it belongs', () => {
    const chord = bar0([{ tick: 0, dur: BAR, midi: 60 }, { tick: 0, dur: BAR, midi: 64 }, { tick: 0, dur: BAR, midi: 67 }]);
    expect(chord.parts.texture).toBeGreaterThan(0);
    expect(chord.parts.pitch).toBe(0);
    const leaps = bar0(run([60, 67, 60, 67]));
    expect(leaps.parts.pitch).toBeGreaterThan(0);
    const sharp = bar0(run([61, 60]));
    expect(sharp.parts.reading).toBeGreaterThan(0);
    const inD = difficultyOf(chartWith(run([62, 66, 69, 66]), { keyMap: [{ tick: 0, fifths: 2, mode: 'major' }] }));
    expect(inD.parts.reading).toBeGreaterThan(0); // the key signature is read
    expect(inD.parts.structure).toBe(0);
  });
});
