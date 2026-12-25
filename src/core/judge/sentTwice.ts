import { PRESS_RULES } from './pressRules';
import { EXACT_SOURCES, type NoteEvent } from './types';

/** Tells one press sent twice by a real keyboard from two presses; it remembers when each key was last pressed. */
export class SentTwice {
  private readonly lastOn = new Map<number, number>();

  /** Whether this press is the last one of its key sent again: within `limitMs` of it. */
  again(event: NoteEvent, limitMs = PRESS_RULES.doubleMs): boolean {
    if (event.kind === 'off' || event.velocity === 0) return false;
    const before = this.lastOn.get(event.midi);
    this.lastOn.set(event.midi, event.timeMs);
    return before !== undefined && event.timeMs - before < limitMs && !EXACT_SOURCES.has(event.source);
  }
}
