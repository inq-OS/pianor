// Covers ft_1_78.AC8.
import { describe, expect, it } from 'vitest';
import numbersJson from '../../../content/dev/learners.json';
import { askOf, RHYTHM_BARS, VALUES } from '../../../tests/helpers/rhythm';
import { Random } from '../random';
import { askBar, askedLevels, metersAt, placesFor, RHYTHM_STEPS, roundBars, RhythmRound } from '../rhythm';
import { abilityGrade } from './grades';
import { loadLearnerNumbers } from './learner';
import { rhythmTrainerScreen, rhythmWays } from './rhythmTaps';
import { trialRhythm } from './rhythmTrial';
import { playScreen, rhythmTrainerCases, sweepTrainers } from './screenRun';

const LEVELS = askedLevels(RHYTHM_BARS);
const PLACE = placesFor('RH', () => true)[0]!;

const numbers = loadLearnerNumbers(numbersJson);

describe('simulated players of the rhythm trainer (ft_1_78 slice 3)', () => {
  it('ft_1_78.AC8 every bar the trainer asks counts however it is likely tapped right, and never with a likely mistake', () => {
    const questions = RHYTHM_BARS.filter((bar) => bar.level <= LEVELS.at(-1)!).map((bar, i) => askBar(RHYTHM_STEPS[i % 3]!, bar, 'RH', 60, PLACE, new Random(bar.id)));
    expect(rhythmWays(questions, [60, 120], 1).map((f) => `${f.piece} ${f.detail}`)).toEqual([]);
  });

  it('ft_1_78.AC10 so does every rhythm of two and four bars, in each meter', () => {
    const questions = LEVELS.flatMap((level) => metersAt(RHYTHM_BARS, level).flatMap((meter) => ([2, 4] as const).flatMap((bars) => roundBars(RHYTHM_BARS, askOf(level, { meter, bars })))));
    expect(rhythmWays(questions, [60, 120], 1).map((f) => `${f.piece} ${f.detail}`)).toEqual([]);
  });

  it('ft_1_78.AC8 the auto-player plays the rounds of every level to their end, by each hand button and tempo: no findings, and a better grade is more often right', () => {
    const cases = rhythmTrainerCases(RHYTHM_BARS);
    const report = sweepTrainers(cases, { runs: 1, seed: 1 });
    expect(report.findings).toEqual([]);
    expect([cases.length, report.runs]).toEqual([LEVELS.length * 4, LEVELS.length * 4 * 5]);
  }, 90_000);

  it('ft_1_78.AC8 the clean grade needs six bars and is paid in full; a player who taps nothing right still ends the round', () => {
    const clean = rhythmTrainerScreen(RHYTHM_BARS, askOf(4)), weak = rhythmTrainerScreen(RHYTHM_BARS, askOf(LEVELS.at(-1)!, { bpm: 120 }));
    expect(playScreen(clean, abilityGrade(5), { seed: 1 }).stalled).toBe(false);
    expect(clean.round).toBeInstanceOf(RhythmRound);
    expect([clean.round.clean, clean.tally().lost, clean.tally().xp]).toEqual([true, 0, 2]);
    expect(playScreen(weak, abilityGrade(1), { seed: 1 }).stalled).toBe(false);
    expect(weak.round.over).toBe(true);
  });

  it('ft_1_78.AC8 the level asked rises with learners who learn and forget, neither far above what they know nor far below', () => {
    // 24 learners read these shares within ten points either way; of 384 (seeds 1 to 384) they are 0.14, 0.18 and 0.04, and the 24 taken here read closest to them
    const trial = trialRhythm(RHYTHM_BARS, VALUES, { numbers, learners: 24, seed: 1, days: 40, rounds: 3 });
    expect([trial.rises, trial.tooHigh, trial.heldBack]).toEqual(['yes', 'no', 'no']);
    for (const row of Object.values(trial.rows)) {
      expect(row.rightLast).toBeGreaterThan(0.8);
      // two levels or more off the first value not known: too low was a third of the days while old values were tested anew each round
      expect(row.farUnder).toBeLessThan(0.25);
      expect(row.farOver).toBeLessThan(0.2);
    }
  }, 90_000);
});
