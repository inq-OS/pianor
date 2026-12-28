import { describe, expect, it } from 'vitest';
import evaluationJson from '../../../content/curriculum/evaluation.json';
import knowledgeJson from '../../../content/curriculum/knowledge.json';
import skillsJson from '../../../content/curriculum/skills.json';
import numbersJson from '../../../content/dev/learners.json';
import { parseEvaluationRules } from '../curriculum/evaluate';
import { loadLadderRules } from '../knowledge/ladder';
import { trialPractised, trialRetained } from './knownTrial';
import { LEARNER_THEORIES, loadLearnerNumbers } from './learner';

const options = { numbers: loadLearnerNumbers(numbersJson), learners: 40, seed: 900 };
const evaluation = parseEvaluationRules(evaluationJson), ladder = loadLadderRules(knowledgeJson);

// The shipped numbers on a small crowd, under every theory of memory; the measured tables are the tool's (known-trial-cli).
describe('what the game says a student knows, against the truth (ft_1_71.AC13)', () => {
  it('core_12.AC4 a piece called retained is known on the next day, and a stricter rule misses more pieces that are', () => {
    const now = trialRetained(85, evaluation, options), strict = trialRetained(85, { ...evaluation, retain: { atLeast: 3, belowAtMost: 2, byAtMost: 15 } }, options);
    for (const theory of LEARNER_THEORIES) {
      expect(now[theory].called).toBeGreaterThan(20);
      expect(now[theory].wrong).toBeLessThan(0.15);
      expect(now[theory].missed).toBeLessThan(strict[theory].missed);
      expect(now[theory].late).toBeLessThanOrEqual(strict[theory].late);
    }
  });

  it('core_14.AC4 core_14.AC5 a topic called practised is known on the next day, and an axis follows what the student knows now', () => {
    const now = trialPractised(80, ladder, skillsJson.recent, options), whole = trialPractised(80, ladder, { items: 1_000_000, records: 1 }, options);
    for (const theory of LEARNER_THEORIES) {
      expect(now[theory].wrong).toBeLessThan(0.15);
      expect(now[theory].axisOff).toBeLessThan(4);
      expect(now[theory].axisOff).toBeLessThan(whole[theory].axisOff);
    }
  });

  it('the same seed gives the same crowd', () => {
    const few = { ...options, learners: 5 };
    expect(trialRetained(85, evaluation, few)).toEqual(trialRetained(85, evaluation, few));
  });
});
