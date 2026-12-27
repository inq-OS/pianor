import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { heardMs, tickToMs } from '../chart';
import { PPQ } from '../chart/time';
import { payPoints } from './payRuler';
import progressionJson from '../../../content/curriculum/progression.json';
import type { PieceResult } from '../judge/types';
import { parseProgressionConfig } from './config';
import { deriveProgress, emptyProfile, recordAttempt } from './profile';
import { SHAPE_REWARD } from './trainerReward';
import { computePassXp } from './xp';
import { PLAY_REWARD, READING_BPM, backFromAway, followedPercent, lineXp, playMeasure, playXp, playedTempoRatio, readingLine, type PlayedOnset } from './playXp';

const quarters = chartWith(Array.from({ length: 16 }, (_, i) => ({ tick: i * PPQ, dur: PPQ, midi: 60 })), { tempoMap: [{ tick: 0, bpm: 90 }] });
const STEPS = [60, 62, 64, 62, 60, 64, 67, 65, 64, 62, 60, 62, 64, 65, 67, 60, 62, 64];
const TRIPLET = PPQ / 3;
const triplets = chartWith(Array.from({ length: 18 }, (_, i) => ({ tick: i * TRIPLET, dur: TRIPLET, midi: STEPS[i]! })), {
  tempoMap: [{ tick: 0, bpm: 90 }],
  meterMap: [{ tick: 0, num: 3, den: 4 }],
});
const sixteenths = chartWith(Array.from({ length: 128 }, (_, i) => ({ tick: i * (PPQ / 4), dur: PPQ / 4, midi: 60 })), { tempoMap: [{ tick: 0, bpm: 90 }] });

/** Onsets of every note of a chart played at `bpm`, each pushed by `jitter(i)` ms. */
function played(chart: typeof quarters, bpm: number, jitter: (i: number) => number = () => 0): PlayedOnset[] {
  return chart.notes.map((n, i) => ({ tick: n.tick, ms: (n.tick / PPQ) * (60000 / bpm) + jitter(i) }));
}

