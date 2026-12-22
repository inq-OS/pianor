import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import type { ExchangeRecord } from './answer';
import { isEcho, playOnsets, trialReadout } from './trial';

/** A one-track phrase of quarter notes (synthetic), with `rest` tracks never played. */
function phrase(midis: readonly (number | readonly number[])[], extra: Chart['notes'] = []): Chart {
  const notes = midis.flatMap((m, i) => (Array.isArray(m) ? m : [m]).map((midi: number) => ({ tick: i * 480, dur: 480, midi, spelling: { step: 'C' as const, alter: 0, octave: 4 }, track: 'rh', voice: 1, bar: 0 })));
  return {
    tracks: [{ id: 'rh', role: 'play' }, { id: 'lh', role: 'accompaniment' }], notes: [...notes, ...extra],
  } as unknown as Chart;
}

const at = (day: string, outcome: ExchangeRecord['outcome'], turns: { outOfTurn?: number; echoes?: number }[] = []): ExchangeRecord => ({
  at: `${day}T10:00:00Z`, visitor: 'puuvaim', outcome, xp: 0,
  turns: turns.map((t) => ({ pair: 'p', wrong: 0, firstTry: 4, notes: 4, token: 'student', cracked: false, ...t })),
});
const dayOf = (iso: string) => iso.slice(0, 10);

describe('the home trial read from the game (ft_1_21.AC36)', () => {
  it('ft_1_21.AC36 a phrase\'s onsets are its played keys that start together, accompaniment left out', () => {
    const lh = { tick: 0, dur: 1920, midi: 48, spelling: { step: 'C' as const, alter: 0, octave: 3 }, track: 'lh', voice: 1, bar: 0 };
    expect(playOnsets(phrase([60, [62, 65], 64], [lh])).map((o) => o.midis)).toEqual([[60], [62, 65], [64]]);
  });

  it('ft_1_21.AC36 a wrong key echoes when it is the question\'s key at the place of the awaited answer key', () => {
    const question = phrase([67, 65, 64, 62]);
    const answer = phrase([60, 62, 64, 60]);
    // the answer's second note awaited (index 1): the question's second key, F, is an echo
    expect(isEcho(question, answer, [1], 65)).toBe(true);
    expect(isEcho(question, answer, [1], 67)).toBe(false);
    // past the question's end nothing echoes
    expect(isEcho(phrase([67]), answer, [3], 67)).toBe(false);
    expect(isEcho(question, answer, [], 65)).toBe(false);
  });

  it('ft_1_21.AC36 the readout: the last three outcomes newest first, their echoes and early keys, and the days played in the last week', () => {
    const records = [
      at('2000-01-01', 'won'),
      at('2000-01-05', 'lost', [{ echoes: 4 }]),
      at('2000-01-08', 'left', [{ outOfTurn: 2 }]),
      at('2000-01-09', 'won', [{ echoes: 1, outOfTurn: 1 }, { echoes: 1 }]),
      at('2000-01-09', 'won'),
    ];
    expect(trialReadout(records, '2000-01-10', dayOf)).toEqual({ last: ['won', 'won', 'left'], echoes: 2, early: 3, days: 3 });
    expect(trialReadout([], '2000-01-10', dayOf)).toBeNull();
    // a week back counts from today: the first of the month is outside it
    expect(trialReadout([at('2000-01-01', 'won')], '2000-01-10', dayOf)).toMatchObject({ days: 0 });
  });
});
