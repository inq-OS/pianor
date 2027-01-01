/**
 * The keys of a piano too short for what a screen asks as written (ft_1_89 rule 7): a trainer, a lesson, a quest that hears
 * the keys itself. A key that stands in for a note awaited reaches them as that note; every other key is itself. A piece
 * goes by its own plan (`StandInMode`) and awaits the piano's own keys, so nothing changes here for it.
 */
import type { AwaitedStep } from '../autoplay/player';
import { SentTwice } from '../judge/sentTwice';
import type { NoteEvent } from '../judge/types';
import { doublePressMs } from '../judge/wait';
import { keyFor } from './standIn';

/** What is awaited, as far as a stand-in key is concerned. */
type Asked = Pick<AwaitedStep, 'keys' | 'others' | 'strike' | 'gapMs' | 'id'>;

export class StandInKeys {
  private asked: Asked | null = null;
  /** What each key last pressed was: its release is that too, and so is the same press sent twice. */
  private readonly last = new Map<number, { notes: readonly number[]; id: AwaitedStep['id'] }>();
  private readonly sentTwice = new SentTwice();

  awaits(step: Asked | null): void {
    this.asked = step;
  }

  /** The key as the screens hear it: one press gives every note awaited that lies on it. */
  heard(event: NoteEvent): NoteEvent[] {
    const { midi: key } = event;
    const last = this.last.get(key);
    if (event.kind === 'off' || event.velocity === 0) return (last?.notes ?? [key]).map((midi) => ({ ...event, midi }));
    const id = this.asked?.id;
    // a key sent twice is the note it was, though the next one is asked by now
    const twice = this.sentTwice.again(event, doublePressMs(last?.id === id ? null : (this.asked?.gapMs ?? null)));
    const notes = twice && last ? last.notes : this.notesOn(key);
    if (!twice) this.last.set(key, { notes, id });
    return notes.map((midi) => ({ ...event, midi }));
  }

  private notesOn(key: number): readonly number[] {
    const { keys = [], strike = [], others = [] } = this.asked ?? {};
    const on = [...new Set([...keys, ...strike])].filter((midi) => keyFor(midi) === key);
    if (on.length > 0) return on;
    // any one of these would be right, so the key is one of them, itself first
    const other = others.includes(key) ? key : others.find((midi) => keyFor(midi) === key);
    return [other ?? key];
  }
}
