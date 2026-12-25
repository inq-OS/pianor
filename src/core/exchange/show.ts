/**
 * Kiur's showing of the exchange (ft_1_21.AC27, program-concepts section 3): the first time a student meets the exchange,
 * Kiur plays both sides of one turn, with no sentence: the visitor's question, then the answer with a wrong key before each
 * of its next notes until the token is lost, played on to its end. That shows rule 1 (it plays, I answer from the staff) and
 * rule 2 (the first wrong key cracks the token, the second sends it to the visitor). `AX-3 provisional:` rule 3 (first to
 * three) is shown by the tally's three rings, not played; one showing for every visitor, marked by one world flag.
 * `AX-3 provisional:` a key or a press ends the showing only once it has run `SHOW_GUARD_MS`, and only a showing played to its
 * end is marked shown, so a stray key never takes the rules away for good.
 * A character's own move (`moves.ts`) is shown once in the same way when its turn first comes, played right through.
 */
import { wrongKey } from '../autoplay/wrongKey';
import type { ExchangeRules } from './answer';

/** The world flag set once Kiur has shown the exchange. */
export const SHOWN_FLAG = 'exchange-shown';

/** How long the showing runs before a key or a press ends it (ms). */
export const SHOW_GUARD_MS = 1000;

/** Whether a key or a press ends the showing `sinceMs` after it began. */
export function showEndable(sinceMs: number): boolean {
  return sinceMs >= SHOW_GUARD_MS;
}

/** The notes struck together at one moment of the answer: their keys and their notes in the answer chart. */
export interface ShowOnset {
  readonly midis: readonly number[];
  readonly noteIndexes: readonly number[];
}

/** One step of the showing: the right keys of an onset, or a wrong key while the onset's keys are awaited. */
export type ShowStep =
  | { readonly kind: 'key'; readonly midis: readonly number[]; readonly noteIndexes: readonly number[]; readonly retried: boolean }
  | { readonly kind: 'wrong'; readonly midis: readonly [number]; readonly awaiting: readonly number[]; readonly noteIndexes: readonly number[]; readonly wrong: number };

/**
 * The answer as Kiur plays it: the first onset right, then a neighbour key before each next onset until `wrongToLose` wrong
 * keys are played (fewer if the answer is short), every onset played to the end.
 */
export function showSteps(onsets: readonly ShowOnset[], rules: Pick<ExchangeRules, 'wrongToLose'>): ShowStep[] {
  const steps: ShowStep[] = [];
  let wrong = 0;
  onsets.forEach((onset, i) => {
    const miss = i > 0 && wrong < rules.wrongToLose ? wrongKey('neighbour-key', onset.midis) : null;
    if (miss !== null) {
      wrong += 1;
      steps.push({ kind: 'wrong', midis: [miss], awaiting: onset.midis, noteIndexes: onset.noteIndexes, wrong });
    }
    steps.push({ kind: 'key', midis: onset.midis, noteIndexes: onset.noteIndexes, retried: miss !== null });
  });
  return steps;
}

/** Kiur shows the exchange until the world holds its flag. */
export function showWanted(world: { readonly flags: readonly string[] }): boolean {
  return !world.flags.includes(SHOWN_FLAG);
}

/** The world once Kiur has shown the exchange, or with `flag` a character's move (`moveFlag`). */
export function markShown<W extends { readonly flags: readonly string[] }>(world: W, flag = SHOWN_FLAG): W {
  return world.flags.includes(flag) ? world : { ...world, flags: [...world.flags, flag] };
}
