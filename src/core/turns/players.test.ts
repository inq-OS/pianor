import { describe, expect, it } from 'vitest';
import { octaveFor } from '../band/playing';
import type { RoundTune } from '../boatround';
import { EMBER_RULES, EMBER_STEPS, emberGame, emberTuneInSteps } from '../ember';
import { firstHalfGame, HALVES_STEPS } from '../halves';
import { Random } from '../random';
import { breathsIn, pianoNotes, type Player } from './players';
import { studentRound, TURN_BAR } from '.';

function made(seed: number): RoundTune {
  const steps = emberTuneInSteps({ low: 0, high: 7, eighths: true }, Random.derive('players', seed));
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
const tune = made(1), END = EMBER_RULES.rounds, game = emberGame(tune, EMBER_STEPS[0]!, 3);
const fiddler: Player = { instrument: 'fiddle', touch: undefined }, scholar: Player = { instrument: 'clarinet', touch: { pace: 0, firm: 1 } }, fisherman: Player = { instrument: 'harmonica', touch: undefined };
/** The first is the oak spirit, who has no instrument. */
const circle = [null, fiddler, scholar];

describe('the others on their own instruments (ft_1_87.AC10)', () => {
  it('sound every note that is not the student\'s once: on the instrument of who has the bar, or on the piano', () => {
    for (let at = 0; at <= END; at++) {
      const round = game.rounds[at]!, breaths = breathsIn(game, at, circle, 60), piano = pianoNotes(round, circle);
      expect(breaths.reduce((sum, b) => sum + b.notes.length, 0) + piano.length).toBe(round.others.length);
      for (const { instrument, tick } of breaths) expect(instrument).toBe(circle[round.whoSounds(Math.floor(tick / TURN_BAR))!]!.instrument);
      for (const { tick } of piano) expect(round.whoSounds(Math.floor(tick / TURN_BAR))).toBe(0);
      expect(breaths.every((b, i) => i === 0 || breaths[i - 1]!.tick <= b.tick)).toBe(true);
    }
    expect(pianoNotes(game.rounds[0]!, [null, null, null])).toEqual(game.rounds[0]!.others);
  });

  it('play the notes of the page, every bar of it in one octave, where the instrument sounds like itself', () => {
    for (let at = 0; at < END; at++) {
      const { others, notes } = game.rounds[at]!, page = studentRound({ ...game, rounds: [{ ...game.rounds[at]!, whose: () => null }] }, 0, 60);
      expect(page.notes).toHaveLength(notes.length);
      for (const { instrument, tick, notes: [first] } of breathsIn(game, at, [fisherman, fiddler, scholar], 60)) {
        expect(first!.midi).toBe(others.find((n) => n.tick === tick)!.midi + octaveFor(instrument, page.notes.map((n) => n.midi)));
      }
    }
  });

  it('are under the student where both play, at the end and in the half learned together', () => {
    const loudest = (g: typeof game, at: number, players: readonly (Player | null)[]) => Math.max(...breathsIn(g, at, players, 60).flatMap((b) => b.notes.map((n) => n.level)));
    expect(loudest(game, END, circle)).toBeLessThan(loudest(game, 0, circle));
    const half = firstHalfGame(tune, HALVES_STEPS[0]!);
    expect(breathsIn(half, 0, [fiddler], 60).flatMap((b) => b.notes)).toHaveLength(half.rounds[0]!.others.length);
    expect(loudest(half, 0, [fiddler])).toBeLessThan(loudest(game, 0, [fiddler, fiddler, fiddler]));
    expect(breathsIn(half, 1, [fiddler], 60)).toEqual([]);
  });
});