describe('a play is paid by its difficulty at the tempo played and its steadiness (ft_0_10.AC9)', () => {
  it('ft_0_10.AC9 four bars of C in quarters at an uneven beat pay at most 2 XP', () => {
    const uneven = played(quarters, 90, (i) => (i % 3 === 0 ? 0 : i % 3 === 1 ? 400 : -250) + i * 60);
    const m = playMeasure(quarters, uneven);
    expect(playXp(m, 1)).toBeLessThanOrEqual(2);
    expect(playXp(m, 1)).toBeGreaterThan(0);
  });

  it('ft_0_10.AC9 two clean bars of eighth triplets in 3/4 at 90 bpm pay about 10 XP, several times the C quarters', () => {
    const xp = playXp(playMeasure(triplets, played(triplets, 90)), 1);
    expect(xp).toBeGreaterThanOrEqual(8);
    expect(xp).toBeLessThanOrEqual(12);
    expect(xp).toBeGreaterThan(3.5 * playXp(playMeasure(quarters, played(quarters, 90)), 1));
  });

  it('ft_0_10.AC9 a fast written piece crawled through pays as a slow one', () => {
    const atTempo = playMeasure(sixteenths, played(sixteenths, 90));
    const crawled = playMeasure(sixteenths, played(sixteenths, 22.5));
    expect(crawled.ratio).toBeCloseTo(0.25, 2);
    // paid as the same notes written at the crawled tempo, at least three tenths below the written tempo's pay
    const writtenSlow = { ...sixteenths, tempoMap: [{ tick: 0, bpm: 22.5 }] };
    expect(crawled.points).toBe(payPoints(writtenSlow));
    expect(crawled.points).toBeLessThanOrEqual(atTempo.points * 0.7);
  });

  it('ft_0_10.AC9 a Wait-mode pass with long pauses between notes pays less than one at tempo', () => {
    const atTempo = playMeasure(triplets, played(triplets, 90));
    const paused = playMeasure(triplets, played(triplets, 90, (i) => i * 1500));
    expect(paused.ratio).toBeLessThan(0.5);
    expect(playXp(paused, 1)).toBeLessThan(playXp(atTempo, 1));
  });

  it('ft_0_10.AC9 playing faster than written pays no more than the written tempo', () => {
    const fast = playMeasure(triplets, played(triplets, 180));
    expect(fast.ratio).toBe(1);
    expect(fast.points).toBe(payPoints(triplets));
  });

  it('ft_0_10.AC9 a page opened in the middle of a play costs no steadiness, however long it stays open', () => {
    const steady = played(quarters, 90, (i) => (i % 2) * 20);
    const usual = playMeasure(quarters, steady);
    for (const away of [5_000, 60_000, 3_600_000]) {
      const back = steady.map((o, i) => (i < 6 ? o : { ...o, ms: o.ms + away, ...(i === 6 ? backFromAway : {}) }));
      expect(playXp(playMeasure(quarters, back), 1)).toBeCloseTo(playXp(usual, 1), 1);
    }
  });

  it('ft_0_10.AC9 a chord begun before a page opened and finished after it is no slow gap either', () => {
    const steady = played(quarters, 90);
    const chord: PlayedOnset[] = [...steady.slice(0, 6), { ...steady[5]!, ms: steady[5]!.ms + 60_000, ...backFromAway }, ...steady.slice(6).map((o) => ({ ...o, ms: o.ms + 60_000 }))];
    expect(playMeasure(quarters, chord).spread).toBeCloseTo(0, 5);
  });

  it('ft_0_10.AC9 one stop in a swing piece costs a tenth wherever it falls, a second never pays more', () => {
    for (const count of [17, 32]) {
      const chart = chartWith(Array.from({ length: count }, (_, i) => ({ tick: i * (PPQ / 2), dur: PPQ / 2, midi: STEPS[i % STEPS.length]! })), { tempoMap: [{ tick: 0, bpm: 90 }], swing: true });
      for (const at of [(tick: number) => tickToMs(chart.tempoMap, tick, chart.ppq), (tick: number) => heardMs(chart, tick)]) {
        const pay = (stops: number[]) => playXp(playMeasure(chart, chart.notes.map((n, i) => ({ tick: n.tick, ms: at(n.tick) + 5_000 * stops.filter((s) => i >= s).length }))), 1);
        const steady = pay([]);
        for (let stop = 1; stop < count; stop++) {
          const one = pay([stop]);
          expect(one / steady).toBeCloseTo(SHAPE_REWARD.stopShare, 5);
          expect(pay([stop, 1 + (stop % (count - 1))])).toBeLessThan(one + 1e-9);
        }
      }
    }
  });

  it('core_09.AC80 a swing piece pays the same played swung as played even, at any pace', () => {
    const eighths = chartWith(Array.from({ length: 32 }, (_, i) => ({ tick: i * (PPQ / 2), dur: PPQ / 2, midi: STEPS[i % STEPS.length]! })), { tempoMap: [{ tick: 0, bpm: 90 }], swing: true });
    for (const pace of [1, 0.75, 0.5]) {
      const even = playMeasure(eighths, eighths.notes.map((n) => ({ tick: n.tick, ms: tickToMs(eighths.tempoMap, n.tick, PPQ) / pace })));
      const swung = playMeasure(eighths, eighths.notes.map((n) => ({ tick: n.tick, ms: heardMs(eighths, n.tick) / pace })));
      expect([swung.spread, swung.ratio]).toEqual([expect.closeTo(0, 5), expect.closeTo(pace, 5)]);
      expect(playXp(swung, 1)).toBeCloseTo(playXp(even, 1), 5);
    }
  });

  it('ft_0_10.AC9 the pass grade scales the pay, and nothing is ever below 0', () => {
    const m = playMeasure(triplets, played(triplets, 90));
    expect(playXp(m, 0.5)).toBeCloseTo(playXp(m, 1) / 2, 5);
    expect(playXp(m, -1)).toBe(0);
    expect(playXp({ points: 10, spread: null, ratio: 1 }, 1)).toBe(10 * PLAY_REWARD.perPoint);
  });

  it('ft_0_10.AC12 the gap rule\'s weight multiplies a play\'s pay, and never makes it negative', () => {
    const m = playMeasure(triplets, played(triplets, 90));
    expect(playXp({ ...m, weight: 1.5 }, 1)).toBeCloseTo(1.5 * playXp(m, 1), 5);
    expect(playXp({ ...m, weight: -1 }, 1)).toBe(0);
  });

  it('a chord counts once, and too few onsets read the written tempo and no spread', () => {
    expect(playedTempoRatio(quarters, [{ tick: 0, ms: 0 }, { tick: 0, ms: 5 }, { tick: PPQ, ms: 1000 }])).toBeNull();
    const m = playMeasure(quarters, [{ tick: 0, ms: 0 }]);
    expect(m).toEqual({ points: payPoints(quarters), spread: null, ratio: 1 });
  });
});

