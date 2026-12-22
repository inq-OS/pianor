import { describe, expect, it } from 'vitest';
import type { DayString } from '../../src/core/contracts';
import type { PracticeLog } from '../../src/core/progression/practiceLog';
import { spearman } from './fitting';
import { plantedPlays, roughScore } from './plantedPlays';
import { answersOf, checkPlayed, joinedReport, joinPlayed, playedReport } from './playedDifficulty';

const dayOf = (iso: string): DayString => iso.slice(0, 10);
const BARS = 40;
const check = (options: { students: number; days: number; seed: string; dayNoise?: number }) => {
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

  const joinedOf = (days: number, seed: string, noise = 0.75, dayNoise = 0.5) => {
    const { planted, answers, check: alone } = check({ students: 1, days, seed, dayNoise });
    const scores = new Map(roughScore(planted.hard, seed, noise).map((score, bar) => [`planted#${bar}`, score]));
    const joined = joinPlayed(answers, scores);
    const found = (of: (bar: string) => number) => spearman(planted.hard, planted.hard.map((_, bar) => of(`planted#${bar}`)));
    return { scores, joined, score: found((b) => scores.get(b)!), plays: found((b) => alone.played.bars.get(b)?.hard ?? 0), both: found((b) => joined.bars.get(b)!.place) };
  };
  const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

  it('core_08.AC38 a week of plays joined with a rough score finds the planted difficulty better than either alone', () => {
    const runs = SEEDS.map((seed) => joinedOf(7, seed));
    expect(mean(runs.map((r) => r.both))).toBeGreaterThan(mean(runs.map((r) => r.score)) + 0.03);
    expect(mean(runs.map((r) => r.both))).toBeGreaterThan(mean(runs.map((r) => r.plays)) + 0.03);
  });

  it('core_08.AC38 after four weeks even a poor score costs the plays nothing', () => {
    const runs = SEEDS.map((seed) => joinedOf(28, seed, 1.5));
    expect(mean(runs.map((r) => r.both))).toBeGreaterThan(mean(runs.map((r) => r.plays)) - 0.02);
  });

  it('core_08.AC38 a poor score does not hold back a week of plays', () => {
    const runs = SEEDS.map((seed) => joinedOf(7, seed, 1.5));
    expect(mean(runs.map((r) => r.both))).toBeGreaterThan(mean(runs.map((r) => r.plays)));
  });

  it('core_08.AC38 a score that hardly agrees with the plays does not push their step to nothing', () => {
    const run = joinedOf(7, 'yc', 1.5);
    expect(run.both).toBeGreaterThan(run.plays - 0.1);
  });

  it('core_08.AC38 plays that swing from day to day are trusted less and do not spoil the score', () => {
    const runs = SEEDS.map((seed) => joinedOf(7, seed, 0.75, 2.5));
    expect(mean(runs.map((r) => r.both))).toBeGreaterThan(mean(runs.map((r) => r.score)) - 0.06);
  });

  it('core_08.AC38 one half of the days is told by the other half alone, never by itself', () => {
    const told = SEEDS.map((seed) => joinedOf(7, seed).joined.foretells!);
    expect(mean(told.map((t) => t.joined))).toBeGreaterThan(mean(told.map((t) => t.score)));
    // the half being told agrees with the joined places at about 0.7 when it is let in
    expect(mean(told.map((t) => t.joined))).toBeLessThan(0.6);
  });

  it('core_08.AC38 a bar never played keeps its score’s order, with a wider error', () => {
    const { planted, answers } = check({ students: 1, days: 14, seed: 'a' });
    const scores = new Map(roughScore(planted.hard, 'a').map((score, bar) => [`planted#${bar}`, score]));
    const [low, high] = [Math.min(...scores.values()), Math.max(...scores.values())];
    const { bars } = joinPlayed(answers, new Map([...scores, ['new#easy', low], ['new#hard', high]]));
    expect(bars.get('new#easy')!.place).toBeLessThan(-0.5);
    expect(bars.get('new#hard')!.place).toBeGreaterThan(0.5);
    expect(bars.get('new#easy')!.error).toBeGreaterThan(bars.get('planted#0')!.error);
  });

  it('core_08.AC38 before a second day the report says nothing can be told, and with too few plays it names no bar', () => {
    const first = joinedOf(1, 'a');
    expect(first.joined.foretells).toBeNull();
    expect(joinedReport(first.joined, first.scores, false)).toEqual([expect.stringContaining('nothing can be told')]);
    const long = joinedOf(28, 'a');
    expect(joinedReport(long.joined, long.scores, false).join('\n')).not.toContain('planted#');
    expect(joinedReport(long.joined, long.scores, true).join('\n')).toContain('planted#');
  });
});
