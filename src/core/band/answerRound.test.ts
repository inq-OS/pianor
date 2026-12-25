import { describe, expect, it } from 'vitest';
import { diatonicIndex, spellingToMidi, type Spelling } from '../chart/pitch';
import { endingAnswer, openSpellings, type ChosenEnding } from '../ending';
import { Random } from '../random';
import { answerRound, type Question } from './answerRound';

const question = (round: number, change: Partial<Question> = {}): Question => ({ tune: `q${round}`, round, fifths: 0, meter: [4, 4], bpm: 80, notes: [[60, 3], [62, 1], [64, 2], [67, 2], [62, 3], [60, 1], [64, 1], [64, 1], [64, 1], [62, 1]], ...change });
const QUESTIONS = [question(1), question(2), question(3, { fifths: -1 })];
const at = (step: Spelling['step'], octave = 4): Spelling => ({ step, alter: 0, octave });
const play = (round: ChosenEnding, notes: readonly Spelling[]) => endingAnswer(round, notes.slice(0, -1), spellingToMidi(notes.at(-1)!)).right;

describe('the traveler\'s questions (ft_1_83)', () => {
  it('ft_1_83.AC1 the answer has the question\'s rhythm and rests on its last beat', () => {
    const { written } = answerRound(QUESTIONS, 1, 's')!, bar = written.bars[2]!.startTick;
    expect(written.bars).toHaveLength(4);
    const rhythm = (from: number, to: number) => written.notes.filter((n) => n.tick >= from && n.tick < to).map((n) => [n.tick - from, n.dur]);
    expect(rhythm(bar, bar * 2)).toEqual([...rhythm(0, bar).slice(0, -2), [bar - 480, 480]]);
  });

  it('ft_1_83.AC1 first the answer begins as the question and only its end is missing, then all of it is', () => {
    const first = answerRound(QUESTIONS, 0, 's')!, second = answerRound(QUESTIONS, 1, 's')!;
    expect(first.missing.map((i) => first.written.notes[i]!.bar)).toEqual([3, 3, 3, 3, 3]);
    expect(first.written.notes.filter((n) => n.bar === 2).map((n) => n.midi)).toEqual([60, 62, 64, 67]);
    expect(second.missing).toHaveLength(9);
    expect(answerRound(QUESTIONS, 7, 's')!.piece).toBe('q3');
    expect(answerRound([question(1)], 1, 's')).toBeNull();
  });

  it('ft_1_83.AC1 every key of the key is right within a fifth, but no note a third time running, and the last is home', () => {
    const round = answerRound(QUESTIONS, 1, 's')!;
    expect(play(round, [at('A')])).toBe(true);
    expect(play(round, [at('B')])).toBe(false);
    expect(play(round, [{ ...at('F'), alter: 1 }])).toBe(false);
    expect(play(round, [at('E'), at('E')])).toBe(true);
    expect(play(round, [at('E'), at('E'), at('E')])).toBe(false);
    // any other way is right, so no arrow could say where to go
    expect(endingAnswer(round, [at('E'), at('E')], 64)).toEqual({ right: false, miss: 'again' });
    const walk = ['E', 'F', 'G', 'F', 'E', 'D', 'E', 'D'].map((s) => at(s as 'E'));
    expect(play(round, [...walk, at('C')])).toBe(true);
    expect(play(round, [...walk, at('E')])).toBe(false);
  });

  it('ft_1_83.AC1 whatever is made up can still be brought home, and what stands in for it is such an answer', () => {
    const random = new Random('walks');
    for (let n = 0; n < 200; n++) {
      const round = answerRound(QUESTIONS, n % 3, `s${n}`)!;
      const own = round.missing.map((i) => round.written.notes[i]!.spelling), placed: Spelling[] = [];
      own.forEach((_, i) => expect(play(round, own.slice(0, i + 1))).toBe(true));
      while (placed.length < own.length) placed.push(random.pick(openSpellings(round, placed)));
      expect(diatonicIndex(placed.at(-1)!) % 7).toBe(round.written.keyMap[0]!.fifths === 0 ? 0 : 3);
    }
  });
});
