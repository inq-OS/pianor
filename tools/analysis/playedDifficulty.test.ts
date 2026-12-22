import { describe, expect, it } from 'vitest';
import type { DayString } from '../../src/core/contracts';
import type { PracticeLog } from '../../src/core/progression/practiceLog';
import { spearman } from './fitting';
import { plantedPlays } from './plantedPlays';
import { answersOf, checkPlayed, playedReport } from './playedDifficulty';

const dayOf = (iso: string): DayString => iso.slice(0, 10);
const BARS = 40;
const check = (options: { students: number; days: number; seed: string }) => {
  const planted = plantedPlays({ bars: BARS, ...options });
  const answers = planted.logs.flatMap((log, i) => answersOf(`${i}`, log, dayOf, 'auto').answers);
  return { planted, answers, check: checkPlayed(answers, (bar) => { const at = Number(bar.split('#')[1]); return { planted: planted.hard[at]!, place: at }; }) };
};
const reportOf = (c: ReturnType<typeof check>, whose: 'auto' | 'student', measure = 'planted') => playedReport(c.check, { whose, players: 1, answers: c.answers.length, noSpeed: 0, measure });

describe('difficulty measured from play (core_08 rule 23, synthetic students)', () => {
  it('core_08.AC33 finds the planted difficulty from one student over four weeks, better than the plain share of right keys, which slow playing hides', () => {
    for (const seed of ['a', 'b', 'c']) {
      const c = check({ students: 1, days: 28, seed });
      const shares = c.planted.hard.map((_, bar) => {
        const of = c.answers.filter((a) => a.bar === `planted#${bar}`);
        return -of.reduce((n, a) => n + a.right, 0) / of.reduce((n, a) => n + a.notes, 0);
      });
      expect(c.check.agrees['planted']).toBeGreaterThan(0.85);
      expect(c.check.agrees['planted']).toBeGreaterThan(spearman(c.planted.hard, shares));
      expect(c.check.enough).toBe(true);
      expect(c.check.played.speed).toBeLessThan(0);
      expect(Math.abs(c.check.agrees['place']!)).toBeLessThan(0.5); // a measure that says nothing is not praised
    }
  });

  it('core_08.AC33 a few days by one student are too little to judge a score, and the report says so and names no bar', () => {
    const c = check({ students: 1, days: 2, seed: 'a' });
    expect(c.check.enough).toBe(false);
    const text = reportOf(c, 'auto').join('\n');
    expect(text).toContain('Too little to judge the score');
    expect(text).not.toContain('planted#');
  });

  it('core_08.AC33 one day by a few students is too little too, and halves that disagree give a number from -1 to 1', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) expect(check({ students: 3, days: 1, seed }).check.enough).toBe(false);
    for (let seed = 0; seed < 12; seed++) {
      const planted = plantedPlays({ bars: 2, students: 1, days: 3, seed: `${seed}` });
      const { alike } = checkPlayed(answersOf('x', planted.logs[0]!, dayOf, 'auto').answers, () => ({ any: 1 }), { minPlays: 3, minBars: 2, minAlike: 0.5 });
      expect(Math.abs(alike)).toBeLessThanOrEqual(1);
    }
  });

  it('core_08.AC33 a simulated report says so in its first line, a real one never does, and the farthest bars are named', () => {
    const c = check({ students: 3, days: 14, seed: 'a' });
    expect(reportOf(c, 'auto')[0]).toMatch(/^SIMULATED/);
    expect(reportOf(c, 'student').join('\n')).not.toMatch(/simulated/i);
    expect(reportOf(c, 'auto', 'place').filter((l) => l.startsWith('  planted#'))).toHaveLength(10);
  });

  it('core_08.AC33 simulated and real plays in one log are never read together', () => {
    const [log] = plantedPlays({ bars: 2, students: 1, days: 2, seed: 'a' }).logs;
    const mixed: PracticeLog = { bars: [...log!.bars, { ...log!.bars[0]!, at: '2000-02-01T10:00:00.000Z', auto: undefined }].map((p) => { const { auto, ...rest } = p; return auto ? { ...rest, auto } : rest; }) };
    expect(answersOf('x', mixed, dayOf, 'auto').answers).toHaveLength(4);
    expect(answersOf('x', mixed, dayOf, 'student').answers).toHaveLength(1);
  });

  it('core_08.AC33 each hand alone is a bar of its own, earlier days are counted, and a first play kept without its speed is left out and counted', () => {
    const cold = { pieceId: 'p', bar: 0, notes: 4, firstTry: 3 };
    const log: PracticeLog = {
      bars: [],
      coldBars: [
        { ...cold, at: '2000-01-01T10:00:00.000Z' },
        { ...cold, at: '2000-01-02T10:00:00.000Z', mode: 'wait', tempoPercent: 50 },
        { ...cold, at: '2000-01-03T10:00:00.000Z', mode: 'tempo', tempoPercent: 100, hand: 'LH' },
      ],
    };
    expect(answersOf('x', log, dayOf, 'student')).toEqual({
      noSpeed: 1,
      answers: [
        { player: 'x', bar: 'p#0', day: '2000-01-02', notes: 4, right: 3, speed: -1, timed: 0, seen: Math.log(2) },
        { player: 'x', bar: 'p#0 LH', day: '2000-01-03', notes: 4, right: 3, speed: 0, timed: 1, seen: 0 },
      ],
    });
  });
});
