import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { TRAINER_RULES, trainerAsks, trainerQuestions, trainerRules } from './trainer';

const tune = (id: string, notes: string) => compilePiece({
  abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${notes}`,
  meta: JSON.stringify({ id, title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [{ name: 'a', bars: [1, notes.split('|').length - 1] }], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } }),
}).chart!;
const asked = (chart: ReturnType<typeof tune>, within?: { from: number; to: number }) => trainerQuestions(chart, chart.id, 'kiur|x', within ? { within } : {});

describe('a trainer asks about one piece (ft_1_21.AC14)', () => {
  it('ft_1_21.AC14 is first to two, from as few as one pair, always asked plainly', () => {
    expect(trainerRules()).toMatchObject({ tokensToWin: 2, minPairs: 1, moves: 0 });
  });

  it('ft_1_21.AC14 a piece with no pairs marked asks each phrase\'s next one, enough of them for every turn', () => {
    const questions = asked(tune('walk', 'C D E F | G F E D | E F G A | G E D C | D E F G | E D C2 |]'))!;
    expect(questions.length).toBeGreaterThanOrEqual(TRAINER_RULES.tokensToWin * 2 - 1);
    for (const { turn } of questions) expect(turn.answer.notes.length).toBeGreaterThanOrEqual(TRAINER_RULES.minNotes);
  });

  it('ft_1_21.AC14 an answer of a note or two is not asked while the piece has longer ones, and is where it has no others', () => {
    const answers = (notes: string) => asked(tune('ends', notes))!.map(({ turn }) => turn.answer.notes.length);
    expect(Math.min(...answers('C D E F | G F E D | E F G A | C4 |]'))).toBe(4);
    expect(answers('C2 E2 | D2 G2 | E2 C2 | C4 |]').every((n) => n < 5)).toBe(true);
  });

  it('ft_1_31.AC3 within a lesson\'s bars nothing outside them is asked', () => {
    const chart = tune('lesson', 'C D E F | G F E D | E F G A | G E D C | D E F G | E D C2 | C E G E | F D C2 |]');
    for (const { pair } of asked(chart, { from: 0, to: 3 })!) expect(Math.max(...pair.split('@')[1]!.split(/[-+]/).map(Number))).toBeLessThanOrEqual(3);
  });

  it('ft_1_21.AC14 a piece too short or all the same has nothing to ask, so the book does not offer it', () => {
    for (const notes of ['C D E F |]', 'C D E F | C D E F | C D E F | C D E F |]']) {
      const chart = tune('same', notes);
      expect(asked(chart)).toBeNull();
      expect(trainerAsks(chart)).toBe(false);
    }
    expect(trainerAsks(tune('walk', 'C D E F | G F E D | E F G A | G E D C |]'))).toBe(true);
  });
});
