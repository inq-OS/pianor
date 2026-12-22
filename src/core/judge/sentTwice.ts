import { EXACT_SOURCES, type NoteEvent } from './types';

/**
 * A press of a key sooner than this after its last press is the same press sent twice (a bounce, a light second touch) and
 * is ignored (ft_0_08, Rules). A repeat of a key the open step already has, pressed this long after it or later, is kept for
 * the next step when that step has the same key: one hand plays a repeated note before the other hand's key of the step
 * came in. AX-3 provisional, held against play as `press.double` (core_24).
 */
export const DOUBLE_PRESS_MS = 80;

/** Tells one press sent twice by a real keyboard from two presses; it remembers when each key was last pressed. */
export class SentTwice {
  private readonly lastOn = new Map<number, number>();

  /** Whether this press is the last one of its key sent again: within `limitMs` of it. */
  again(event: NoteEvent, limitMs = DOUBLE_PRESS_MS): boolean {
    if (event.kind === 'off' || event.velocity === 0) return false;
    const before = this.lastOn.get(event.midi);
    this.lastOn.set(event.midi, event.timeMs);
    return before !== undefined && event.timeMs - before < limitMs && !EXACT_SOURCES.has(event.source);
  }
}
