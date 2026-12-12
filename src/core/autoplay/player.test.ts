import { describe, expect, it } from 'vitest';
import { classifyWrongNote } from '../judge/classify';
import { mulberry32 } from '../random';
import { ABILITY_GRADES, abilityGrade } from './grades';
import { atSpeed, cleanShare, DEFAULT_GAP_MS, planMove, type AutoMove } from './player';
import { wrongKey } from './wrongKey';

const moves = (grade: number, n: number, keys: number[] = [60], gapMs = 500): AutoMove[] => {
  const random = mulberry32(7);
  return Array.from({ length: n }, () => planMove({ keys, gapMs }, abilityGrade(grade), random));
};
const ons = (move: AutoMove) => move.keys.filter((k) => k.kind === 'on');

describe('the auto-player (ft_1_57)', () => {
  it('ft_1_57.AC1 grade 5 plays every step right, on its written time, with nothing else pressed', () => {
    for (const move of moves(5, 200)) { // 2 steps a second: inside grade 5's pace
      expect(move.wrongKeys).toBe(0);
      expect(ons(move).map((k) => k.midi)).toEqual([60]);
      expect(ons(move)[0]!.atMs).toBe(500);
    }
  });

  it('ft_1_57.AC1 each grade is about as accurate as it says, and lower grades are less accurate', () => {
    const shares = ABILITY_GRADES.map((g) => moves(g.grade, 2000).filter((m) => m.wrongKeys === 0).length / 2000);
    ABILITY_GRADES.forEach((g, i) => expect(Math.abs(shares[i]! - cleanShare(g))).toBeLessThan(0.03));
    for (let i = 1; i < shares.length; i++) expect(shares[i]!).toBeGreaterThanOrEqual(shares[i - 1]!);
  });

  it('ft_1_57.AC1 a wrong key is really wrong, on the keyboard, and the right keys always follow it', () => {
    for (const keys of [[60], [36], [96], [60, 64, 67]]) {
      for (const move of moves(1, 300, keys)) {
        const pressed = ons(move).map((k) => k.midi);
        const wrong = pressed.slice(0, move.wrongKeys);
        for (const midi of wrong) {
          expect(keys).not.toContain(midi);
          expect(midi).toBeGreaterThanOrEqual(36);
          expect(midi).toBeLessThanOrEqual(96);
          expect(classifyWrongNote(midi, keys).reason).toBeDefined();
        }
        expect(pressed.slice(move.wrongKeys).sort()).toEqual([...keys].sort());
      }
    }
  });

  it('ft_1_57.AC1 steadiness and skill: a lower grade is slower and spreads its timing wider', () => {
    const stats = (grade: number) => {
      const times = moves(grade, 1000).map((m) => ons(m)[0]!.atMs);
      const mean = times.reduce((s, t) => s + t, 0) / times.length;
      const spread = Math.sqrt(times.reduce((s, t) => s + (t - mean) ** 2, 0) / times.length);
      return { mean, spread };
    };
    const all = [1, 2, 3, 4, 5].map(stats);
    for (let i = 1; i < all.length; i++) {
      expect(all[i]!.mean).toBeLessThanOrEqual(all[i - 1]!.mean);
      expect(all[i]!.spread).toBeLessThanOrEqual(all[i - 1]!.spread);
    }
  });

  it('ft_1_57.AC1 in Wait mode a player slows to a pace they keep up with, so a fast piece costs them no accuracy', () => {
    const slow = moves(1, 1000, [60], 100);
    expect(ons(slow[0]!)[0]!.atMs).toBeGreaterThan(400);
    const share = slow.filter((m) => m.wrongKeys === 0).length / 1000;
    expect(Math.abs(share - cleanShare(abilityGrade(1)))).toBeLessThan(0.04);
  });

  it('ft_1_57.AC1 a chord before a fast run is rolled within a quarter of the gap to the next step; in slow music at the full spread', () => {
    const chord = { keys: [50, 54, 57, 60, 74], keyHands: ['LH', 'LH', 'LH', 'LH', 'RH'], dueAtMs: 1000 };
    const spanOf = (extra: { gapMs?: number; nextGapMs?: number }) => {
      const at = ons(planMove({ ...chord, ...extra }, abilityGrade(5), mulberry32(1), { nowMs: 900 })).map((k) => k.atMs);
      return Math.max(...at) - Math.min(...at);
    };
    expect(spanOf({ nextGapMs: 62.5 })).toBeLessThanOrEqual(62.5 / 4 + 1e-9);
    expect(spanOf({ gapMs: 62.5, nextGapMs: 1000 })).toBeLessThanOrEqual(62.5 / 4 + 1e-9);
    expect(spanOf({ gapMs: 1000, nextGapMs: 1000 })).toBe(3 * abilityGrade(5).chordSpreadMs);
  });

  it('ft_1_57.AC1 on a clock a player aims at the due time, and pushed past their speed goes wrong more and spreads wider', () => {
    const move = planMove({ keys: [60], dueAtMs: 1300, gapMs: 400 }, abilityGrade(5), mulberry32(1), { nowMs: 1000 });
    expect(ons(move)[0]!.atMs).toBe(300);
    const g1 = abilityGrade(1);
    expect(atSpeed(g1, 1000)).toEqual({ rightShare: g1.rightShare, spreadMs: g1.spreadMs });
    const fast = atSpeed(g1, 1000 / (2 * g1.comfortStepsPerSecond));
    expect(fast.rightShare).toBeCloseTo(1 - Math.min(0.9, (1 - g1.rightShare) * 4));
    expect(fast.spreadMs).toBeCloseTo(g1.spreadMs * 2);
    // the clean player too slips once pushed past their speed
    expect(atSpeed(abilityGrade(5), 1000 / 40).rightShare).toBeLessThan(1);
  });

  it('is the same move for the same random source, and nothing for no awaited key', () => {
    expect(moves(2, 50)).toEqual(moves(2, 50));
    expect(planMove({ keys: [] }, abilityGrade(1), mulberry32(1)).keys).toEqual([]);
  });

  it('takes a default time where the screen gives none, and every key goes up after it goes down', () => {
    const move = planMove({ keys: [60, 64] }, abilityGrade(5), mulberry32(1));
    expect(ons(move)[0]!.atMs).toBe(DEFAULT_GAP_MS);
    for (const on of ons(move)) expect(move.keys.find((k) => k.kind === 'off' && k.midi === on.midi)!.atMs).toBeGreaterThan(on.atMs);
  });

  it('finds no wrong key of a kind that has none near the note on the keyboard', () => {
    expect(wrongKey('wrong-octave', [60])).toBe(72);
    expect(wrongKey('neighbour-key', [96], 0, { low: 96, high: 96 })).toBeNull();
    expect(() => abilityGrade(6)).toThrow();
  });
});
