import { describe, expect, it } from 'vitest';
import stepsJson from '../../../content/trainer/steps.json';
import { loadTrainerSteps, rangeOf } from '../trainer/steps';
import { abilityGrade } from './grades';
import chordsJson from '../../../content/trainer/chords.json';
import { loadChordContent } from '../trainer/chordTrainer';
import earLevelsJson from '../../../content/trainer/ear-levels.json';
import { loadEarLevels } from '../trainer/earLevels';
import { chordTrainerScreen, earTrainerCases, earTrainerScreen, noteTrainerScreen, playScreen, shapeTrainerCases, shapeTrainerScreen, sweepTrainers } from './screenRun';

const ranges = loadTrainerSteps(stepsJson).steps.map((s, i) => ({ id: String(i + 1), range: rangeOf(s) }));
const noteCases = ranges.map(({ id, range }) => ({ id: `notes ${id}`, open: (seed: string) => noteTrainerScreen(range, seed, 20) }));
const chords = loadChordContent(chordsJson);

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
    const report = sweepTrainers(noteCases, { runs: 3, seed: 2 });
    expect(report.findings).toEqual([]);
    expect(report.runs).toBe(ranges.length * 5 * 3);
    for (let i = 1; i < report.rows.length; i++) {
      expect(report.rows[i]!.accuracy).toBeGreaterThan(report.rows[i - 1]!.accuracy);
      expect(report.rows[i]!.found).toBeGreaterThanOrEqual(report.rows[i - 1]!.found);
    }
  });

  it('ft_1_57.AC8 sweeps the chord trainer over every step: no findings, and accuracy rises with the grade', () => {
    const cases = chords.steps.map((_, i) => ({ id: `chords ${i + 1}`, open: (seed: string) => chordTrainerScreen(chords, i, seed, 10) }));
    const report = sweepTrainers(cases, { runs: 2, seed: 2 });
    expect(report.findings).toEqual([]);
    for (let i = 1; i < report.rows.length; i++) expect(report.rows[i]!.accuracy).toBeGreaterThan(report.rows[i - 1]!.accuracy);
    expect(report.rows.at(-1)!.found).toBe(10);
  }, 60_000);

  it('ft_1_57.AC8 grade 5 plays a whole scale with no life lost and is paid; the ear trainer asks every question', () => {
    const scale = shapeTrainerScreen({ fifths: -3, mode: 'minor', shape: 'scale', hand: 'LH' });
    expect(playScreen(scale, abilityGrade(5), { seed: 1 }).stalled).toBe(false);
    expect(scale.tally()).toMatchObject({ lost: 0 });
    expect(scale.tally().found).toBeGreaterThan(7);
    expect(scale.tally().xp).toBeGreaterThan(0);
    const rows = loadEarLevels(earLevelsJson).levels;
    const ear = earTrainerScreen(rows.at(-1)!, 'a', 12);
    expect(playScreen(ear, abilityGrade(5), { seed: 1 }).stalled).toBe(false);
    expect(ear.tally()).toMatchObject({ lost: 0 });
    expect(ear.tally().found).toBeGreaterThanOrEqual(12);
  });

  it('ft_1_57.AC8 sweeps the scales and chords and the ear trainer: no findings, and accuracy rises with the grade', () => {
    for (const cases of [shapeTrainerCases(), earTrainerCases(loadEarLevels(earLevelsJson).levels, 10)]) {
      const report = sweepTrainers(cases, { runs: 2, seed: 3 });
      expect(report.findings).toEqual([]);
      const accuracy = report.rows.map((r) => r.accuracy);
      expect(accuracy).toEqual([...accuracy].sort((a, b) => a - b));
    }
  });

  it('ft_1_57.AC8 a screen that never takes the note it awaits ends the run as a stall, not a hang', () => {
    const deaf = { awaited: () => ({ keys: [60], id: 'x' }), hear: () => undefined };
    expect(playScreen(deaf, abilityGrade(5), { seed: 1 }).stalled).toBe(true);
  });
});
