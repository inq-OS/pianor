import { describe, expect, it } from 'vitest';
import numbersJson from '../../../content/dev/learners.json';
import { shippedLadders } from '../../../tests/helpers/ladders';
import type { Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { loadLearnerNumbers } from './learner';
import type { PhraseSource } from './served';
import { neverAskedItems, trialDrill, trialLevels, verdict } from './trial';

const numbers = loadLearnerNumbers(numbersJson);
const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const phrase = (abc: string): Chart => compilePiece({ abc: `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n${abc}|]\n`, meta }).chart!;
const trunk = shippedLadders('reading-c4')[0]!;
const short = { ...trunk, levels: trunk.levels.slice(0, 3) };
const ladders = shippedLadders('reading', 'values');

/** The trunk's first three levels: C4 D4; E4; F4. */
const PHRASES: Readonly<Record<number, readonly Chart[]>> = {
  1: ['C D C D|D C D C|C C D D|C4', 'D D C C|C D D C|D C C D|C4'].map(phrase),
  2: ['C D E D|E E D C|C E D E|C4', 'E D C D|E C E D|D E E C|C4'].map(phrase),
  3: ['C D E F|F E D C|F D E F|C4', 'F F E D|C F E F|D F E D|C4'].map(phrase),
};
const from = (levels: Readonly<Record<number, readonly Chart[]>>): PhraseSource => ({ level, count }) => Array.from({ length: Math.min(count, 4) }, (_, i) => ({ id: `${level}-${i}`, chart: levels[level]![i % levels[level]!.length]! }));
const options = { numbers, learners: 3, seed: 1, days: 12, away: 21, back: 2, atLevel: 3, above: 2 };

describe('trials of simulated learners (ft_1_71)', () => {
  it('ft_1_71.AC4 an answer is given only where the three theories agree', () => {
    expect(verdict({ fading: true, 'two-store': true, 'known-or-not': true })).toBe('yes');
    expect(verdict({ fading: false, 'two-store': false, 'known-or-not': false })).toBe('no');
    expect(verdict({ fading: true, 'two-store': false, 'known-or-not': true })).toBe('split');
  });

  it('ft_1_71.AC5 learners served day after day rise with the game\'s level, forget while away, and learn less from easy phrases alone', () => {
    const trial = trialLevels(from(PHRASES), short, ladders, options);
    expect(trial.neverAsked).toEqual([]);
    for (const row of Object.values(trial.rows)) {
      expect(row.curve).toHaveLength(12 + 21 + 2);
      expect(row.truth).toBeGreaterThan(row.curve[0]![1] - 0.001);
      expect(row.truthAfterAway).toBeLessThanOrEqual(row.truth);
      // away: the game holds its level, nothing is played
      expect(row.curve[32]![0]).toBe(row.held);
      expect(row.easyTruth).toBeLessThanOrEqual(1);
      expect(row.servedXp).toBeGreaterThan(0);
    }
    expect(trialLevels(from(PHRASES), short, ladders, options)).toEqual(trial);
  });

  it('ft_1_71.AC5 a level that adds a key no phrase asks is named, whatever the learners do', () => {
    // level 3's phrases without its F4
    const gap = from({ ...PHRASES, 3: PHRASES[2]! });
    expect(neverAskedItems(gap, short)).toEqual([{ level: 3, items: ['note:65'] }]);
  });

  it('ft_1_71.AC6 the note drill is held against the same number of questions asked otherwise', () => {
    const trial = trialDrill({ numbers, learners: 6, seed: 1, notes: 8, days: 20, addEvery: 3, away: 30 });
    for (const row of Object.values(trial.rows)) {
      expect(row.questions).toBeGreaterThan(8);
      for (const way of [row.drill, row.inTurn, row.crammed]) {
        expect(way.end).toBeGreaterThan(numbers.numbers.startRight.value);
        expect(way.later).toBeLessThanOrEqual(way.end + 1e-9);
      }
    }
    expect(['yes', 'no', 'split']).toContain(trial.beatsCrammed);
  });
});
