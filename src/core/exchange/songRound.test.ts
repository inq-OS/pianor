import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { answer, startExchange, type ExchangeState } from './answer';
import { songQuestions, songRules } from './songRound';

const song = (bars: number, silent: readonly number[] = []) => ({ ...chartWith(Array.from({ length: bars * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 + (i % 5) })).filter((n) => !silent.includes(Math.floor(n.tick / 1920)))), id: 'song:air' });
const spans = (turns: ReturnType<typeof songQuestions>) => turns.map(({ turn }) => [turn.answerInPiece.first, turn.answerInPiece.last]);

describe('a character\'s whole song by question and answer (ft_1_36.AC19)', () => {
  it('goes through the song in order, then again with the parts swapped: the student plays every bar but the opening phrase', () => {
    expect(spans(songQuestions(song(8)))).toEqual([[2, 3], [6, 7], [4, 5]]);
    expect(spans(songQuestions(song(7)))).toEqual([[2, 3], [6, 6], [4, 5]]);
    expect(songQuestions(song(8)).map(({ pair }) => pair)).toEqual(['song:air@0-1+2-3', 'song:air@4-5+6-7', 'song:air@2-3+4-5']);
  });

  it('leaves out a phrase with nothing to play, and a song of one phrase has no turn', () => {
    expect(spans(songQuestions(song(8, [2, 3])))).toEqual([[6, 7], [4, 5]]);
    expect(songQuestions(song(2))).toEqual([]);
  });

  const play = (wrongs: readonly number[]): ExchangeState => {
    const rules = songRules(wrongs.length);
    let state = startExchange({ visitor: 'tree', seed: 's', questions: wrongs.map((_, i) => `p${i}`) }, rules);
    wrongs.forEach((wrong, i) => {
      expect(state.done, `turn ${i}`).toBeUndefined();
      state = answer(state, { wrong, firstTry: 4, notes: 4 }, rules);
    });
    return state;
  };

  it('is played to its last bar, whoever is ahead, and won with more tokens than the character', () => {
    expect(play([0, 0, 0, 0, 0])).toMatchObject({ done: 'won', student: 5, visitorTokens: 0 });
    expect(play([2, 2, 0, 0, 1])).toMatchObject({ done: 'won', student: 3, visitorTokens: 2 });
    expect(play([2, 2, 2, 0, 0])).toMatchObject({ done: 'lost' });
    expect(play([0, 2])).toMatchObject({ done: 'lost' });
  });
});
