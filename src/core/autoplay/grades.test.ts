import { describe, expect, it } from 'vitest';
import { classifyWrongNote } from '../judge/classify';
import { fullHoldMs } from '../judge/timing';
import { mulberry32 } from '../random';
import { ABILITY_GRADES, abilityGrade, gradeRange, rollPlayer, stepPlayer, TOP_GRADE, TUNABLE, TUNABLES, TUNE_STEP, tunePlayer } from './grades';
import { planMove } from './player';
import { mistakeKey } from './wrongKey';

describe('grades as ranges, the dice and tuning (ft_1_57 rule 7)', () => {
  it('ft_1_57.AC7 each grade\'s range holds its own numbers, and neighbouring grades\' ranges meet without overlapping', () => {
    for (const g of ABILITY_GRADES) {
      const range = gradeRange(g.grade);
      for (const key of TUNABLES) {
        expect(range[key][0]).toBeLessThanOrEqual(g[key]);
        expect(range[key][1]).toBeGreaterThanOrEqual(g[key]);
      }
    }
    // no two grades' ranges overlap on any number: they meet at most at one end, or share a single point
    for (let i = 1; i < ABILITY_GRADES.length; i++) {
      const lower = gradeRange(i);
      const upper = gradeRange(i + 1);
      for (const key of TUNABLES) {
        const [a, b] = [lower[key], upper[key]];
        const overlap = Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
        expect(overlap, `${key} of grades ${i} and ${i + 1}`).toBeLessThanOrEqual(1e-9);
      }
    }
  });

  it('ft_1_57.AC7 the dice draws a player inside the grade\'s ranges, and the same seed the same player', () => {
    for (const g of ABILITY_GRADES) {
      const range = gradeRange(g.grade);
      for (let seed = 1; seed <= 50; seed++) {
        if (g.grade === TOP_GRADE) {
          expect(rollPlayer(g.grade, seed)).toEqual({ ...abilityGrade(g.grade), seed });
          continue;
        }
        const player = rollPlayer(g.grade, seed);
        expect(player.grade).toBe(g.grade);
        expect(player.seed).toBe(seed);
        for (const key of TUNABLES) {
          expect(player[key]).toBeGreaterThanOrEqual(range[key][0]);
          expect(player[key]).toBeLessThanOrEqual(range[key][1]);
        }
      }
    }
    expect(rollPlayer(2, 9)).toEqual(rollPlayer(2, 9));
    expect(rollPlayer(2, 9)).not.toEqual(rollPlayer(2, 10));
  });

  it('ft_1_57.AC7 tuning sets a number by hand and keeps it inside what the model allows', () => {
    const tuned = tunePlayer(abilityGrade(2), { rightShare: 0.5, spreadMs: 9999, tempoScale: -1 });
    expect(tuned.rightShare).toBe(0.5);
    expect(tuned.spreadMs).toBe(TUNABLE.spreadMs[1]);
    expect(tuned.tempoScale).toBe(TUNABLE.tempoScale[0]);
    expect(tuned.hesitateShare).toBe(abilityGrade(2).hesitateShare);
  });
});

describe('the panel\'s minus and plus (ft_1_57 rule 7)', () => {
  it('ft_1_57.AC11 a press moves a number one whole step, a drawn number between steps to the next step that way, and never past the model\'s limits', () => {
    const preset = abilityGrade(2);
    expect(stepPlayer(preset, 'rightShare', 1).rightShare).toBe(0.86);
    expect(stepPlayer(preset, 'spreadMs', -1).spreadMs).toBe(140);
    const drawn = { ...preset, spreadMs: 143.7 };
    expect(stepPlayer(drawn, 'spreadMs', 1).spreadMs).toBe(150);
    expect(stepPlayer(drawn, 'spreadMs', -1).spreadMs).toBe(140);
    for (const key of TUNABLES) {
      let up = abilityGrade(1);
      let down = abilityGrade(5);
      for (let i = 0; i < 200; i++) {
        up = stepPlayer(up, key, 1);
        down = stepPlayer(down, key, -1);
      }
      expect(up[key], key).toBe(TUNABLE[key][1]);
      expect(down[key], key).toBe(TUNABLE[key][0]);
      expect(TUNE_STEP[key]).toBeGreaterThan(0);
    }
  });
});

describe('more ways to go wrong (ft_1_57 rule 8)', () => {
  it('a misread note is the white key a step or a third away on the staff, never an awaited key, and the judge calls it wrong', () => {
    expect(mistakeKey('misread-step', [64])).toBe(65); // E read as F
    expect(mistakeKey('misread-skip', [64])).toBe(67); // E read as G
    expect(mistakeKey('misread-step', [61])).toBe(62); // C sharp: from C, the next letter
    expect(mistakeKey('misread-step', [64, 65])).toBe(62);
    for (const midi of [60, 64, 71, 66]) for (const kind of ['misread-step', 'misread-skip'] as const) {
      const key = mistakeKey(kind, [midi])!;
      expect(key).not.toBe(midi);
      expect(classifyWrongNote(key, [midi]).reason).toBeDefined();
    }
  });

  it('two keys at once: a slipping player presses the neighbour with the right key, the neighbour first', () => {
    const slipper = tunePlayer(abilityGrade(5), { slipShare: 0.3, rightShare: 1 });
    const random = mulberry32(2);
    const moves = Array.from({ length: 400 }, () => planMove({ keys: [60], gapMs: 500 }, slipper, random));
    const slipped = moves.filter((m) => m.wrongKeys === 1);
    expect(Math.abs(slipped.length / 400 - 0.3)).toBeLessThan(0.06);
    for (const m of slipped) {
      const ons = m.keys.filter((k) => k.kind === 'on');
      expect(ons[1]!.midi).toBe(60);
      expect([1, 2]).toContain(Math.abs(ons[0]!.midi - 60));
      expect(classifyWrongNote(ons[0]!.midi, [60]).reason).toBe('neighbour-key');
      expect(ons[1]!.atMs - ons[0]!.atMs).toBeLessThan(20);
    }
  });

  it('a key let go early is held a third of its time', () => {
    const early = { ...abilityGrade(5), earlyReleaseShare: 1 };
    const move = planMove({ keys: [60], gapMs: 900 }, early, mulberry32(1));
    const [on, off] = move.keys;
    expect(off!.atMs - on!.atMs).toBeCloseTo((900 - 40) / 3);
  });

  it('a right key is held its written length, so the Tempo judge counts the hold full (found by the laps sweep)', () => {
    const clean = abilityGrade(5);
    for (const holdMs of [150, 500, 909, 2000]) {
      const move = planMove({ keys: [60], gapMs: 300, holdMs, dueAtMs: 1000 }, clean, mulberry32(1), { nowMs: 0 });
      const [on, off] = move.keys;
      expect(off!.atMs - on!.atMs).toBeGreaterThanOrEqual(fullHoldMs(holdMs));
    }
  });
});
