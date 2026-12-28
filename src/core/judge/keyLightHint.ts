/**
 * Key-light hint rule: when should the awaited key be lit after wrong presses? Pure: the scene feeds it the judge's
 * wrong presses and asks whether to light the key (`KeyLightOutput` does the lighting). The count is per awaited step:
 * a wrong press on another step starts the count again, so it resets on the next note by itself.
 */

/** Wrong presses on one awaited step. `step` is the step index the count belongs to. */
export interface KeyLightCounter {
  step: number;
  wrongPresses: number;
}

export const startKeyLightCounter = (): KeyLightCounter => ({ step: -1, wrongPresses: 0 });

/** Counts one more wrong press on `step`. A press on a different step than the counted one starts again at 1. */
export function recordWrongPress(counter: KeyLightCounter, step: number): KeyLightCounter {
  return counter.step === step
    ? { step, wrongPresses: counter.wrongPresses + 1 }
    : { step, wrongPresses: 1 };
}

/**
 * True when the awaited key should be lit: at once when `afterWrong` is 0, otherwise once `afterWrong` wrong presses
 * were made on this step.
 */
export function shouldLightKey(counter: KeyLightCounter, afterWrong: number, step: number): boolean {
  if (afterWrong <= 0) return true;
  return counter.step === step && counter.wrongPresses >= afterWrong;
}

/**
 * The player's key-light settings (ft_Y_06): on or off, after how many wrong presses (0 = at once), and, for a young player
 * (ft_1_61), after how many seconds of waiting on the note (rule 12; absent or 0: no wait), whichever comes first.
 */
export interface KeyLightSettings {
  enabled: boolean;
  afterWrong: number;
  afterSeconds?: number;
}

/**
 * One play's key lights: the wrong presses on the awaited step, whether a key was lit at all, and the step awaited with the
 * time it began to be awaited (the caller's clock, ms; absent until told), and how long the note before it lasts from then on
 * (`heldMs`): the student is still holding that one, so the wait starts after it (ft_1_61 rule 2).
 */
export interface KeyLightPlay {
  counter: KeyLightCounter;
  lit: boolean;
  awaited?: { step: number; atMs: number; heldMs: number };
}

export const startKeyLightPlay = (): KeyLightPlay => ({ counter: startKeyLightCounter(), lit: false });

/** Count a judged note: a wrong press counts on its step; a right one changes nothing (the next step counts afresh). */
export function keyLightAfterEvent(play: KeyLightPlay, event: { type: string; verdict?: string; stepIndex?: number }): KeyLightPlay {
  if (event.type !== 'NoteJudged' || event.verdict !== 'wrong' || event.stepIndex === undefined) return play;
  return { ...play, counter: recordWrongPress(play.counter, event.stepIndex) };
}

/** `step` is awaited from `atMs` on; the same step told again keeps the time it was first awaited (rule 12). */
export function keyLightAwaited(play: KeyLightPlay, step: number, atMs: number, heldMs = 0): KeyLightPlay {
  return play.awaited?.step === step ? play : { ...play, awaited: { step, atMs, heldMs } };
}

/** When the wait on `step` lights its key (ms on the caller's clock); null with the option off, no wait, or no time for the step. */
export function keyLightDueMs(play: KeyLightPlay, settings: KeyLightSettings, step: number): number | null {
  const seconds = settings.afterSeconds ?? 0;
  if (!settings.enabled || seconds <= 0 || play.awaited?.step !== step) return null;
  return play.awaited.atMs + play.awaited.heldMs + seconds * 1000;
}

/**
 * True when the awaited key of `step` is lit now: the option on, and the wrong presses reached (`shouldLightKey`) or, given
 * `nowMs`, the wait over (`keyLightDueMs`, rule 12), whichever comes first.
 */
export function keyLitNow(play: KeyLightPlay, settings: KeyLightSettings, step: number, nowMs?: number): boolean {
  if (!settings.enabled) return false;
  if (shouldLightKey(play.counter, settings.afterWrong, step)) return true;
  const due = keyLightDueMs(play, settings, step);
  return due !== null && nowMs !== undefined && nowMs >= due;
}

/** The play lit a key: it is a help of this play from now on. */
export const markKeyLit = (play: KeyLightPlay): KeyLightPlay => (play.lit ? play : { ...play, lit: true });

/**
 * How the play used the key light, for its XP (ft_Y_06 rule 4): none, lit from the start (N = 0), or lit only after the
 * student tried first (N of 1 and more, or after a wait, rule 12), which costs half.
 */
export type KeyLightUse = 'none' | 'atOnce' | 'late';

export function keyLightUse(play: KeyLightPlay, settings: KeyLightSettings): KeyLightUse {
  if (!settings.enabled || !play.lit) return 'none';
  return settings.afterWrong > 0 ? 'late' : 'atOnce';
}
