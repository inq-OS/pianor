/**
 * What a round played was against its slurs and dots (ft_1_91 rule 5). How long each key was held is told by the touch judge
 * (`TouchWatch`, ft_1_60): there is no second one, only how many notes a step lets off. Pure.
 */
import type { NoteTouch } from '../trainer/touch.ts';
import { inBand } from '../learn/touchQuest.ts';
import type { JoinedRound } from './round.ts';
import type { JoinedStep } from './steps.ts';

export interface JoinedRun {
  /** The notes asked a touch, and those of them that had it at their first key so far. */
  readonly of: number;
  readonly right: number;
  /** Notes held otherwise, or found only after a wrong key, and the notes that may be: always one at least. */
  readonly off: number;
  readonly allowed: number;
  /** The round counts, or while it is played still may. */
  readonly holds: boolean;
  /** The round counts: played to its end, and it held. */
  readonly counts: boolean;
}

/** The round of `step` so far: `touches` each note's hold as judged (null: not known yet), `slipped` the notes a wrong key came before, `over` once the last key was found. */
export function joinedRun(round: Pick<JoinedRound, 'asked'>, touches: readonly (NoteTouch | null)[], slipped: ReadonlySet<number>, over: boolean, step: Pick<JoinedStep, 'off'>): JoinedRun {
  const wrong = new Set(slipped);
  let of = 0, right = 0;
  round.asked.forEach((asked, i) => {
    if (asked === null) return;
    of += 1;
    const touch = touches[i] ?? null;
    if (inBand(touch)) right += slipped.has(i) ? 0 : 1;
    // on the way only what no later key can mend: whether a key waited too long, or was short before a rest, is told by the pace of the whole round
    else if (over || (asked === 'legato' && touch?.kind === 'judged')) wrong.add(i);
  });
  const allowed = Math.max(1, Math.floor(of * step.off)), holds = wrong.size <= allowed;
  return { of, right, off: wrong.size, allowed, holds, counts: over && holds };
}
