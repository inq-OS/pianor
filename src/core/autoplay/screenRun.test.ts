import { describe, expect, it } from 'vitest';
import stepsJson from '../../../content/trainer/steps.json';
import { loadTrainerSteps, rangeOf } from '../trainer/steps';
import { abilityGrade } from './grades';
import { noteTrainerScreen, playScreen, sweepNoteTrainer } from './screenRun';

const ranges = loadTrainerSteps(stepsJson).steps.map((s, i) => ({ id: String(i + 1), range: rangeOf(s) }));

describe('the auto-player on a screen that waits for keys, headless (ft_1_57 rule 9)', () => {
  it('ft_1_57.AC8 grade 5 finds every note of a note trainer round with no life lost; grade 1 loses lives', () => {
    const clean = noteTrainerScreen(ranges[0]!.range, 'a', 20);
    expect(playScreen(clean, abilityGrade(5), { seed: 1 })).toMatchObject({ steps: 20, stalled: false });
    expect(clean.round()).toMatchObject({ found: 20, lives: 3 });
    const weak = noteTrainerScreen(ranges.at(-1)!.range, 'a', 200);
    playScreen(weak, abilityGrade(1), { seed: 1 });
    expect(weak.round().over).toBe(true);
  });

  it('ft_1_57.AC8 sweeps the note trainer over every step: no findings, and accuracy and notes found rise with the grade', () => {
    const report = sweepNoteTrainer(ranges, { runs: 3, seed: 2 });
    expect(report.findings).toEqual([]);
    expect(report.runs).toBe(ranges.length * 5 * 3);
    for (let i = 1; i < report.rows.length; i++) {
      expect(report.rows[i]!.accuracy).toBeGreaterThan(report.rows[i - 1]!.accuracy);
      expect(report.rows[i]!.found).toBeGreaterThanOrEqual(report.rows[i - 1]!.found);
    }
  });

  it('ft_1_57.AC8 a screen that never takes the note it awaits ends the run as a stall, not a hang', () => {
    const deaf = { awaited: () => ({ keys: [60], id: 'x' }), hear: () => undefined };
    expect(playScreen(deaf, abilityGrade(5), { seed: 1 }).stalled).toBe(true);
  });
});