describe('a practice pass pays the player by its measure, through the buffer (ft_0_10.AC9, ft_1_13.AC2)', () => {
  const config = parseProgressionConfig(progressionJson);
  const NOW = new Date('1998-11-01T12:00:00.000Z');
  const fresh = () => emptyProfile('p1', 'Test', '1998-10-01T00:00:00.000Z');
  const clean = (chartId: string): PieceResult => ({
    chartId, contentVersion: 1, notes: 18, firstTryCorrect: 18, mistakes: 0, accuracy: 1, rhythmErrorMs: null,
    hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 },
  });
  const measure = playMeasure(triplets, played(triplets, 90));

  it('ft_0_10.AC9 the player gets the measured XP and the piece keeps its own rule', () => {
    const out = recordAttempt(fresh(), clean('t'), config, NOW, undefined, [], [], false, undefined, measure);
    expect(out.attempt.xp.total).toBe(Math.floor(playXp(measure, 1)));
    expect(out.after.totalXp).toBe(out.attempt.xp.total);
    expect(out.attempt.pieceXp).toBe(computePassXp(clean('t'), { completions: 0, bestStars: 0 }, config, 100).total);
  });

  it('ft_0_10.AC9 the same piece played again and again the same day pays less each time, never below 0', () => {
    let p = fresh();
    const paid: number[] = [];
    for (let i = 0; i < 6; i++) {
      const out = recordAttempt(p, clean('t'), config, NOW, undefined, [], [], false, undefined, measure);
      paid.push(out.attempt.xp.total);
      p = out.profile;
    }
    expect(paid.slice(0, 3).every((x) => x >= 8)).toBe(true);
    expect(paid[5]!).toBeLessThan(paid[0]! / 4);
    expect(deriveProgress(p, config).totalXp).toBe(paid.reduce((a, b) => a + b, 0));
  });

  it('ft_0_10.AC9 key-name hints cut the player XP as they cut the piece XP', () => {
    const hinted = { ...clean('t'), hints: { noteNames: 18, fingers: 0 } };
    const full = recordAttempt(fresh(), clean('t'), config, NOW, undefined, [], [], false, undefined, measure).attempt.xp.total;
    const cut = recordAttempt(fresh(), hinted, config, NOW, undefined, [], [], false, undefined, measure).attempt.xp.total;
    expect(cut).toBeLessThan(full);
  });
});

