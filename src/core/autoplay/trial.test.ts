import { describe, expect, it } from 'vitest';
import numbersJson from '../../../content/dev/learners.json';
import { shippedLadders } from '../../../tests/helpers/ladders';
import type { Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { drawTraits, loadLearnerNumbers } from './learner';
import type { PhraseSource } from './served';
import { byTheory, drillAnswers, levelAnswers, neverAskedItems, trialDrill, trialLevels, verdict, type LevelTrialRow } from './trial';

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
    const rows = Object.values(trial.rows);
    for (const row of rows) {
      expect(row.curve).toHaveLength(12 + 21 + 2);
      // both the game's level and what is truly read rise with the practice, and neither starts there
      expect(row.held).toBeGreaterThan(row.curve[0]![0]);
      expect(row.truth).toBeGreaterThan(row.curve[0]![1]);
      expect(row.rightBefore).toBeGreaterThan(numbers.numbers.startRight.value);
      expect(row.truthAfterAway).toBeLessThanOrEqual(row.truth);
      // away: the game holds its level, nothing is played
      expect(row.curve[32]![0]).toBe(row.held);
      expect(row.easyTruth).toBeLessThanOrEqual(1);
      expect(row.servedXp).toBeGreaterThan(0);
    }
    // over the crowds something is forgotten
    expect(rows.reduce((sum, r) => sum + r.truthAfterAway, 0)).toBeLessThan(rows.reduce((sum, r) => sum + r.truth, 0));
    expect(trialLevels(from(PHRASES), short, ladders, options)).toEqual(trial);
  });

  it('ft_1_71.AC5 the answers follow the rows: a level held one too high, easy phrases that pay as well, a first day back that slips', () => {
    const fine: LevelTrialRow = { held: 5, truth: 5, farOver: 0, truthAfterAway: 4, rightBefore: 0.97, rightBack: 0.95, servedXp: 9, easyXp: 6, easyTruth: 1, curve: [] };
    const bad: LevelTrialRow = { ...fine, held: 6, easyXp: 9, rightBack: 0.9 };
    expect(levelAnswers(byTheory(() => fine), true)).toEqual({ tooHigh: 'no', easyPays: 'no', holidayHurts: 'no' });
    expect(levelAnswers(byTheory(() => bad), true)).toEqual({ tooHigh: 'yes', easyPays: 'yes', holidayHurts: 'yes' });
    expect(levelAnswers(byTheory((t) => (t === 'fading' ? bad : fine)), true)).toEqual({ tooHigh: 'split', easyPays: 'split', holidayHurts: 'split' });
    expect(levelAnswers(byTheory(() => bad), false).holidayHurts).toBe('no');
  });

  it('ft_1_71.AC5 a level that adds a key no phrase asks is named, whatever the learners do', () => {
    // level 3's phrases without its F4
    const gap = from({ ...PHRASES, 3: PHRASES[2]! });
    expect(neverAskedItems(gap, short)).toEqual([{ level: 3, items: ['note:65'] }]);
  });

  it('ft_1_71.AC6 the note drill is held against the same number of questions asked otherwise', () => {
    const trial = trialDrill({ numbers, learners: 6, seed: 1, notes: 8, days: 20, addEvery: 3, away: 30 });
    const start = [1, 2, 3, 4, 5, 6].reduce((sum, seed) => sum + drawTraits(numbers, seed).startRight / 6, 0);
    for (const row of Object.values(trial.rows)) {
      expect(row.questions).toBeGreaterThan(8);
      for (const way of [row.drill, row.inTurn, row.crammed]) {
        expect(way.end).toBeGreaterThan(start + 0.05);
        expect(way.later).toBeLessThanOrEqual(way.end + 1e-9);
      }
    }
    const rows = (drill: number) => byTheory(() => ({ questions: 100, drill: { end: 0.9, later: drill }, inTurn: { end: 0.9, later: 0.8 }, crammed: { end: 0.9, later: 0.7 } }));
    expect(drillAnswers(rows(0.81))).toEqual({ beatsInTurn: 'no', beatsCrammed: 'yes' });
    expect(drillAnswers(rows(0.85))).toEqual({ beatsInTurn: 'yes', beatsCrammed: 'yes' });
  });
});
