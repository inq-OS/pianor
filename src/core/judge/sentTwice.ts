import { PRESS_RULES } from './pressRules';
import { EXACT_SOURCES, type NoteEvent } from './types';

/**
 * Tells one press sent twice by a real keyboard from two presses; it remembers when each key was last pressed. A contact's
 * bounce (`PRESS_RULES.bounceMs`) is no press of its own: the next one is timed from the press it came after, so a right
 * note repeated fast is not taken for another bounce.
 */
export class SentTwice {
  private readonly lastOn = new Map<number, number>();

  /** Whether this press is the last one of its key sent again: within `limitMs` of it. */
  again(event: NoteEvent, limitMs = PRESS_RULES.doubleMs): boolean {
    if (event.kind === 'off' || event.velocity === 0) return false;
    const before = this.lastOn.get(event.midi);
    const again = before !== undefined && event.timeMs - before < limitMs && !EXACT_SOURCES.has(event.source);
    if (!again || event.timeMs - before > PRESS_RULES.bounceMs) this.lastOn.set(event.midi, event.timeMs);
    return again;
  }
}