describe('a lesson item, a question or a test item pays once by its line, never by its notes (ft_0_10.AC10, d356)', () => {
  const beat = 60000 / READING_BPM;
  const atPace = (notes: readonly number[], msPerNote = beat) => notes.map((_, i) => i * msPerNote);
  const steps = Array.from({ length: 16 }, (_, i) => [60, 62, 64][i % 3]!);
  const leaps = [60, 67, 64, 72, 55, 65, 59, 71];

  it('ft_0_10.AC10 sixteen notes of C, D and E read evenly pay a few XP, not one a note', () => {
    const xp = lineXp({ notes: steps, ms: atPace(steps), misses: 0 });
    expect(xp).toBeGreaterThan(0);
    expect(xp).toBeLessThanOrEqual(4);
  });

  it('ft_0_10.AC10 a line of wide leaps pays several times a line of steps', () => {
    expect(lineXp({ notes: leaps, ms: atPace(leaps), misses: 0 })).toBeGreaterThan(3 * lineXp({ notes: steps, ms: atPace(steps), misses: 0 }));
  });

  it('ft_0_10.AC10 each wrong key halves the pay, as in the ear trainer', () => {
    const clean = lineXp({ notes: leaps, ms: atPace(leaps), misses: 0 });
    expect(lineXp({ notes: leaps, ms: atPace(leaps), misses: 1 })).toBeCloseTo(clean / 2, 5);
    expect(lineXp({ notes: leaps, ms: atPace(leaps), misses: 2 })).toBeCloseTo(clean / 4, 5);
  });

  it('ft_0_10.AC10 a halting read pays less than an even one; a single note pays its point', () => {
    const halting = atPace(leaps).map((ms, i) => ms + (i % 2 === 0 ? 0 : 700) + i * 200);
    expect(lineXp({ notes: leaps, ms: halting, misses: 0 })).toBeLessThan(lineXp({ notes: leaps, ms: atPace(leaps), misses: 0 }));
    expect(lineXp({ notes: [60], ms: [0], misses: 0 })).toBe(PLAY_REWARD.perPoint);
  });

  it('the reading line is quarters at the reading tempo, one a note; nothing to read pays nothing', () => {
    const chart = readingLine([60, 64]);
    expect(chart.notes.map((n) => [n.tick, n.midi])).toEqual([[0, 60], [PPQ, 64]]);
    expect(chart.tempoMap[0]!.bpm).toBe(READING_BPM);
    expect(lineXp({ notes: [], ms: [], misses: 0 })).toBe(0);
  });
});

describe('the pace of a pass with the following clock (core_01.AC14)', () => {
  it('core_01.AC14 names the pace really played, not the speed that was set', () => {
    expect(followedPercent(quarters, played(quarters, 81), 100)).toBe(90);
    expect(followedPercent(quarters, played(quarters, 99), 100)).toBe(110);
  });

  it('core_01.AC14 one long wait does not slow it, and it stays inside the band the clock runs in', () => {
    expect(followedPercent(quarters, played(quarters, 81, (i) => (i > 7 ? 5000 : 0)), 100)).toBe(90);
    expect(followedPercent(quarters, played(quarters, 45), 100)).toBe(85);
    expect(followedPercent(quarters, played(quarters, 45).slice(0, 2), 100)).toBeNull();
  });

  it('core_01.AC14 the record keeps the speed set and grades the pass by the pace played', () => {
    const config = parseProgressionConfig(progressionJson);
    const result: PieceResult = {
      chartId: 'p', contentVersion: 1, notes: 16, firstTryCorrect: 16, mistakes: 0, accuracy: 1, rhythmErrorMs: null,
      hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 },
      timing: { score: 100, perfect: 16, onTime: 0, early: 0, late: 0, missed: 0 },
    } as unknown as PieceResult;
    const attemptAt = (play: { tempoPercent: number; pacePercent?: number }) =>
      recordAttempt(emptyProfile('p', 'P', new Date(0).toISOString()), result, config, new Date(0), { mode: 'tempo', ...play }).profile.attempts[0]!;
    const followed = attemptAt({ tempoPercent: 100, pacePercent: 85 });
    expect(followed.play).toEqual({ mode: 'tempo', tempoPercent: 100, pacePercent: 85 });
    expect(followed.grade).toBe(attemptAt({ tempoPercent: 85 }).grade);
    expect(followed.grade).not.toBe(attemptAt({ tempoPercent: 100 }).grade);
  });
});
