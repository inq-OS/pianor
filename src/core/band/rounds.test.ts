// Covers ft_1_83.AC6: the student sets who plays in which round of a tune.
import { describe, expect, it } from 'vitest';
import { ROUNDS, flipRound, restsIn, roundsOf, seatsInRound } from './rounds';
import { STUDENT, type Seats } from './seats';

const seats: Seats = { tune: STUDENT, second: 'fisherman', chords: 'accordionist' };

describe('who plays in which round', () => {
  it('ft_1_83.AC6 a round is pressed off and on again, each for one job, in any order', () => {
    const once = flipRound({}, 'chords', 2), twice = flipRound(once, 'chords', 0);
    expect(twice).toEqual({ chords: [0, 2] });
    expect([0, 1, 2].map((round) => restsIn(twice, 'chords', round))).toEqual([true, false, true]);
    expect(restsIn(twice, 'second', 0)).toBe(false);
    // set back it leaves nothing behind
    expect(flipRound(flipRound(twice, 'chords', 0), 'chords', 2)).toEqual({});
  });

  it('ft_1_83.AC6 the student begins alone, one musician joins, then the other, and it begins anew after the last round', () => {
    const rests = { second: [0], chords: [0, 1] };
    const rounds = Array.from({ length: ROUNDS + 1 }, (_, played) => seatsInRound(seats, rests, played));
    expect(rounds).toEqual([{ tune: STUDENT }, { tune: STUDENT, second: 'fisherman' }, seats, { tune: STUDENT }]);
  });

  it('ft_1_83.AC6 the student plays in every round, also on a job a musician rested on before', () => {
    const rests = { tune: [0, 1, 2] };
    for (const played of [0, 1, 2]) expect(seatsInRound(seats, rests, played)).toEqual(seats);
    expect(roundsOf(seats, rests)).toBe(1);
  });

  it('ft_1_83.AC6 with the same musicians in every round, whoever rests in all of them, the tune is one round', () => {
    expect(roundsOf(seats, {})).toBe(1);
    expect(roundsOf(seats, { bass: [1] })).toBe(1);
    expect(roundsOf(seats, { chords: [0, 1, 2] })).toBe(1);
    // a round there is none of, from a save somebody edited
    expect(roundsOf(seats, { chords: [7] })).toBe(1);
    expect(roundsOf(seats, { chords: [1] })).toBe(ROUNDS);
  });
});
