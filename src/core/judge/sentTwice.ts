import { PRESS_RULES } from './pressRules';
import { EXACT_SOURCES, type NoteEvent } from './types';

/**
 * Tells one press sent twice by a real keyboard from two presses; it remembers when each key was last pressed and last sent.
 * A contact's bounce (`PRESS_RULES.bounceMs`) is no press of its own: the next one is timed from the press it came after, so
 * a right note repeated fast is not taken for another bounce. What follows a bounce as soon as that is one more bounce.
 */
export class SentTwice {
  private readonly lastOn = new Map<number, { pressMs: number; sentMs: number }>();

  /** Whether this press is the last one of its key sent again: within `limitMs` of it, or still bouncing. */
  again(event: NoteEvent, limitMs = PRESS_RULES.doubleMs): boolean {
    if (event.kind === 'off' || event.velocity === 0) return false;
    const now = event.timeMs, { bounceMs } = PRESS_RULES;
    const last = this.lastOn.get(event.midi);
    const again = last !== undefined && !EXACT_SOURCES.has(event.source) && (now - last.pressMs < limitMs || now - last.sentMs < bounceMs);
    this.lastOn.set(event.midi, { pressMs: again && now - last.pressMs <= bounceMs ? last.pressMs : now, sentMs: now });
    return again;
  }
}
