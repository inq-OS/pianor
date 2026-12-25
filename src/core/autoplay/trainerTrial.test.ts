// Covers ft_0_17.AC15: choosing by need teaches simulated learners more, whatever memory is (ft_1_71).
import { describe, expect, it } from 'vitest';
import { shippedLadders } from '../../../tests/helpers/ladders';
import learnersJson from '../../../content/dev/learners.json';
import { LEARNER_THEORIES, loadLearnerNumbers } from './learner';
import { trialNoteTrainer } from './trainerTrial';

describe('ft_0_17.AC15 the note trainer under simulated learners', () => {
  it('by need more notes come right after four weeks than chosen evenly, in every theory of memory, with no round shorter than ten notes', () => {
    const trial = trialNoteTrainer(shippedLadders('reading'), { numbers: loadLearnerNumbers(learnersJson), learners: 8, days: 28, answers: 40, away: 21, seed: 1 });
    expect(trial.helps).toBe('yes');
    for (const theory of LEARNER_THEORIES) {
      expect(trial.byNeed[theory].known, theory).toBeGreaterThan(1.15 * trial.evenly[theory].known);
      expect(trial.byNeed[theory].round, theory).toBeGreaterThan(10);
    }
  }, 90_000);
});
