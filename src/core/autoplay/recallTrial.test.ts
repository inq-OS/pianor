// Covers core_15 rule 4: what a piece played every day does to the cards of its topics, on simulated learners.
import { describe, expect, it } from 'vitest';
import learnersJson from '../../../content/dev/learners.json';
import recallJson from '../../../content/curriculum/recall.json';
import type { RecallCard } from '../recall/cards';
import { recallCredit } from '../recall/credit';
import { newSchedule } from '../recall/fsrs';
import { loadRecallConfig } from '../recall/recall';
import { LEARNER_THEORIES, loadLearnerNumbers } from './learner';
import { trialRecall, type RecallTrialOptions } from './recallTrial';

const config = loadRecallConfig(recallJson);
const card = (id: string, topic: string, semitones: number): RecallCard => ({ id, topic, ask: { kind: 'name', generator: 'step', args: { semitones, direction: 'up' } }, fsrs: newSchedule('2000-01-01T00:00:00.000Z') });
const cards = [card('half', 'D1', 1), card('whole', 'D2', 2)];
const options: RecallTrialOptions = { numbers: loadLearnerNumbers(learnersJson), learners: 12, seed: 1, days: 60, pace: 7, visit: 3, config, credit: recallCredit([], config)!, apart: false };

describe('what lessons leave behind, on simulated learners (core_15)', () => {
  it('cards asked keep more of the lessons than none, by every theory, and the same seed gives the same crowd', () => {
    const asked = trialRecall(cards, options), never = trialRecall(cards, { ...options, visit: 0 });
    for (const theory of LEARNER_THEORIES) {
      expect(asked[theory].right, theory).toBeGreaterThan(never[theory].right);
      expect(never[theory].cards).toBe(0);
    }
    expect(trialRecall(cards, options)).toEqual(asked);
  });

  it('core_15.AC3 a piece played every day silences the cards of its topics when every play is a review, and not when only the plays that read are', () => {
    const piece = (credits: 'all' | 'read') => trialRecall(cards, { ...options, piece: { topics: ['D1', 'D2'], credits } });
    const all = piece('all'), read = piece('read');
    for (const theory of LEARNER_THEORIES) {
      expect(all[theory].cardsLate, theory).toBe(0);
      expect(read[theory].cardsLate, theory).toBeGreaterThan(0);
      expect(read[theory].right, theory).toBeGreaterThan(all[theory].right);
    }
  });
});
