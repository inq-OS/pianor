import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { PPQ } from '../chart/time';
import { difficultyOf } from '../piece/difficulty';
import progressionJson from '../../../content/curriculum/progression.json';
import type { PieceResult } from '../judge/types';
import { parseProgressionConfig } from './config';
import { deriveProgress, emptyProfile, recordAttempt } from './profile';
import { computePassXp } from './xp';
import { PLAY_REWARD, playMeasure, playXp, playedTempoRatio, type PlayedOnset } from './playXp';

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
    expect(xp).toBeGreaterThan(4 * playXp(playMeasure(quarters, played(quarters, 90)), 1));
  });

  it('ft_0_10.AC9 a fast written piece crawled through pays as a slow one', () => {
    const atTempo = playMeasure(sixteenths, played(sixteenths, 90));
    const crawled = playMeasure(sixteenths, played(sixteenths, 22.5));
    expect(crawled.ratio).toBeCloseTo(0.25, 2);
    expect(crawled.points).toBeLessThan(atTempo.points / 2);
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
    expect(fast.points).toBe(difficultyOf(triplets).points);
  });

  it('ft_0_10.AC9 the pass grade scales the pay, and nothing is ever below 0', () => {
    const m = playMeasure(triplets, played(triplets, 90));
    expect(playXp(m, 0.5)).toBeCloseTo(playXp(m, 1) / 2, 5);
    expect(playXp(m, -1)).toBe(0);
    expect(playXp({ points: 10, spread: null, ratio: 1 }, 1)).toBe(10 * PLAY_REWARD.perPoint);
  });

  it('a chord counts once, and too few onsets read the written tempo and no spread', () => {
    expect(playedTempoRatio(quarters, [{ tick: 0, ms: 0 }, { tick: 0, ms: 5 }, { tick: PPQ, ms: 1000 }])).toBeNull();
    const m = playMeasure(quarters, [{ tick: 0, ms: 0 }]);
    expect(m).toEqual({ points: difficultyOf(quarters).points, spread: null, ratio: 1 });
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
